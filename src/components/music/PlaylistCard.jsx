import { Pause, Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { TRACKS } from '../../data/mockCatalog';
import { usePlayer } from '../../context/PlayerContext';
import { pluralize } from '../../utils/formatters';

export function PlaylistCard({ playlist }) {
  const navigate = useNavigate();
  const { activeContext, isPlaying, playCollection, togglePlayPause } = usePlayer();

  const isCurrentPlaylist =
    activeContext?.type === 'playlist' && activeContext?.id === playlist.id;
  const isPlaylistPlaying = isCurrentPlaylist && isPlaying;

  const playlistTracks = (playlist.trackIds || [])
    .map((id) => TRACKS.find((t) => t.id === id))
    .filter(Boolean);

  const handlePlay = (e) => {
    e.stopPropagation();
    if (isCurrentPlaylist) {
      togglePlayPause();
      return;
    }
    if (playlistTracks.length === 0) {
      navigate(`/playlist/${playlist.id}`);
      return;
    }
    playCollection(playlistTracks, {
      context: { type: 'playlist', id: playlist.id, name: playlist.title },
    });
  };

  return (
    <div
      onClick={() => navigate(`/playlist/${playlist.id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/playlist/${playlist.id}`);
        }
      }}
      className="group relative rounded-2xl beatify-card p-3.5 transition-all duration-200 cursor-pointer"
    >
      <div className="relative aspect-square rounded-xl overflow-hidden bg-[#0A0D1D] mb-3.5 shadow-[0_12px_28px_rgba(0,0,0,0.45)] ring-1 ring-white/10 group-hover:ring-[#A855F7]/50 transition-all">
        <img
          src={playlist.cover}
          alt={playlist.title}
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060711]/90 via-[#060711]/20 to-transparent pointer-events-none" />
        <button
          type="button"
          onClick={handlePlay}
          aria-label={isPlaylistPlaying ? `Pause ${playlist.title}` : `Play ${playlist.title}`}
          className={`absolute bottom-2.5 right-2.5 h-10 w-10 rounded-full blue-teal-gradient text-white flex items-center justify-center shadow-[0_8px_22px_rgba(168,85,247,0.5)] transition-all duration-200 cursor-pointer hover:scale-110 ${
            isPlaylistPlaying
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'
          }`}
        >
          {isPlaylistPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>
      </div>

      <h3 className="text-sm font-semibold text-white truncate tracking-tight">{playlist.title}</h3>
      <p className="text-xs text-[#9CA3AF] mt-1 truncate">
        {playlist.owner} · {pluralize(playlistTracks.length, 'track')}
      </p>
    </div>
  );
}
