import { ExternalLink, Maximize2, Minimize2, X } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';

export function YouTubeVideoStage() {
  const {
    currentTrack,
    isYouTubeTrack,
    ytHostRef,
    ytError,
    isVideoOpen,
    toggleVideoStage,
    backgroundNotice,
    dismissBackgroundNotice,
  } = usePlayer();

  if (!isYouTubeTrack || !currentTrack) return null;

  return (
    <div
      className={`fixed bottom-[144px] md:bottom-[108px] right-3 sm:right-6 z-40 rounded-2xl overflow-hidden liquid-glass-player border border-[#A855F7]/35 shadow-[0_24px_60px_rgba(0,0,0,0.75),0_0_28px_rgba(168,85,247,0.2)] transition-all duration-200 ${
        isVideoOpen ? 'w-[300px] sm:w-[440px]' : 'w-[260px]'
      }`}
    >
      <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-gradient-to-r from-[#A855F7]/15 via-[#3B82F6]/10 to-transparent border-b border-white/10 text-white">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold truncate">{currentTrack.title}</p>
          <p className="text-[10px] text-[#CBD5E1] truncate">
            YouTube Embed (Screen-On Only) · {currentTrack.artistName}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href={currentTrack.youtubeUrl || `https://www.youtube.com/watch?v=${currentTrack.youtubeVideoId}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Watch on YouTube"
            className="p-1.5 rounded-lg text-[#CBD5E1] hover:text-white hover:bg-white/10 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={toggleVideoStage}
            aria-label={isVideoOpen ? 'Compact video player' : 'Expand video player'}
            className="p-1.5 rounded-lg text-[#CBD5E1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {isVideoOpen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      <div className={`relative w-full bg-black ${isVideoOpen ? 'aspect-video' : 'h-[148px]'}`}>
        <div ref={ytHostRef} className="w-full h-full" />
        {ytError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-[#0B0D12]/95 text-white">
            <p className="text-xs font-medium">{ytError}</p>
            <a
              href={currentTrack.youtubeUrl || `https://www.youtube.com/watch?v=${currentTrack.youtubeVideoId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 px-3 py-1.5 rounded-full bg-[#3B82F6] text-white text-[11px] font-semibold"
            >
              Open on YouTube
            </a>
          </div>
        )}
      </div>

      {backgroundNotice && (
        <div className="px-3 py-2 bg-white/[0.05] border-t border-white/10 flex items-start justify-between gap-2 text-[11px] text-[#CBD5E1]">
          <span>{backgroundNotice}</span>
          <button
            type="button"
            onClick={dismissBackgroundNotice}
            aria-label="Dismiss notice"
            className="text-[#94A3B8] hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
