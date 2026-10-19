import React from 'react';
import { X, Film } from 'lucide-react';
import { TmdbMediaItem } from '../../types/tmdb';

interface TrailerDialogProps {
  isOpen: boolean;
  onClose: () => void;
  trailerKey: string | null;
  item: TmdbMediaItem | null;
}

export const TrailerDialog: React.FC<TrailerDialogProps> = ({
  isOpen,
  onClose,
  trailerKey,
  item
}) => {
  // Keyboard Escape listener & body scroll lock
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen || !trailerKey) return null;

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl bg-[#11141e] border-2 border-black rounded-3xl shadow-[8px_8px_0px_#000] overflow-hidden flex flex-col"
      >
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 px-6 border-b-2 border-black bg-[#161a26]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#C4B5FD] border border-black shadow-[2px_2px_0px_#000] flex items-center justify-center text-black">
              <Film className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-white">
                {item?.title || item?.name || 'Official Trailer'}
              </h3>
              <p className="text-[11px] text-[#C4B5FD] font-mono">OFFICIAL HIGH-DEFINITION TRAILER</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-black hover:bg-[#FF5353] text-white hover:text-black border border-white/20 flex items-center justify-center transition-all cursor-pointer"
            title="Close trailer (Esc)"
            aria-label="Close trailer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Video Embed */}
        <div className="aspect-video w-full bg-black">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0&modestbranding=1`}
            title="Official Trailer"
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>

      </div>
    </div>
  );
};
