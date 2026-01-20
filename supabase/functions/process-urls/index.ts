import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { pipeline } from "npm:@xenova/transformers@2.17.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ProcessURLsRequest {
  urls: string[];
}

async function extractTextFromURL(url: string): Promise<string> {
  try {
    const response = await fetch(url);
    const html = await response.text();

    const textContent = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return textContent;
  } catch (error) {
    console.error(`Error extracting text from ${url}:`, error);
    throw new Error(`Failed to extract text from ${url}`);
  }
}

function splitIntoChunks(text: string, chunkSize = 1000, overlap = 200): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    chunks.push(text.slice(start, end));
    start += chunkSize - overlap;
  }

  return chunks;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { urls }: ProcessURLsRequest = await req.json();

    if (!urls || urls.length === 0) {
      throw new Error("No URLs provided");
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const sessionData = await supabaseClient
      .from("research_sessions")
      .insert({
        urls,
        status: "processing",
      })
      .select()
      .maybeSingle();

    if (sessionData.error || !sessionData.data) {
      throw new Error("Failed to create research session");
    }

    const sessionId = sessionData.data.id;

    console.log("Loading embedding model...");
    const extractor = await pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2"
    );

    for (const url of urls) {
      console.log(`Processing URL: ${url}`);

      const text = await extractTextFromURL(url);
      const chunks = splitIntoChunks(text);

      console.log(`Split into ${chunks.length} chunks`);

      for (const chunk of chunks) {
        const output = await extractor(chunk, {
          pooling: "mean",
          normalize: true,
        });

        const embedding = Array.from(output.data);

        await supabaseClient.from("document_chunks").insert({
          session_id: sessionId,
          content: chunk,
          metadata: { source: url },
          embedding,
        });
      }
    }

    await supabaseClient
      .from("research_sessions")
      .update({ status: "completed" })
      .eq("id", sessionId);

    return new Response(
      JSON.stringify({ sessionId, status: "completed" }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Error processing URLs:", error);

    return new Response(
      JSON.stringify({ error: error.message || "Failed to process URLs" }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
