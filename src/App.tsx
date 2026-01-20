import { useState } from 'react';
import { BookOpen, Sparkles, RefreshCw } from 'lucide-react';
import { URLInput } from './components/URLInput';
import { QAInterface } from './components/QAInterface';
import type { QAResult } from './types';

type AppState = 'input' | 'processing' | 'ready';

function App() {
  const [appState, setAppState] = useState<AppState>('input');
  const [sessionId, setSessionId] = useState<string>('');
  const [processedUrls, setProcessedUrls] = useState<string[]>([]);

  const handleProcessURLs = async (urls: string[]) => {
    setAppState('processing');
    setProcessedUrls(urls);

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      const response = await fetch(
        `${supabaseUrl}/functions/v1/process-urls`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseAnonKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ urls }),
        }
      );

      const data = await response.json();

      if (data.sessionId) {
        setSessionId(data.sessionId);
        setAppState('ready');
      } else {
        throw new Error('Failed to process URLs');
      }
    } catch (error) {
      console.error('Error processing URLs:', error);
      alert('Failed to process URLs. Please try again.');
      setAppState('input');
    }
  };

  const handleAskQuestion = async (question: string): Promise<QAResult> => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

    const response = await fetch(
      `${supabaseUrl}/functions/v1/ask-question`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question,
          sessionId
        }),
      }
    );

    if (!response.ok) {
      throw new Error('Failed to get answer');
    }

    return await response.json();
  };

  const handleReset = () => {
    setAppState('input');
    setSessionId('');
    setProcessedUrls([]);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100">
      <div className="container mx-auto px-4 py-8 h-screen flex flex-col">
        <header className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <BookOpen size={48} className="text-amber-700" />
            <h1 className="text-5xl font-bold bg-gradient-to-r from-amber-700 to-amber-900 bg-clip-text text-transparent">
              Equity Research AI
            </h1>
            <Sparkles size={48} className="text-amber-600" />
          </div>
          <p className="text-xl text-amber-800 max-w-2xl mx-auto leading-relaxed">
            Transform web content into intelligent insights. Add URLs, process documents, and ask questions powered by AI.
          </p>
        </header>

        <main className="flex-1 flex flex-col overflow-hidden">
          {appState === 'input' && (
            <div className="flex-1 flex items-center justify-center">
              <div className="w-full max-w-2xl bg-white/80 backdrop-blur-sm rounded-2xl shadow-2xl p-8 border-2 border-amber-200">
                <h2 className="text-2xl font-semibold text-amber-900 mb-6 text-center">
                  Start Your Research
                </h2>
                <URLInput onSubmit={handleProcessURLs} isProcessing={false} />
              </div>
            </div>
          )}

          {appState === 'processing' && (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="relative mb-8">
                  <div className="w-24 h-24 border-8 border-amber-200 border-t-amber-600 rounded-full animate-spin mx-auto"></div>
                  <BookOpen size={32} className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-amber-700" />
                </div>
                <h2 className="text-3xl font-bold text-amber-900 mb-4">
                  Processing Your Documents
                </h2>
                <p className="text-lg text-amber-700 mb-6">
                  Analyzing {processedUrls.length} URL{processedUrls.length !== 1 ? 's' : ''}...
                </p>
                <div className="max-w-md mx-auto bg-white/80 rounded-lg p-4 border-2 border-amber-200">
                  {processedUrls.map((url, index) => (
                    <div key={index} className="text-sm text-amber-600 truncate mb-1">
                      {url}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {appState === 'ready' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="mb-4 flex items-center justify-between bg-white/80 backdrop-blur-sm rounded-xl p-4 border-2 border-amber-200">
                <div>
                  <p className="text-sm text-amber-700 font-medium">
                    {processedUrls.length} URL{processedUrls.length !== 1 ? 's' : ''} processed successfully
                  </p>
                </div>
                <button
                  onClick={handleReset}
                  className="flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-900 rounded-lg hover:bg-amber-200 transition-colors font-medium"
                >
                  <RefreshCw size={18} />
                  New Research
                </button>
              </div>
              <div className="flex-1 bg-white/80 backdrop-blur-sm rounded-2xl shadow-2xl p-6 border-2 border-amber-200 overflow-hidden flex flex-col">
                <QAInterface onAskQuestion={handleAskQuestion} sessionId={sessionId} />
              </div>
            </div>
          )}
        </main>

        <footer className="text-center mt-8 text-amber-700 text-sm">
          Powered by AI and built with care
        </footer>
      </div>
    </div>
  );
}

export default App;
