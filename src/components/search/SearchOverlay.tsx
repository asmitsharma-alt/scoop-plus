import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, X, Play, HardDrive, Sparkles } from 'lucide-react';
import { CatalogFranchise, CatalogEpisode } from '../../types/media';
import { CatalogService } from '../../services/catalogService';

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onPlayEpisode: (franchise: CatalogFranchise, episode: CatalogEpisode) => void;
  onSelectFranchise: (franchise: CatalogFranchise) => void;
}

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  isOpen,
  onClose,
  onPlayEpisode,
  onSelectFranchise
}) => {
  const [query, setQuery] = useState('');
  const [selectedFranchiseId, setSelectedFranchiseId] = useState<string>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  const franchises = useMemo(() => CatalogService.getAllFranchises(), []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setQuery('');
      setSelectedFranchiseId('all');
    }
  }, [isOpen]);

  // Instant catalog search across 3,557 titles
  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    const results = CatalogService.search(query, 60);

    if (selectedFranchiseId === 'all') {
      return results;
    }
    return results.filter(r => r.franchise.id === selectedFranchiseId);
  }, [query, selectedFranchiseId]);

  // Keyboard shortcut Esc to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0b0f]/95 backdrop-blur-xl flex flex-col p-4 sm:p-6 lg:p-8 animate-in fade-in duration-150">
      
      {/* Top Search Header */}
      <div className="w-full max-w-4xl mx-auto flex items-center gap-3 pb-4 border-b-2 border-black">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-[#CCFF00] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 3,610 verified anime & cartoon episodes, movies, seasons (e.g. Pikachu, S01E05, Dinosaur)..."
            className="w-full bg-[#141824] border-2 border-black rounded-2xl pl-12 pr-10 py-3.5 text-sm sm:text-base font-bold text-white placeholder:text-slate-500 shadow-[4px_4px_0px_#000] outline-none focus:border-[#CCFF00] transition-all"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="w-12 h-12 rounded-2xl bg-[#141824] hover:bg-[#FF5353] text-slate-300 hover:text-black border-2 border-black shadow-[3px_3px_0px_#000] flex items-center justify-center font-bold transition-all cursor-pointer"
          title="Close search (Esc)"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* Franchise Quick Filter Pills */}
      <div className="w-full max-w-4xl mx-auto flex items-center gap-2 py-3 overflow-x-auto hide-scrollbar">
        <button
          onClick={() => setSelectedFranchiseId('all')}
          className={`shrink-0 px-3 py-1 rounded-xl text-xs font-bold border-2 cursor-pointer transition-all ${
            selectedFranchiseId === 'all'
              ? 'bg-[#CCFF00] text-black border-black shadow-[2px_2px_0px_#000]'
              : 'bg-[#141824] text-slate-400 border-black'
          }`}
        >
          All Franchises (3,557)
        </button>
        {franchises.map((f) => (
          <button
            key={f.id}
            onClick={() => setSelectedFranchiseId(f.id)}
            className={`shrink-0 px-3 py-1 rounded-xl text-xs font-bold border-2 cursor-pointer transition-all ${
              selectedFranchiseId === f.id
                ? 'text-black border-black shadow-[2px_2px_0px_#000]'
                : 'bg-[#141824] text-slate-400 border-black'
            }`}
            style={{
              backgroundColor: selectedFranchiseId === f.id ? f.accentColor : undefined
            }}
          >
            {f.name} ({f.totalEpisodes})
          </button>
        ))}
      </div>

      {/* Results View */}
      <div className="w-full max-w-4xl mx-auto flex-1 overflow-y-auto py-4 pr-1 hide-scrollbar">
        {query ? (
          searchResults.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              <div className="text-xs font-mono font-bold text-slate-400 mb-1 flex items-center justify-between">
                <span>FOUND {searchResults.length} EPISODES IN CATALOG</span>
                <span className="text-[#CCFF00]">Instant Stream Ready</span>
              </div>

              {searchResults.map(({ franchise, season, episode }) => {
                const sizeText = episode.sizeGb 
                  ? `${episode.sizeGb} GB` 
                  : episode.sizeMb 
                    ? `${episode.sizeMb} MB` 
                    : null;

                return (
                  <div
                    key={episode.id}
                    onClick={() => {
                      onPlayEpisode(franchise, episode);
                      onClose();
                    }}
                    className="group flex items-center justify-between gap-3 p-3 sm:p-4 rounded-2xl bg-[#141824] hover:bg-[#1c2234] border-2 border-black shadow-[3px_3px_0px_#000] hover:shadow-[4px_4px_0px_#000] transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3 truncate">
                      {/* Franchise Color Pill */}
                      <div
                        className="w-10 h-10 rounded-xl border-2 border-black shadow-[1.5px_1.5px_0px_#000] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
                        style={{ backgroundColor: franchise.accentColor }}
                      >
                        <Play className="w-4 h-4 fill-black ml-0.5" />
                      </div>

                      <div className="truncate">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span
                            className="text-[10px] font-black uppercase px-2 py-0.5 rounded-lg border border-black"
                            style={{ backgroundColor: franchise.accentColor, color: '#000000' }}
                          >
                            {franchise.name}
                          </span>
                          <span className="text-xs font-mono font-bold text-[#CCFF00]">
                            {episode.isMovie ? `Movie ${episode.episodeNumber}` : `S${episode.seasonNumber} : E${episode.episodeNumber}`}
                          </span>
                        </div>

                        <h4 className="text-xs sm:text-sm font-bold text-white group-hover:text-[#CCFF00] truncate">
                          {episode.cleanTitle || episode.title}
                        </h4>

                        <p className="text-[11px] font-mono text-slate-400 truncate max-w-lg">
                          {season.name} • EP {episode.episodeNumber} • {episode.sizeMb ? `${episode.sizeMb} MB` : 'HD'}
                        </p>
                      </div>
                    </div>

                    {/* Metadata & Play Trigger */}
                    <div className="flex items-center gap-3 shrink-0">
                      {sizeText && (
                        <div className="hidden sm:flex items-center gap-1 text-[11px] font-mono text-slate-400">
                          <HardDrive className="w-3 h-3 text-[#CCFF00]" />
                          <span>{sizeText}</span>
                        </div>
                      )}

                      <span className="text-xs font-black text-black bg-[#CCFF00] border-2 border-black px-3 py-1 rounded-xl shadow-[1.5px_1.5px_0px_#000] group-hover:scale-105 transition-transform">
                        ▶ Play
                      </span>
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-20 text-center">
              <div className="w-16 h-16 rounded-2xl bg-[#141824] border-2 border-black shadow-[4px_4px_0px_#FF5353] flex items-center justify-center text-[#FF5353] mx-auto mb-4">
                <Search className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black text-white font-display mb-1">
                No Episodes Found
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                No video assets in the 3,557 catalog match "{query}". Try searching by episode name, number, or cartoon character.
              </p>
            </div>
          )
        ) : (
          <div className="py-12">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-[#CCFF00]" />
              <h3 className="text-sm font-black text-white font-display uppercase tracking-wider">
                Explore Verified Franchises
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {franchises.map((f) => (
                <div
                  key={f.id}
                  onClick={() => {
                    onSelectFranchise(f);
                    onClose();
                  }}
                  className="p-4 rounded-2xl bg-[#141824] hover:bg-[#1e2436] border-2 border-black shadow-[3px_3px_0px_#000] flex items-center justify-between cursor-pointer transition-all"
                >
                  <div>
                    <span
                      className="text-[10px] font-black uppercase px-2 py-0.5 rounded-lg border border-black mb-1.5 inline-block"
                      style={{ backgroundColor: f.accentColor, color: '#000000' }}
                    >
                      {f.badge}
                    </span>
                    <h4 className="text-sm font-black text-white font-display">
                      {f.name}
                    </h4>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                      {f.totalEpisodes} Playable Episodes
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#CCFF00]">
                    Browse →
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

    </div>
  );
};
