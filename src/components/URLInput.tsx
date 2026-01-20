import { useState } from 'react';
import { Plus, X, Loader2 } from 'lucide-react';

interface URLInputProps {
  onSubmit: (urls: string[]) => void;
  isProcessing: boolean;
}

export function URLInput({ onSubmit, isProcessing }: URLInputProps) {
  const [urls, setUrls] = useState<string>(['']);

  const addURLField = () => {
    setUrls([...urls, '']);
  };

  const removeURLField = (index: number) => {
    if (urls.length > 1) {
      setUrls(urls.filter((_, i) => i !== index));
    }
  };

  const updateURL = (index: number, value: string) => {
    const newUrls = [...urls];
    newUrls[index] = value;
    setUrls(newUrls);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validUrls = urls.filter(url => url.trim() !== '');
    if (validUrls.length > 0) {
      onSubmit(validUrls);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto">
      <div className="space-y-4">
        {urls.map((url, index) => (
          <div key={index} className="flex gap-2">
            <input
              type="url"
              value={url}
              onChange={(e) => updateURL(index, e.target.value)}
              placeholder={`Enter URL ${index + 1}`}
              className="flex-1 px-4 py-3 bg-amber-50 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-400 transition-colors text-amber-900 placeholder-amber-400"
              required
              disabled={isProcessing}
            />
            {urls.length > 1 && (
              <button
                type="button"
                onClick={() => removeURLField(index)}
                className="p-3 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors disabled:opacity-50"
                disabled={isProcessing}
              >
                <X size={20} />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-3 mt-6">
        <button
          type="button"
          onClick={addURLField}
          className="flex items-center gap-2 px-6 py-3 bg-amber-100 text-amber-900 rounded-lg hover:bg-amber-200 transition-colors font-medium disabled:opacity-50"
          disabled={isProcessing}
        >
          <Plus size={20} />
          Add URL
        </button>

        <button
          type="submit"
          disabled={isProcessing || urls.every(url => url.trim() === '')}
          className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-600 to-amber-700 text-white rounded-lg hover:from-amber-700 hover:to-amber-800 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
        >
          {isProcessing ? (
            <>
              <Loader2 size={20} className="animate-spin" />
              Processing URLs...
            </>
          ) : (
            'Process URLs'
          )}
        </button>
      </div>
    </form>
  );
}
