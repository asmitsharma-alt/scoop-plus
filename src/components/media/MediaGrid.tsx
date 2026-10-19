import React from 'react';
import { TmdbMediaItem, MediaType } from '../../types/tmdb';
import { MediaCard } from './MediaCard';
import { CardSkeleton } from '../ui/LoadingSkeleton';
import { EmptyState } from '../ui/EmptyState';

interface MediaGridProps {
  items: TmdbMediaItem[];
  isLoading?: boolean;
  mediaType?: MediaType;
  onSelect: (item: TmdbMediaItem) => void;
  onPlayDirect?: (item: TmdbMediaItem) => void;
  watchlistIds?: Set<number>;
  onToggleWatchlist?: (item: TmdbMediaItem) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export const MediaGrid: React.FC<MediaGridProps> = ({
  items,
  isLoading = false,
  mediaType,
  onSelect,
  onPlayDirect,
  watchlistIds,
  onToggleWatchlist,
  emptyTitle,
  emptyDescription
}) => {
  if (isLoading) {
    return (
      <div className="w-full max-w-7xl mx-auto px-4 lg:px-8 py-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title={emptyTitle || 'No Titles Found'}
        description={emptyDescription || 'No content matches your selected filters.'}
      />
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 lg:px-8 py-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {items.map((item) => (
          <MediaCard
            key={item.id}
            item={item}
            mediaType={mediaType}
            onSelect={onSelect}
            onPlayDirect={onPlayDirect}
            isInWatchlist={watchlistIds?.has(item.id) || false}
            onToggleWatchlist={onToggleWatchlist}
          />
        ))}
      </div>
    </div>
  );
};
