import { useEffect, useState } from 'react';
import { Check, Globe2, LogIn, LogOut, MailCheck, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { LANGUAGE_CATEGORIES } from '../data/mockCatalog';

export function AuthPage() {
  const {
    supabaseConfigured,
    user,
    isAuthenticated,
    preferredLanguages,
    register,
    login,
    logout,
    updateProfile,
  } = useAuth();
  const { showToast } = useLibrary();

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [selectedLangs, setSelectedLangs] = useState(preferredLanguages);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmationNote, setConfirmationNote] = useState('');

  useEffect(() => {
    setDisplayName(user?.display_name || '');
    setBio(user?.bio || '');
  }, [user]);

  useEffect(() => {
    setSelectedLangs(preferredLanguages);
  }, [preferredLanguages]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setConfirmationNote('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await register({
          email,
          password,
          displayName: displayName || email.split('@')[0],
        });
        if (res?.requiresConfirmation) {
          setConfirmationNote(
            res.message || 'Check your email inbox to confirm your account, then sign in.'
          );
          setMode('login');
          showToast('Verification email sent');
        } else {
          showToast('Account registered');
        }
      } else {
        await login({ email, password });
        showToast('Signed in to BEATIFY');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleLanguagePref = (langId) => {
    setSelectedLangs((prev) =>
      prev.includes(langId) ? prev.filter((l) => l !== langId) : [...prev, langId]
    );
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await updateProfile({
        displayName: displayName || user?.display_name,
        bio,
        languages: selectedLangs.length > 0 ? selectedLangs : ['hindi'],
      });
      showToast('Profile and language preferences updated');
    } catch (err) {
      setError(err.message || 'Could not save profile preferences');
      showToast(err.message || 'Could not save profile preferences');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="rounded-2xl beatify-card p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#A855F7] shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-white">
            {supabaseConfigured
              ? 'Supabase Auth & PostgreSQL Connected'
              : 'Local Profile Session Mode (Supabase Keys Not Yet Set)'}
          </p>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            {supabaseConfigured
              ? 'Your account, playlists, likes, and history synchronize with Supabase.'
              : 'Configure backend cloud credentials and run migrations to activate cloud Supabase Auth.'}
          </p>
        </div>
      </div>

      {!isAuthenticated ? (
        <section className="rounded-3xl beatify-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-2 bg-[#0B0C0F] p-1 rounded-full w-fit border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`px-5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                mode === 'login' ? 'blue-teal-gradient text-white' : 'text-[#9CA3AF]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`px-5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                mode === 'register' ? 'blue-teal-gradient text-white' : 'text-[#9CA3AF]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[#C0C0C0] mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl liquid-glass-input px-4 py-2.5 text-sm text-white outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#C0C0C0] mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl liquid-glass-input px-4 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C0C0C0] mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl liquid-glass-input px-4 py-2.5 text-sm text-white outline-none"
              />
            </div>

            {confirmationNote && (
              <div className="flex items-start gap-2.5 rounded-xl bg-[#A855F7]/15 border border-[#A855F7]/40 px-3.5 py-2.5 text-xs text-[#E9D5FF]">
                <MailCheck className="w-4 h-4 text-[#A855F7] shrink-0 mt-0.5" />
                <span>{confirmationNote}</span>
              </div>
            )}
            {error && <p className="text-xs text-[#F87171]">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full blue-teal-gradient text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {mode === 'register' ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>{submitting ? 'Registering...' : 'Register'}</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                </>
              )}
            </button>
          </form>
        </section>
      ) : (
        <section className="rounded-3xl beatify-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full blue-teal-gradient text-white flex items-center justify-center text-xl font-bold">
                {user.display_name?.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-white">{user.display_name}</h1>
                <p className="text-xs text-[#9CA3AF]">
                  {user.email} · {user.mode === 'supabase' ? 'Supabase Account' : 'Local Profile'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                logout();
                showToast('Signed out');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#C0C0C0] mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0C0F] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#C0C0C0] mb-1.5">Bio</label>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Favorite genres or mood..."
                  className="w-full rounded-xl bg-[#0B0C0F] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#C0C0C0]">
                <Globe2 className="w-4 h-4 text-[#F97316]" />
                <span>Preferred Music Languages (drives Home Recommendations)</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {LANGUAGE_CATEGORIES.map((lang) => {
                  const active = selectedLangs.includes(lang.id);
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => toggleLanguagePref(lang.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'blue-teal-gradient text-white'
                          : 'bg-[#0B0C0F] text-[#9CA3AF] border border-white/[0.1]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      <span>{lang.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-2.5 rounded-full blue-teal-gradient text-white text-xs font-semibold cursor-pointer"
            >
              Save Preferences
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
