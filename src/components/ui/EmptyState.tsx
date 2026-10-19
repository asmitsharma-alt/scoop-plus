import React from 'react';
import { Film, Search, BookmarkX } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  type?: 'search' | 'watchlist' | 'generic';
  title?: string;
  description?: string;
  actionText?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  type = 'generic',
  title,
  description,
  actionText,
  onAction
}) => {
  const icons = {
    search: Search,
    watchlist: BookmarkX,
    generic: Film
  };

  const defaultTitles = {
    search: 'No Results Found',
    watchlist: 'Your Watchlist is Empty',
    generic: 'Nothing to Show Here'
  };

  const defaultDescriptions = {
    search: "We couldn't find any movies or TV shows matching your criteria. Try adjusting your query or filters.",
    watchlist: 'Explore movies and TV series and click "+ Add to My List" to build your personal streaming library.',
    generic: 'No content available in this section currently.'
  };

  const Icon = icons[type];

  return (
    <div className="w-full py-16 px-4 flex flex-col items-center justify-center text-center max-w-md mx-auto">
      <div className="w-16 h-16 rounded-2xl bg-[#171b26] border-2 border-black shadow-[4px_4px_0px_#CCFF00] flex items-center justify-center text-[#CCFF00] mb-5">
        <Icon className="w-8 h-8" />
      </div>

      <h3 className="text-xl font-extrabold text-white mb-2">
        {title || defaultTitles[type]}
      </h3>

      <p className="text-sm text-slate-400 mb-6 leading-relaxed">
        {description || defaultDescriptions[type]}
      </p>

      {actionText && onAction && (
        <Button variant="lime" size="md" onClick={onAction}>
          {actionText}
        </Button>
      )}
    </div>
  );
};
