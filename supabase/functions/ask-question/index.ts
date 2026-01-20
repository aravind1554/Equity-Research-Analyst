import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { pipeline } from "npm:@xenova/transformers@2.17.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface AskQuestionRequest {
  question: string;
  sessionId: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { question, sessionId }: AskQuestionRequest = await req.json();

    if (!question || !sessionId) {
      throw new Error("Question and sessionId are required");
    }

    const groqApiKey = Deno.env.get("GROQ_API_KEY");
    if (!groqApiKey) {
      throw new Error("GROQ_API_KEY not configured");
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log("Loading embedding model...");
    const extractor = await pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2"
    );

    console.log("Generating query embedding...");
    const output = await extractor(question, {
      pooling: "mean",
      normalize: true,
    });

    const queryEmbedding = Array.from(output.data);

    console.log("Searching for relevant documents...");
    const { data: matches, error: matchError } = await supabaseClient.rpc(
      "match_documents",
      {
        query_embedding: queryEmbedding,
        match_threshold: 0.5,
        match_count: 5,
        filter_session_id: sessionId,
      }
    );

    if (matchError) {
      console.error("Error matching documents:", matchError);
      throw new Error("Failed to find relevant documents");
    }

    if (!matches || matches.length === 0) {
      return new Response(
        JSON.stringify({
          answer: "I couldn't find relevant information to answer your question.",
          sources: [],
        }),
        {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const context = matches.map((match: any) => match.content).join("\n\n");
    const sources = matches.map((match: any) => ({
      content: match.content.substring(0, 200),
      metadata: match.metadata,
    }));

    console.log("Calling Groq API...");
    const groqResponse = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${groqApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            {
              role: "system",
              content: "You are a helpful research assistant. Answer questions based on the provided context. If the context doesn't contain enough information, say so. Always cite your sources.",
            },
            {
              role: "user",
              content: `Context:\n${context}\n\nQuestion: ${question}`,
            },
          ],
          temperature: 0,
        }),
      }
    );

    if (!groqResponse.ok) {
      const errorText = await groqResponse.text();
      console.error("Groq API error:", errorText);
      throw new Error("Failed to get response from AI");
    }

    const groqData = await groqResponse.json();
    const answer = groqData.choices[0]?.message?.content || "No answer generated";

    return new Response(
      JSON.stringify({
        answer,
        sources,
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Error answering question:", error);

    return new Response(
      JSON.stringify({
        error: error.message || "Failed to answer question",
      }),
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
