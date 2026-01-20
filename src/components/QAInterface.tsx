import { useState } from 'react';
import { Send, Loader2, ExternalLink, MessageSquare } from 'lucide-react';
import type { QAResult } from '../types';

interface QAInterfaceProps {
  onAskQuestion: (question: string) => Promise<QAResult>;
  sessionId: string;
}

interface Message {
  type: 'question' | 'answer';
  content: string;
  sources?: Array<{ content: string; metadata: { source?: string } }>;
}

export function QAInterface({ onAskQuestion }: QAInterfaceProps) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || isLoading) return;

    const currentQuestion = question;
    setQuestion('');
    setMessages(prev => [...prev, { type: 'question', content: currentQuestion }]);
    setIsLoading(true);

    try {
      const result = await onAskQuestion(currentQuestion);
      setMessages(prev => [
        ...prev,
        {
          type: 'answer',
          content: result.answer,
          sources: result.sources,
        },
      ]);
    } catch (error) {
      setMessages(prev => [
        ...prev,
        {
          type: 'answer',
          content: 'Sorry, I encountered an error processing your question. Please try again.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto h-full flex flex-col">
      <div className="flex-1 overflow-y-auto space-y-4 mb-6 p-4 bg-amber-50/30 rounded-lg">
        {messages.length === 0 ? (
          <div className="text-center py-12 text-amber-600">
            <MessageSquare size={48} className="mx-auto mb-4 opacity-50" />
            <p className="text-lg">Ask questions about your research documents</p>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${message.type === 'question' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-3xl ${
                  message.type === 'question'
                    ? 'bg-gradient-to-r from-amber-600 to-amber-700 text-white'
                    : 'bg-white border-2 border-amber-200 text-amber-900'
                } rounded-2xl px-6 py-4 shadow-md`}
              >
                <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
                {message.sources && message.sources.length > 0 && (
                  <div className="mt-4 pt-4 border-t-2 border-amber-200">
                    <p className="text-sm font-semibold mb-2 text-amber-800">Sources:</p>
                    <div className="space-y-2">
                      {message.sources.map((source, i) => (
                        <a
                          key={i}
                          href={source.metadata.source}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 text-sm text-amber-700 hover:text-amber-900 hover:underline"
                        >
                          <ExternalLink size={14} />
                          {source.metadata.source || `Source ${i + 1}`}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white border-2 border-amber-200 rounded-2xl px-6 py-4 shadow-md">
              <Loader2 size={20} className="animate-spin text-amber-600" />
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-3">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question about your documents..."
          className="flex-1 px-6 py-4 bg-amber-50 border-2 border-amber-200 rounded-xl focus:outline-none focus:border-amber-400 transition-colors text-amber-900 placeholder-amber-400"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading || !question.trim()}
          className="px-8 py-4 bg-gradient-to-r from-amber-600 to-amber-700 text-white rounded-xl hover:from-amber-700 hover:to-amber-800 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl flex items-center gap-2"
        >
          <Send size={20} />
          Ask
        </button>
      </form>
    </div>
  );
}
