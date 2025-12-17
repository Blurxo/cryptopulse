import React from 'react';

interface NewsRendererProps {
  content: string;
  onReadMore: (title: string, summary: string) => void;
}

const NewsRenderer: React.FC<NewsRendererProps> = ({ content, onReadMore }) => {
  // Simple parser to split markdown-like text into sections based on "##"
  const sections = content.split(/##\s+/).filter(Boolean);

  if (sections.length === 0) {
    return (
      <div className="text-center py-20 text-slate-500">
        <p>No news content available to display.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {sections.map((section, index) => {
        // Extract title (first line) and body (rest)
        const lines = section.trim().split('\n');
        const title = lines[0];
        const body = lines.slice(1).join('\n').trim();
        
        // Make the first item span full width for emphasis
        const isFeatured = index === 0;

        return (
          <div 
            key={index} 
            className={`
              bg-crypto-card border border-slate-700/50 rounded-xl overflow-hidden hover:border-cyan-500/30 transition-all duration-300 hover:shadow-xl hover:shadow-cyan-900/10 group flex flex-col
              ${isFeatured ? 'md:col-span-2 bg-gradient-to-br from-slate-800 to-slate-900' : ''}
            `}
          >
            <div className="p-6 flex-1">
              <div className="flex items-start justify-between mb-4">
                <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-cyan-900/30 text-cyan-300 border border-cyan-500/20">
                  {isFeatured ? 'Top Story' : 'Trending'}
                </span>
                <span className="text-slate-500 text-xs font-mono">#{index + 1}</span>
              </div>
              
              <h3 
                className={`font-bold text-slate-100 mb-3 group-hover:text-cyan-400 transition-colors cursor-pointer ${isFeatured ? 'text-2xl' : 'text-xl'}`}
                onClick={() => onReadMore(title, body)}
              >
                {title}
              </h3>
              
              <div className="prose prose-invert prose-sm max-w-none text-slate-400 leading-relaxed mb-4">
                {body.split('\n').map((paragraph, i) => (
                  paragraph.trim() && <p key={i} className="mb-2 last:mb-0">{paragraph}</p>
                ))}
              </div>
            </div>

            <div className="px-6 pb-6 pt-0 mt-auto">
              <button
                onClick={() => onReadMore(title, body)}
                className={`
                  inline-flex items-center gap-2 text-sm font-medium transition-colors
                  ${isFeatured 
                    ? 'text-cyan-400 hover:text-cyan-300 bg-cyan-950/50 hover:bg-cyan-900/50 px-4 py-2 rounded-lg border border-cyan-500/20' 
                    : 'text-cyan-400 hover:text-cyan-300'
                  }
                `}
              >
                <span>Read Full Article</span>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default NewsRenderer;