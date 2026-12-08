import { Heart, ListPlus, Pause, Play, Youtube } from 'lucide-react';
import { useLibrary } from '../../context/LibraryContext';
import { usePlayer } from '../../context/PlayerContext';
import { formatDuration } from '../../utils/formatters';

export function VideoCard({ track, trackList, context }) {
  const { currentTrack, isPlaying, playTrack, addToQueue } = usePlayer();
  const { isTrackLiked, toggleLikeTrack } = useLibrary();

  const isCurrent = currentTrack?.id === track.id;
  const isTrackPlaying = isCurrent && isPlaying;
  const liked = isTrackLiked(track.id);

  const handlePlay = () => playTrack(track, trackList, context);

  return (
    <div
      onClick={handlePlay}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handlePlay();
        }
      }}
      className={`group rounded-2xl beatify-card overflow-hidden transition-all duration-200 cursor-pointer flex flex-col ${
        isCurrent ? 'ring-2 ring-[#A855F7] shadow-[0_0_24px_rgba(168,85,247,0.35)]' : ''
      }`}
    >
      <div className="relative aspect-video bg-[#060711] overflow-hidden">
        <img
          src={track.cover}
          alt={track.title}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 ease-out"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060711]/90 via-[#060711]/20 to-transparent" />

        <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/80 text-white text-[10px] font-semibold">
          <Youtube className="w-3 h-3 text-[#F87171]" />
          <span>YouTube · Screen-On</span>
        </div>

        {track.duration > 0 && (
          <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono-num">
            {formatDuration(track.duration)}
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handlePlay();
          }}
          aria-label={isTrackPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className={`absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full blue-teal-gradient text-white flex items-center justify-center shadow-lg transition-all cursor-pointer hover:scale-105 ${
            isTrackPlaying ? 'opacity-100' : 'opacity-90 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          {isTrackPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>
      </div>

      <div className="p-3.5 flex items-start justify-between gap-2 flex-1">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white line-clamp-1">{track.title}</h3>
          <p className="text-xs text-[#9CA3AF] truncate mt-0.5">{track.artistName}</p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleLikeTrack(track);
            }}
            aria-label="Like video"
            className="p-1.5 rounded-full text-[#9CA3AF] hover:text-[#F97316] cursor-pointer"
          >
            <Heart className={`w-4 h-4 ${liked ? 'fill-[#F97316] text-[#F97316]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              addToQueue(track);
            }}
            aria-label="Add to queue"
            className="p-1.5 rounded-full text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <ListPlus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
