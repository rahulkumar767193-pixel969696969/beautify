import { Play, Trash2, X } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { formatDuration } from '../../utils/formatters';
import { EqualizerBars } from '../music/EqualizerBars';

export function QueueDrawer() {
  const {
    isQueueOpen,
    setIsQueueOpen,
    queue,
    queueIndex,
    currentTrack,
    isPlaying,
    activeContext,
    playFromQueueIndex,
    removeFromQueue,
    clearUpcomingQueue,
  } = usePlayer();

  if (!isQueueOpen) return null;

  const upcomingTracks = queue
    .map((track, idx) => ({ track, idx }))
    .filter(({ idx }) => idx > queueIndex);

  return (
    <aside
      aria-label="Playback Queue"
      className="fixed md:static inset-y-0 right-0 z-50 w-80 xl:w-96 shrink-0 md:m-3 md:ml-0 md:rounded-3xl liquid-glass flex flex-col h-full md:h-auto overflow-hidden text-white"
    >
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.1] shrink-0">
        <div>
          <h2 className="text-sm font-bold text-white tracking-tight">Playback Queue</h2>
          <p className="text-[11px] text-[#94A3B8] truncate max-w-[210px]">
            {activeContext?.name || 'BEATIFY Queue'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsQueueOpen(false)}
          aria-label="Close queue"
          className="p-1.5 rounded-full text-[#CBD5E1] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {currentTrack && (
          <section>
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#94A3B8] mb-2.5">
              Now Playing
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-gradient-to-r from-[#A855F7]/20 to-[#3B82F6]/10 border border-[#A855F7]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
              <img
                src={currentTrack.cover}
                alt={currentTrack.title}
                className="w-11 h-11 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate">{currentTrack.title}</p>
                <p className="text-xs text-[#CBD5E1] truncate">{currentTrack.artistName}</p>
              </div>
              {isPlaying && <EqualizerBars className="mr-1 shrink-0" />}
            </div>
          </section>
        )}

        <section>
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#94A3B8]">
              Next Up ({upcomingTracks.length})
            </span>
            {upcomingTracks.length > 0 && (
              <button
                type="button"
                onClick={clearUpcomingQueue}
                className="text-[11px] font-medium text-[#F97316] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {upcomingTracks.length === 0 ? (
            <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-5 text-center">
              <p className="text-xs font-medium text-white">No upcoming tracks in queue.</p>
              <p className="text-[11px] text-[#94A3B8] mt-1">
                Add songs via the track options menu.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {upcomingTracks.map(({ track, idx }) => (
                <div
                  key={`${track.id}-${idx}`}
                  className="group flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.07] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => playFromQueueIndex(idx)}
                    aria-label={`Play ${track.title}`}
                    className="relative w-9 h-9 rounded-lg overflow-hidden bg-white/[0.06] shrink-0 cursor-pointer"
                  >
                    <img
                      src={track.cover}
                      alt={track.title}
                      className="w-full h-full object-cover group-hover:opacity-45 transition-opacity"
                    />
                    <Play className="w-3.5 h-3.5 text-white fill-white absolute inset-0 m-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>

                  <button
                    type="button"
                    onClick={() => playFromQueueIndex(idx)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-white truncate">{track.title}</p>
                    <p className="text-[11px] text-[#94A3B8] truncate">
                      {track.artistName} ·{' '}
                      {track.sourceType === 'audius'
                        ? 'Audius'
                        : track.sourceType === 'licensed'
                          ? 'Licensed'
                          : 'Studio Demo'}
                    </p>
                  </button>

                  <span className="text-[11px] font-mono-num text-[#94A3B8]">
                    {formatDuration(track.duration)}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeFromQueue(idx)}
                    aria-label={`Remove ${track.title} from queue`}
                    className="p-1 text-[#94A3B8] hover:text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
