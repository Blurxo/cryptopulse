import React, { useState, useEffect, useCallback } from 'react';
import Header from './components/Header';
import NewsRenderer from './components/NewsRenderer';
import SourceList from './components/SourceList';
import ArticleDetail from './components/ArticleDetail';
import { fetchCryptoNews } from './services/geminiService';
import { NewsData } from './types';

const App: React.FC = () => {
  const [newsData, setNewsData] = useState<NewsData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // View State Management
  const [view, setView] = useState<'list' | 'detail'>('list');
  const [selectedArticle, setSelectedArticle] = useState<{title: string, summary: string} | null>(null);

  const loadNews = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchCryptoNews();
      setNewsData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch news');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNews();
  }, [loadNews]);

  const handleReadMore = (title: string, summary: string) => {
    setSelectedArticle({ title, summary });
    setView('detail');
    window.scrollTo(0, 0);
  };

  const handleBack = () => {
    setView('list');
    setSelectedArticle(null);
  };

  return (
    <div className="min-h-screen bg-crypto-dark text-slate-200 pb-20 selection:bg-cyan-500/30">
      <Header 
        onRefresh={view === 'list' ? loadNews : handleBack} 
        isLoading={isLoading} 
        lastUpdated={newsData?.timestamp || null}
      />

      <main className="max-w-5xl mx-auto px-4 mt-8">
        {view === 'detail' && selectedArticle ? (
          <ArticleDetail 
            title={selectedArticle.title} 
            summary={selectedArticle.summary} 
            onBack={handleBack}
          />
        ) : (
          <>
            {error ? (
              <div className="bg-red-900/20 border border-red-800/50 rounded-xl p-8 text-center max-w-2xl mx-auto mt-10">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-red-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <h3 className="text-xl font-bold text-red-200 mb-2">Failed to load news</h3>
                <p className="text-red-300/80 mb-6">{error}</p>
                <button 
                  onClick={loadNews}
                  className="bg-red-600 hover:bg-red-500 text-white px-6 py-2 rounded-lg font-medium transition-colors"
                >
                  Try Again
                </button>
              </div>
            ) : !newsData && isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 animate-pulse">
                 <div className="h-8 bg-slate-800 w-3/4 max-w-lg rounded mb-4"></div>
                 <div className="h-4 bg-slate-800 w-1/2 max-w-md rounded"></div>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full mt-12">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className={`h-64 bg-slate-800/50 rounded-xl border border-slate-700/50 ${i === 1 ? 'md:col-span-2' : ''}`}></div>
                    ))}
                 </div>
              </div>
            ) : (
              <div className="animate-fade-in">
                 {newsData && (
                   <>
                     <NewsRenderer content={newsData.summary} onReadMore={handleReadMore} />
                     <SourceList sources={newsData.sources} />
                   </>
                 )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default App;