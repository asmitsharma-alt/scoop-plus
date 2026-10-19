import React, { useState } from 'react';
import { 
  X, 
  ExternalLink, 
  Copy, 
  Check, 
  Download, 
  Tv, 
  Smartphone, 
  Sparkles,
  Play
} from 'lucide-react';

interface ExternalPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  streamUrl: string;
  title: string;
}

export const ExternalPlayerModal: React.FC<ExternalPlayerModalProps> = ({
  isOpen,
  onClose,
  streamUrl,
  title
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  // Clean filename for .m3u playlist download
  const safeFilename = title.replace(/[^a-zA-Z0-9_\-]/g, '_') + '.m3u';

  // 1. Download .m3u playlist file for instant double-click desktop playback
  const handleDownloadM3U = () => {
    const m3uContent = `#EXTM3U\n#EXTINF:-1,${title}\n${streamUrl}\n`;
    const blob = new Blob([m3uContent], { type: 'audio/x-mpegurl;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 2. Copy direct stream link to clipboard
  const handleCopyLink = () => {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(streamUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    } else {
      const input = document.createElement('input');
      input.value = streamUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // 3. Android Intent URI for MX Player / Android Video Player Picker
  const androidIntentUrl = `intent:${streamUrl}#Intent;action=android.intent.action.VIEW;type=video/*;end`;

  // 4. VLC Universal Protocol Link
  const vlcProtocolUrl = `vlc://${streamUrl}`;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="relative w-full max-w-lg bg-[#0e121d] border-3 border-black rounded-3xl shadow-[8px_8px_0px_#000] p-5 sm:p-6 text-white overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b-2 border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#CCFF00] border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center text-black">
              <Tv className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black tracking-tight text-white font-display">
                Play in External Player
              </h3>
              <p className="text-xs text-slate-400 font-mono truncate max-w-[260px] sm:max-w-xs">
                {title}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-black/60 hover:bg-white/20 text-slate-300 border border-white/10 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feature Highlight Banner */}
        <div className="my-4 p-3 rounded-2xl bg-[#CCFF00]/10 border-2 border-[#CCFF00]/40 flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-[#CCFF00] shrink-0 mt-0.5" />
          <p className="text-[11px] sm:text-xs text-slate-200 leading-relaxed">
            <strong className="text-[#CCFF00] font-black uppercase">All Audio Tracks Supported:</strong> When playing in VLC or MX Player, all embedded audio tracks (Hindi, Japanese, etc.) and subtitles can be selected directly inside the app with full 1080p quality!
          </p>
        </div>

        {/* Player Options List */}
        <div className="flex flex-col gap-2.5">
          {/* Option 1: VLC Media Player */}
          <a
            href={vlcProtocolUrl}
            className="flex items-center justify-between p-3 sm:p-3.5 rounded-2xl bg-[#141824] hover:bg-[#1a2133] active:scale-[0.99] border-2 border-black shadow-[3px_3px_0px_#000] transition-all cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FF9900]/20 border border-[#FF9900]/40 flex items-center justify-center text-[#FF9900]">
                <Play className="w-4 h-4 fill-[#FF9900]" />
              </div>
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs sm:text-sm text-white group-hover:text-[#CCFF00] transition-colors">
                    VLC Media Player
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-[#CCFF00] text-black text-[9px] font-black uppercase">
                    Recommended
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 block">
                  Tap to launch VLC on Android, PC, or Mac
                </span>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-[#CCFF00]" />
          </a>

          {/* Option 2: Android App Picker (MX Player, Just Player, VLC) */}
          <a
            href={androidIntentUrl}
            className="flex items-center justify-between p-3 sm:p-3.5 rounded-2xl bg-[#141824] hover:bg-[#1a2133] active:scale-[0.99] border-2 border-black shadow-[3px_3px_0px_#000] transition-all cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#00F5A0]/20 border border-[#00F5A0]/40 flex items-center justify-center text-[#00F5A0]">
                <Smartphone className="w-4 h-4" />
              </div>
              <div className="text-left">
                <span className="font-bold text-xs sm:text-sm text-white group-hover:text-[#00F5A0] transition-colors block">
                  Android Video Apps (MX Player / VLC)
                </span>
                <span className="text-[10px] text-slate-400 block">
                  Opens Android system player chooser
                </span>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-[#00F5A0]" />
          </a>

          {/* Option 3: Download .M3U Playlist File */}
          <button
            onClick={handleDownloadM3U}
            className="flex items-center justify-between p-3 sm:p-3.5 rounded-2xl bg-[#141824] hover:bg-[#1a2133] active:scale-[0.99] border-2 border-black shadow-[3px_3px_0px_#000] transition-all cursor-pointer group text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#C4B5FD]/20 border border-[#C4B5FD]/40 flex items-center justify-center text-[#C4B5FD]">
                <Download className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-xs sm:text-sm text-white group-hover:text-[#C4B5FD] transition-colors block">
                  Download .M3U Playlist
                </span>
                <span className="text-[10px] text-slate-400 block">
                  Double-click to open in PotPlayer, MPV, or Windows Media Player
                </span>
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400 group-hover:text-[#C4B5FD]" />
          </button>

          {/* Option 4: Copy Direct Stream URL */}
          <button
            onClick={handleCopyLink}
            className="flex items-center justify-between p-3 sm:p-3.5 rounded-2xl bg-[#141824] hover:bg-[#1a2133] active:scale-[0.99] border-2 border-black shadow-[3px_3px_0px_#000] transition-all cursor-pointer group text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                {copied ? <Check className="w-4 h-4 text-[#00F5A0]" /> : <Copy className="w-4 h-4" />}
              </div>
              <div>
                <span className="font-bold text-xs sm:text-sm text-white group-hover:text-white transition-colors block">
                  {copied ? 'Direct Link Copied!' : 'Copy Direct Stream Link'}
                </span>
                <span className="text-[10px] text-slate-400 block font-mono truncate max-w-[220px] sm:max-w-xs">
                  {copied ? 'Ready to paste into any media player' : streamUrl}
                </span>
              </div>
            </div>
            {copied ? (
              <span className="text-xs font-mono font-bold text-[#00F5A0]">Copied</span>
            ) : (
              <Copy className="w-4 h-4 text-slate-400 group-hover:text-white" />
            )}
          </button>
        </div>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
          <span>Direct High-Speed Edge Stream</span>
          <button
            onClick={onClose}
            className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-colors cursor-pointer"
          >
            Back to Player
          </button>
        </div>
      </div>
    </div>
  );
};
