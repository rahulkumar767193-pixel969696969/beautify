import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Globe2,
  Loader2,
  Music2,
  Search as SearchIcon,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlbumCard } from '../components/music/AlbumCard';
import { ArtistCard } from '../components/music/ArtistCard';
import { PlaylistCard } from '../components/music/PlaylistCard';
import { TrackRow } from '../components/music/TrackRow';
import { useLibrary } from '../context/LibraryContext';
import { LANGUAGE_CATEGORIES } from '../data/mockCatalog';
import { musicService } from '../services/musicService';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'languages', label: 'Languages' },
];

const GENRE_FILTERS = ['All Genres', 'Bollywood', 'Tollywood', 'Electronic', 'Acoustic', 'Pop', 'Folk'];

const SUGGESTED_QUERIES = ['Ambient', 'Electronic', 'Nocturne', 'Punjabi', 'Hindi Acoustic', 'Chill'];

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { userPlaylists } = useLibrary();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [language, setLanguage] = useState(searchParams.get('lang') || 'all');
  const [genreFilter, setGenreFilter] = useState('All Genres');
  const [activeFilter, setActiveFilter] = useState('all');
  const [pageToken, setPageToken] = useState(null);
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);

  const inputRef = useRef(null);

  useEffect(() => {
    const paramQ = searchParams.get('q') || '';
    if (paramQ !== query) setQuery(paramQ);
  }, [searchParams]);

  useEffect(() => {
    musicService.getCategories().then(setCategories);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        const tag = document.activeElement?.tagName?.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
          inputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      setIsSearching(false);
      return;
    }

    let active = true;
    setIsSearching(true);

    const effectiveQuery =
      genreFilter !== 'All Genres' ? `${trimmed} ${genreFilter}` : trimmed;

    const timer = setTimeout(() => {
      musicService
        .searchCatalog({
          query: effectiveQuery,
          language,
          pageToken,
          userPlaylists,
        })
        .then((data) => {
          if (!active) return;
          setResults(data);
          setIsSearching(false);
        });
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, language, genreFilter, pageToken, userPlaylists]);

  const updateQuery = (nextQ, nextLang = language) => {
    setQuery(nextQ);
    setPageToken(null);
    const params = {};
    if (nextQ) params.q = nextQ;
    if (nextLang && nextLang !== 'all') params.lang = nextLang;
    setSearchParams(params, { replace: true });
  };

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    setPageToken(null);
    const params = {};
    if (query) params.q = query;
    if (nextLang !== 'all') params.lang = nextLang;
    setSearchParams(params, { replace: true });
  };

  const hasQuery = query.trim().length > 0;
  const aud = results?.audius || {};
  const audItems = aud.items || [];
  const licensedItems = results?.licensed?.items || [];
  const localTracks = results?.localTracks || [];
  const combinedAuthorizedSongs = [...licensedItems, ...localTracks];
  const albums = results?.albums || [];
  const artists = results?.artists || [];
  const playlists = results?.playlists || [];

  const matchingLanguages = LANGUAGE_CATEGORIES.filter((l) => {
    if (!hasQuery) return true;
    const q = query.toLowerCase();
    return (
      l.name.toLowerCase().includes(q) ||
      l.shortName.toLowerCase().includes(q) ||
      l.tagline.toLowerCase().includes(q) ||
      language === l.id
    );
  });

  const totalMatches =
    audItems.length +
    combinedAuthorizedSongs.length +
    albums.length +
    artists.length +
    playlists.length;

  const showSongs = activeFilter === 'all' || activeFilter === 'songs';
  const showArtists = activeFilter === 'all' || activeFilter === 'artists';
  const showAlbums = activeFilter === 'all' || activeFilter === 'albums';
  const showPlaylists = activeFilter === 'all' || activeFilter === 'playlists';
  const showLanguages = activeFilter === 'all' || activeFilter === 'languages';

  return (
    <div className="space-y-7">
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">Search</h1>
          <p className="text-xs text-[#8F96A3] mt-1">
            Search studio demo tracks, Audius open-audio music, artists, albums, and playlists
            across 8 languages
          </p>
        </div>

        <div className="relative max-w-2xl">
          <SearchIcon className="w-4 h-4 text-[#94A3B8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => updateQuery(e.target.value)}
            placeholder="What do you want to listen to? (Press /)"
            className="w-full rounded-full liquid-glass-input pl-11 pr-11 py-3 text-sm text-white placeholder-[#94A3B8] outline-none shadow-lg"
          />
          {query && (
            <button
              type="button"
              onClick={() => updateQuery('')}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#94A3B8] hover:text-white hover:bg-white/[0.08] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Language Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#94A3B8] mr-1">
            <Globe2 className="w-3.5 h-3.5 text-[#A855F7]" />
            Language:
          </span>
          <button
            type="button"
            onClick={() => handleLanguageChange('all')}
            className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
              language === 'all'
                ? 'blue-teal-gradient text-white font-semibold shadow-sm'
                : 'liquid-glass-pill text-[#CBD5E1] hover:text-white'
            }`}
          >
            All
          </button>
          {LANGUAGE_CATEGORIES.map((lf) => (
            <button
              key={lf.id}
              type="button"
              onClick={() => handleLanguageChange(lf.id)}
              className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                language === lf.id
                  ? 'blue-teal-gradient text-white font-semibold shadow-sm'
                  : 'liquid-glass-pill text-[#CBD5E1] hover:text-white'
              }`}
            >
              {lf.shortName}
            </button>
          ))}
        </div>

        {/* Genre & Type Filters */}
        {hasQuery && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    activeFilter === tab.id
                      ? 'blue-teal-gradient text-white liquid-control-active'
                      : 'liquid-glass-pill text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
              aria-label="Filter by genre"
              className="rounded-full liquid-glass-pill px-3.5 py-1.5 text-xs text-white outline-none cursor-pointer bg-[#141720]"
            >
              {GENRE_FILTERS.map((g) => (
                <option key={g} value={g} className="bg-[#141720] text-white">
                  {g}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Browse Languages & Moods Grid (Empty Query) */}
      {!hasQuery && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#F97316]" />
            <h2 className="font-display text-lg font-bold text-white">Browse All Categories</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat, idx) => {
              const targetPath =
                cat.id === 'romantic'
                  ? '/playlist/romantic-songs'
                  : cat.id === 'workout'
                    ? '/playlist/workout-music'
                    : cat.id === 'chill'
                      ? '/playlist/chill-vibes'
                      : cat.id === 'study'
                        ? '/playlist/study-music'
                        : `/languages/${cat.language}`;
              return (
                <Link
                  key={cat.id}
                  to={targetPath}
                  className="group relative overflow-hidden rounded-2xl beatify-card text-left h-36 flex flex-col justify-between shadow-lg transition-all text-white p-5"
                >
                  <img
                    src={cat.cover || '/covers/discover-more.jpg'}
                    alt={cat.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060711]/95 via-[#060711]/55 to-black/25" />
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="text-[10px] font-mono-num uppercase tracking-[0.18em] text-[#CBD5E1]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <Disc3 className="w-5 h-5 text-white/80 group-hover:rotate-45 group-hover:text-[#F97316] transition-all duration-300" />
                  </div>
                  <div className="relative z-10">
                    <h3 className="font-display text-base font-bold drop-shadow">{cat.name}</h3>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">{cat.subtitle}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Loading */}
      {isSearching && (
        <div className="rounded-2xl beatify-card p-10 flex items-center justify-center gap-3 text-sm text-[#C0C0C0]">
          <Loader2 className="w-5 h-5 animate-spin text-[#3B82F6]" />
          <span>Querying music providers...</span>
        </div>
      )}

      {/* Empty Results */}
      {hasQuery && !isSearching && results && totalMatches === 0 && (
        <div className="rounded-2xl beatify-card p-10 text-center space-y-4">
          <SearchIcon className="w-8 h-8 text-[#8F96A3] mx-auto" />
          <div>
            <h3 className="text-base font-bold text-white">
              No results matched &ldquo;{query}&rdquo;
            </h3>
            <p className="text-xs text-[#8F96A3] mt-1">
              {aud.error
                ? aud.error
                : 'No studio demo or Audius open-audio track matched. Mainstream commercial film labels are unavailable without licensing.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {SUGGESTED_QUERIES.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => updateQuery(chip, 'all')}
                className="px-3.5 py-1.5 rounded-full bg-[#22252E] hover:bg-[#2C303B] text-xs font-medium text-white cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search Results */}
      {hasQuery && !isSearching && results && (
        <div className="space-y-9">
          {/* Provider 1: Studio Demo & Licensed Audio Tracks */}
          {showSongs && combinedAuthorizedSongs.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg font-bold text-white">
                  Studio Demo & Licensed Tracks ({combinedAuthorizedSongs.length})
                </h2>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#93C5FD]">
                  Supports background playback
                </span>
              </div>
              <div className="rounded-2xl beatify-card p-2 sm:p-3">
                {combinedAuthorizedSongs.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    trackList={combinedAuthorizedSongs}
                    context={{ type: 'search', id: `search-${query}`, name: `Search: ${query}` }}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Provider 2: Audius Open Audio Catalog (Free, Verified Streams Only) */}
          {showSongs && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <Music2 className="w-5 h-5 text-[#A855F7]" />
                  <h2 className="font-display text-lg font-bold text-white">
                    Audius Open Audio ({audItems.length})
                  </h2>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#A855F7]/15 border border-[#A855F7]/30 text-[#E9D5FF]">
                    Independent · Background Audio
                  </span>
                </div>

                {(aud.prevPageToken || aud.nextPageToken) && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!aud.prevPageToken}
                      onClick={() => setPageToken(aud.prevPageToken)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#181A20] border border-white/10 text-xs text-white disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={!aud.nextPageToken}
                      onClick={() => setPageToken(aud.nextPageToken)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#181A20] border border-white/10 text-xs text-white disabled:opacity-40 cursor-pointer"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {aud.error ? (
                <div className="rounded-2xl beatify-card p-5 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-[#3B82F6] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-white">Audius Connection Notice</p>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">{aud.error}</p>
                  </div>
                </div>
              ) : audItems.length === 0 ? (
                <div className="rounded-2xl beatify-card p-4 text-xs text-[#9CA3AF]">
                  No verified Audius open-audio tracks matched &ldquo;{query}&rdquo;. Commercial label
                  songs (Bollywood/Tollywood/Punjabi/Tamil/Kannada/Malayalam/Bhojpuri film hits) are
                  unavailable without a commercial license.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="rounded-2xl beatify-card p-2 sm:p-3">
                    {audItems.map((track, idx) => (
                      <TrackRow
                        key={track.id}
                        track={track}
                        index={idx}
                        trackList={audItems}
                        context={{ type: 'audius', id: `aud-${query}`, name: `Audius: ${query}` }}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-[#8F96A3]">
                    Tracks streamed from independent creators on Audius. Mainstream commercial label
                    tracks are not included unless a licensed source is configured.
                  </p>
                </div>
              )}
            </section>
          )}

          {showArtists && artists.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-white">
                Artists ({artists.length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {artists.map((artist) => (
                  <ArtistCard key={artist.id} artist={artist} />
                ))}
              </div>
            </section>
          )}

          {showAlbums && albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-white">
                Albums ({albums.length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {albums.map((album) => (
                  <AlbumCard key={album.id} album={album} />
                ))}
              </div>
            </section>
          )}

          {showPlaylists && playlists.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-white">
                Playlists ({playlists.length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {playlists.map((playlist) => (
                  <PlaylistCard key={playlist.id} playlist={playlist} />
                ))}
              </div>
            </section>
          )}

          {showLanguages && matchingLanguages.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-white">
                Language Hubs ({matchingLanguages.length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                {matchingLanguages.map((lang) => (
                  <Link
                    key={lang.id}
                    to={`/languages/${lang.id}`}
                    className="group rounded-2xl beatify-card p-2.5 transition-all"
                  >
                    <div className="aspect-square rounded-xl overflow-hidden mb-2">
                      <img
                        src={lang.cover}
                        alt={lang.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <p className="text-xs font-bold text-white truncate">{lang.shortName}</p>
                    <p className="text-[10px] text-[#8F96A3] truncate">{lang.name}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
