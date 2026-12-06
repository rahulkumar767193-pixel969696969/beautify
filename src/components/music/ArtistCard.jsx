import { Pause, Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { TRACKS } from '../../data/mockCatalog';
import { usePlayer } from '../../context/PlayerContext';

export function ArtistCard({ artist }) {
  const navigate = useNavigate();
  const { activeContext, isPlaying, playCollection, togglePlayPause } = usePlayer();

  const isCurrentArtist = activeContext?.type === 'artist' && activeContext?.id === artist.id;
  const isArtistPlaying = isCurrentArtist && isPlaying;

  const handlePlay = (e) => {
    e.stopPropagation();
    if (isCurrentArtist) {
      togglePlayPause();
      return;
    }
    const artistTracks = TRACKS.filter((t) => t.artistId === artist.id);
    playCollection(artistTracks, {
      context: { type: 'artist', id: artist.id, name: artist.name },
    });
  };

  return (
    <div
      onClick={() => navigate(`/artist/${artist.id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/artist/${artist.id}`);
        }
      }}
      className="group rounded-2xl beatify-card p-4 transition-all duration-200 cursor-pointer text-center"
    >
      <div className="relative mx-auto w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden bg-[#0A0D1D] mb-3.5 ring-2 ring-white/15 group-hover:ring-[#F97316]/70 transition-all shadow-[0_12px_28px_rgba(168,85,247,0.22)]">
        <img
          src={artist.image}
          alt={artist.name}
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060711]/70 via-transparent to-transparent pointer-events-none" />
        <button
          type="button"
          onClick={handlePlay}
          aria-label={isArtistPlaying ? `Pause ${artist.name}` : `Play ${artist.name}`}
          className={`absolute bottom-1.5 right-1.5 h-9 w-9 rounded-full blue-teal-gradient text-white flex items-center justify-center shadow-lg transition-all duration-200 cursor-pointer hover:scale-110 ${
            isArtistPlaying
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0'
          }`}
        >
          {isArtistPlaying ? (
            <Pause className="w-3.5 h-3.5 fill-current" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
          )}
        </button>
      </div>

      <h3 className="text-sm font-semibold text-white truncate">{artist.name}</h3>
      <p className="text-xs text-[#9CA3AF] mt-0.5 truncate">{artist.genre}</p>
    </div>
  );
}
