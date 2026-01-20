export interface ResearchSession {
  id: string;
  user_id: string;
  created_at: string;
  urls: string[];
  status: 'processing' | 'completed' | 'failed';
}

export interface DocumentChunk {
  id: string;
  session_id: string;
  content: string;
  metadata: {
    source?: string;
    [key: string]: any;
  };
  similarity?: number;
}

export interface QAResult {
  answer: string;
  sources: DocumentChunk[];
}
