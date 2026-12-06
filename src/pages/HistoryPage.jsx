import { Clock, History as HistoryIcon, Play, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { formatDuration } from '../utils/formatters';

export function HistoryPage() {
  const { listeningHistory, clearListeningHistory, resolveTrack } = useLibrary();
  const { playTrack } = usePlayer();

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            Listening History
          </h1>
          <p className="text-xs text-[#8F96A3] mt-1">
            Chronological log of your recently played tracks and music videos
          </p>
        </div>

        {listeningHistory.length > 0 && (
          <button
            type="button"
            onClick={clearListeningHistory}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#181A20] hover:bg-[#22252E] border border-white/[0.1] text-xs font-semibold text-[#F87171] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {listeningHistory.length === 0 ? (
        <div className="rounded-2xl beatify-card p-12 text-center space-y-4">
          <HistoryIcon className="w-10 h-10 text-[#8F96A3] mx-auto" />
          <h2 className="text-base font-bold text-white">No listening history yet</h2>
          <p className="text-xs text-[#8F96A3]">
            Tracks you play will be logged here and included in BEATIFY Wrapped.
          </p>
          <Link
            to="/"
            className="inline-block px-5 py-2 rounded-full blue-teal-gradient text-white text-xs font-semibold"
          >
            Explore Home
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl beatify-card divide-y divide-white/[0.06]">
          {listeningHistory.map((item) => {
            const track = resolveTrack(item.trackId);
            const playedDate = new Date(item.playedAt).toLocaleString();
            return (
              <div
                key={item.id}
                onClick={() => track && playTrack(track)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && track) playTrack(track);
                }}
                className="group flex items-center justify-between gap-4 p-3.5 hover:bg-white/[0.04] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-[#101216] shrink-0">
                    <img src={item.cover} alt={item.title} className="w-full h-full object-cover" />
                    {track && (
                      <span className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Play className="w-4 h-4 text-white fill-white" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                    <p className="text-xs text-[#9CA3AF] truncate">
                      {item.artistName} ·{' '}
                      <span className="capitalize text-[#A855F7]">{item.language}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0 text-xs text-[#8F96A3]">
                  <span className="hidden sm:inline">{playedDate}</span>
                  <span className="inline-flex items-center gap-1 font-mono-num">
                    <Clock className="w-3.5 h-3.5" />
                    {formatDuration(item.durationSeconds)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
