/*
  # Equity Research AI Schema

  ## Overview
  This migration sets up the database schema for the Equity Research AI application,
  enabling storage and retrieval of document embeddings using pgvector.

  ## New Tables
  
  ### `research_sessions`
  Stores user research sessions with processed URLs
  - `id` (uuid, primary key) - Unique session identifier
  - `created_at` (timestamptz) - Session creation timestamp
  - `urls` (jsonb) - Array of URLs processed in this session
  - `status` (text) - Processing status (processing, completed, failed)
  
  ### `document_chunks`
  Stores processed document chunks from URLs
  - `id` (uuid, primary key) - Unique chunk identifier
  - `session_id` (uuid, foreign key) - Reference to research session
  - `content` (text) - The actual text content
  - `metadata` (jsonb) - Source URL and other metadata
  - `embedding` (vector(384)) - Vector embedding for semantic search
  - `created_at` (timestamptz) - Creation timestamp

  ## Indexes
  - HNSW index on embeddings for fast vector similarity search
  - Index on session_id for efficient lookups

  ## Security
  - RLS enabled on all tables
  - Users can only access their own sessions and documents
  - Authenticated users can create and query their own data

  ## Notes
  - Using pgvector extension for vector similarity search
  - Embedding dimension is 384 (matching all-MiniLM-L6-v2 model)
  - HNSW index provides fast approximate nearest neighbor search
*/

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create research sessions table
CREATE TABLE IF NOT EXISTS research_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'processing',
  CONSTRAINT valid_status CHECK (status IN ('processing', 'completed', 'failed'))
);

-- Create document chunks table
CREATE TABLE IF NOT EXISTS document_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES research_sessions(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  embedding vector(384),
  created_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_document_chunks_session ON document_chunks(session_id);
CREATE INDEX IF NOT EXISTS idx_research_sessions_user ON research_sessions(user_id);

-- Create HNSW index for fast vector similarity search
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding ON document_chunks 
USING hnsw (embedding vector_cosine_ops);

-- Enable RLS
ALTER TABLE research_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;

-- RLS Policies for research_sessions
CREATE POLICY "Users can view own sessions"
  ON research_sessions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own sessions"
  ON research_sessions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own sessions"
  ON research_sessions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own sessions"
  ON research_sessions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for document_chunks
CREATE POLICY "Users can view own document chunks"
  ON document_chunks FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM research_sessions
      WHERE research_sessions.id = document_chunks.session_id
      AND research_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create own document chunks"
  ON document_chunks FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM research_sessions
      WHERE research_sessions.id = document_chunks.session_id
      AND research_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own document chunks"
  ON document_chunks FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM research_sessions
      WHERE research_sessions.id = document_chunks.session_id
      AND research_sessions.user_id = auth.uid()
    )
  );

-- Create function for similarity search
CREATE OR REPLACE FUNCTION match_documents(
  query_embedding vector(384),
  match_threshold float DEFAULT 0.5,
  match_count int DEFAULT 5,
  filter_session_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  content text,
  metadata jsonb,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    document_chunks.id,
    document_chunks.content,
    document_chunks.metadata,
    1 - (document_chunks.embedding <=> query_embedding) AS similarity
  FROM document_chunks
  WHERE 
    (filter_session_id IS NULL OR document_chunks.session_id = filter_session_id)
    AND 1 - (document_chunks.embedding <=> query_embedding) > match_threshold
  ORDER BY document_chunks.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;