import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Globe2,
  History,
  LogIn,
  LogOut,
  Search,
  User,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { musicService } from '../../services/musicService';

export function TopBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast } = useLibrary();

  const [quickQuery, setQuickQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [health, setHealth] = useState({ status: 'checking', providers: {} });
  const menuRef = useRef(null);

  useEffect(() => {
    musicService.checkHealth().then((res) => {
      if (res && typeof res === 'object') setHealth(res);
    });
  }, []);

  useEffect(() => {
    if (!location.pathname.startsWith('/search')) {
      setQuickQuery('');
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const handleQuickSearch = (e) => {
    const val = e.target.value;
    setQuickQuery(val);
    navigate(`/search?q=${encodeURIComponent(val)}`, { replace: location.pathname === '/search' });
  };

  return (
    <header className="h-14 px-4 sm:px-5 rounded-2xl liquid-glass flex items-center justify-between gap-4">
      {/* Left: Mobile Brand + History Arrows + Quick Search */}
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <Link to="/" className="md:hidden font-display text-sm font-extrabold tracking-[0.16em] chrome-text shrink-0">
          BEATIFY
        </Link>

        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate(1)}
            aria-label="Go forward"
            className="w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {!location.pathname.startsWith('/search') && (
          <div className="relative max-w-sm w-full hidden sm:block ml-1">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={quickQuery}
              onChange={handleQuickSearch}
              placeholder="Search songs, artists, languages..."
              className="w-full rounded-full liquid-glass-input pl-9 pr-8 py-1.5 text-xs text-white placeholder-[#94A3B8] outline-none"
            />
            {quickQuery && (
              <button
                type="button"
                onClick={() => setQuickQuery('')}
                aria-label="Clear quick search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right: Wrapped Link + Provider Indicator + Profile Avatar */}
      <div className="flex items-center gap-2.5">
        <Link
          to="/wrapped"
          className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full liquid-glass-pill text-[11px] font-semibold text-white"
        >
          <BarChart3 className="w-3.5 h-3.5 text-[#A855F7]" />
          <span>Wrapped</span>
        </Link>

        <div className="hidden xl:flex items-center gap-2 px-3.5 py-1.5 rounded-full liquid-glass-pill text-[11px] text-[#CBD5E1]">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              health?.providers?.youtube ? 'bg-[#F97316]' : 'bg-[#94A3B8]'
            }`}
          />
          <span>
            {health?.status === 'ok'
              ? health?.providers?.youtube
                ? 'YouTube + Studio Live'
                : 'Studio Live · YT Key Pending'
              : 'Connecting...'}
          </span>
        </div>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Profile menu"
            className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full liquid-glass-pill cursor-pointer"
          >
            <span className="w-7 h-7 rounded-full blue-teal-gradient text-white flex items-center justify-center text-xs font-bold shadow-sm">
              {isAuthenticated && user?.display_name
                ? user.display_name.slice(0, 1).toUpperCase()
                : <User className="w-3.5 h-3.5" />}
            </span>
            <span className="text-xs font-medium text-white hidden sm:inline max-w-[110px] truncate">
              {isAuthenticated ? user?.display_name : 'Sign In'}
            </span>
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl liquid-glass py-1.5 z-50 text-xs text-white">
              <div className="px-3.5 py-2 border-b border-white/[0.1]">
                <p className="font-semibold text-white truncate">
                  {isAuthenticated ? user?.display_name : 'Guest Listener'}
                </p>
                <p className="text-[11px] text-[#94A3B8] truncate">
                  {isAuthenticated ? user?.email : 'Sign in for Supabase sync'}
                </p>
              </div>

              <Link
                to="/auth"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-[#E2E8F0] hover:bg-white/[0.08] transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-[#3B82F6]" />
                {isAuthenticated ? 'Profile & Preferences' : 'Sign In / Register'}
              </Link>

              <Link
                to="/wrapped"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-[#E2E8F0] hover:bg-white/[0.08] transition-colors"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#F97316]" />
                BEATIFY Wrapped
              </Link>

              <Link
                to="/history"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-[#E2E8F0] hover:bg-white/[0.08] transition-colors"
              >
                <History className="w-3.5 h-3.5 text-[#CBD5E1]" />
                Listening History
              </Link>

              <Link
                to="/languages/hindi"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-[#E2E8F0] hover:bg-white/[0.08] transition-colors"
              >
                <Globe2 className="w-3.5 h-3.5 text-[#A855F7]" />
                8 Music Languages
              </Link>

              {isAuthenticated && (
                <>
                  <div className="my-1 border-t border-white/[0.1]" />
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMenuOpen(false);
                      showToast('Signed out');
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#CBD5E1] hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
