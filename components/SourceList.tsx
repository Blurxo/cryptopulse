import React from 'react';
import { Source } from '../types';

interface SourceListProps {
  sources: Source[];
}

const SourceList: React.FC<SourceListProps> = ({ sources }) => {
  if (!sources || sources.length === 0) {
    return null;
  }

  return (
    <div className="mt-10 border-t border-slate-700/50 pt-6">
      <h4 className="text-sm uppercase tracking-wider text-slate-500 font-semibold mb-4">
        Sources & Citations
      </h4>
      <div className="flex flex-wrap gap-3">
        {sources.map((source, index) => (
          <a
            key={index}
            href={source.uri}
            target="_blank"
            rel="noopener noreferrer"
            className="
              inline-flex items-center gap-2 px-3 py-1.5 rounded-lg 
              bg-slate-800/50 border border-slate-700 text-xs text-slate-300 
              hover:bg-slate-800 hover:text-cyan-400 hover:border-cyan-500/30 
              transition-colors duration-200 truncate max-w-xs
            "
            title={source.title}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            <span className="truncate">{source.title}</span>
          </a>
        ))}
      </div>
    </div>
  );
};

export default SourceList;