import { useMemo, useState } from 'react';
import { Clock, Disc3, Heart, Play, Plus, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AlbumCard } from '../components/music/AlbumCard';
import { ArtistCard } from '../components/music/ArtistCard';
import { PlaylistCard } from '../components/music/PlaylistCard';
import { TrackRow } from '../components/music/TrackRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { ARTISTS } from '../data/mockCatalog';
import { pluralize } from '../utils/formatters';

const LIBRARY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'liked', label: 'Liked Songs' },
  { id: 'albums', label: 'Saved Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'recent', label: 'Recently Played' },
];

export function LibraryPage() {
  const navigate = useNavigate();
  const {
    userPlaylists,
    curatedPlaylists,
    likedTracks,
    savedAlbums,
    followedArtistIds,
    recentlyPlayedTracks,
    openCreatePlaylistModal,
  } = useLibrary();
  const { playCollection } = usePlayer();

  const [activeTab, setActiveTab] = useState('all');
  const [sortBy, setSortBy] = useState('recent');

  const combinedPlaylists = useMemo(() => {
    const all = [...userPlaylists, ...curatedPlaylists];
    if (sortBy === 'alpha') return [...all].sort((a, b) => a.title.localeCompare(b.title));
    return all;
  }, [userPlaylists, curatedPlaylists, sortBy]);

  const sortedAlbums = useMemo(() => {
    if (sortBy === 'alpha') return [...savedAlbums].sort((a, b) => a.title.localeCompare(b.title));
    return savedAlbums;
  }, [savedAlbums, sortBy]);

  const followedArtists = useMemo(
    () => ARTISTS.filter((a) => followedArtistIds.includes(a.id)),
    [followedArtistIds]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            Your Library
          </h1>
          <p className="text-xs text-[#8F96A3] mt-1">
            {pluralize(userPlaylists.length, 'personal playlist')} ·{' '}
            {pluralize(likedTracks.length, 'liked song')} ·{' '}
            {pluralize(savedAlbums.length, 'saved album')} ·{' '}
            {pluralize(followedArtists.length, 'artist')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort library"
            className="rounded-full liquid-glass-pill bg-[#141720] px-3.5 py-2 text-xs text-white outline-none cursor-pointer"
          >
            <option value="recent" className="bg-[#141720] text-white">Sort: Recent</option>
            <option value="alpha" className="bg-[#141720] text-white">Sort: A – Z</option>
          </select>

          <button
            type="button"
            onClick={() => openCreatePlaylistModal(null)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full blue-teal-gradient text-white text-xs font-semibold liquid-control-active cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Playlist</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {LIBRARY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'blue-teal-gradient text-white liquid-control-active'
                : 'liquid-glass-pill text-[#CBD5E1] hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'all' && (
        <div className="space-y-10">
          <section className="space-y-4">
            <h2 className="font-display text-lg font-bold text-white">Playlists & Collections</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div
                onClick={() => navigate('/playlist/liked')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate('/playlist/liked');
                }}
                className="sm:col-span-2 group relative overflow-hidden rounded-2xl border border-[#A855F7]/40 text-white p-5 flex flex-col justify-between min-h-[210px] shadow-[0_20px_45px_rgba(0,0,0,0.6)] cursor-pointer"
              >
                <img
                  src="/covers/liked-songs.jpg"
                  alt="Liked Songs"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060711] via-[#060711]/60 to-[#A855F7]/20" />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center">
                    <Heart className="w-5 h-5 fill-[#F97316] text-[#F97316]" />
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (likedTracks.length > 0) {
                        playCollection(likedTracks, {
                          context: { type: 'playlist', id: 'liked', name: 'Liked Songs' },
                        });
                      } else {
                        navigate('/playlist/liked');
                      }
                    }}
                    aria-label="Play Liked Songs"
                    className="w-10 h-10 rounded-full blue-teal-gradient text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-xl hover:scale-105 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </button>
                </div>

                <div className="relative z-10 space-y-1.5">
                  <p className="text-xs text-white/85 line-clamp-2">
                    {likedTracks.length > 0
                      ? likedTracks.map((t) => `${t.title} · ${t.artistName}`).join('   •   ')
                      : 'Your favorite songs will appear here.'}
                  </p>
                  <h3 className="font-display text-2xl font-extrabold drop-shadow">Liked Songs</h3>
                  <p className="text-xs text-white/90">
                    {pluralize(likedTracks.length, 'liked track')}
                  </p>
                </div>
              </div>

              {combinedPlaylists.slice(0, 3).map((pl) => (
                <PlaylistCard key={pl.id} playlist={pl} />
              ))}
            </div>

            {combinedPlaylists.length > 3 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 pt-2">
                {combinedPlaylists.slice(3).map((pl) => (
                  <PlaylistCard key={pl.id} playlist={pl} />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Saved Albums</h2>
              <button
                type="button"
                onClick={() => setActiveTab('albums')}
                className="text-xs font-semibold text-[#A855F7] hover:underline cursor-pointer"
              >
                See all
              </button>
            </div>
            {sortedAlbums.length === 0 ? (
              <div className="rounded-2xl beatify-card p-8 text-center">
                <Disc3 className="w-7 h-7 text-[#8F96A3] mx-auto mb-2" />
                <p className="text-sm font-semibold text-white">No saved albums yet</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {sortedAlbums.map((album) => (
                  <AlbumCard key={album.id} album={album} />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Followed Artists</h2>
              <button
                type="button"
                onClick={() => setActiveTab('artists')}
                className="text-xs font-semibold text-[#A855F7] hover:underline cursor-pointer"
              >
                See all
              </button>
            </div>
            {followedArtists.length === 0 ? (
              <div className="rounded-2xl beatify-card p-8 text-center">
                <UserRound className="w-7 h-7 text-[#8F96A3] mx-auto mb-2" />
                <p className="text-sm font-semibold text-white">No followed artists yet</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {followedArtists.map((artist) => (
                  <ArtistCard key={artist.id} artist={artist} />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Recently Played</h2>
              <Link to="/history" className="text-xs font-semibold text-[#F97316] hover:underline">
                Full History
              </Link>
            </div>
            <div className="rounded-2xl beatify-card p-2 sm:p-3">
              {recentlyPlayedTracks.slice(0, 5).map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  trackList={recentlyPlayedTracks}
                  context={{ type: 'history', id: 'recently-played', name: 'Recently Played' }}
                />
              ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'playlists' && (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {combinedPlaylists.map((pl) => (
            <PlaylistCard key={pl.id} playlist={pl} />
          ))}
        </section>
      )}

      {activeTab === 'liked' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#8F96A3]">{pluralize(likedTracks.length, 'liked track')}</p>
            {likedTracks.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  playCollection(likedTracks, {
                    context: { type: 'playlist', id: 'liked', name: 'Liked Songs' },
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full blue-teal-gradient text-white text-xs font-semibold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play Liked Songs
              </button>
            )}
          </div>
          {likedTracks.length === 0 ? (
            <div className="rounded-2xl beatify-card p-10 text-center space-y-3">
              <Heart className="w-8 h-8 text-[#8F96A3] mx-auto" />
              <p className="text-sm font-semibold text-white">No liked songs yet</p>
              <Link
                to="/search"
                className="inline-block px-4 py-2 rounded-full blue-teal-gradient text-xs font-semibold text-white"
              >
                Browse Music
              </Link>
            </div>
          ) : (
            <div className="rounded-2xl beatify-card p-2 sm:p-3">
              {likedTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  trackList={likedTracks}
                  context={{ type: 'playlist', id: 'liked', name: 'Liked Songs' }}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'albums' && (
        <section>
          {sortedAlbums.length === 0 ? (
            <div className="rounded-2xl beatify-card p-10 text-center space-y-3">
              <Disc3 className="w-8 h-8 text-[#8F96A3] mx-auto" />
              <p className="text-sm font-semibold text-white">No saved albums</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {sortedAlbums.map((album) => (
                <AlbumCard key={album.id} album={album} />
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'artists' && (
        <section>
          {followedArtists.length === 0 ? (
            <div className="rounded-2xl beatify-card p-10 text-center space-y-3">
              <UserRound className="w-8 h-8 text-[#8F96A3] mx-auto" />
              <p className="text-sm font-semibold text-white">No followed artists</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {followedArtists.map((artist) => (
                <ArtistCard key={artist.id} artist={artist} />
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'recent' && (
        <section>
          {recentlyPlayedTracks.length === 0 ? (
            <div className="rounded-2xl beatify-card p-10 text-center space-y-2">
              <Clock className="w-8 h-8 text-[#8F96A3] mx-auto" />
              <p className="text-sm font-semibold text-white">Listening history is empty</p>
            </div>
          ) : (
            <div className="rounded-2xl beatify-card p-2 sm:p-3">
              {recentlyPlayedTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  trackList={recentlyPlayedTracks}
                  context={{ type: 'history', id: 'recently-played', name: 'Recently Played' }}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
