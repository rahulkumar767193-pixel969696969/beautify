import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ApiError, apiRequest } from '../services/apiClient';

const AuthContext = createContext(null);

const AUTH_STORAGE_KEY = 'beatify_auth_session_v1';

function loadSavedSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const saved = loadSavedSession();
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [user, setUser] = useState(() => saved?.user || null);
  const [accessToken, setAccessToken] = useState(() => saved?.accessToken || null);
  const [refreshToken, setRefreshToken] = useState(() => saved?.refreshToken || null);
  const [preferredLanguages, setPreferredLanguages] = useState(
    () => saved?.preferredLanguages || ['hindi', 'telugu', 'english']
  );
  const [audioQuality, setAudioQuality] = useState(() => saved?.audioQuality || 'high');
  const [isLoading, setIsLoading] = useState(true);

  const refreshPromiseRef = useRef(null);
  const tokenRef = useRef(accessToken);
  const refreshTokenRef = useRef(refreshToken);

  useEffect(() => {
    tokenRef.current = accessToken;
  }, [accessToken]);

  useEffect(() => {
    refreshTokenRef.current = refreshToken;
  }, [refreshToken]);

  const persistSession = useCallback(
    (nextUser, nextToken, nextRefreshToken, nextLangs, nextQuality) => {
      try {
        if (!nextUser) {
          localStorage.removeItem(AUTH_STORAGE_KEY);
        } else {
          localStorage.setItem(
            AUTH_STORAGE_KEY,
            JSON.stringify({
              user: nextUser,
              accessToken: nextToken || null,
              refreshToken: nextRefreshToken || null,
              preferredLanguages: nextLangs || ['hindi', 'telugu', 'english'],
              audioQuality: nextQuality || 'high',
            })
          );
        }
      } catch {
        // Ignore storage errors
      }
    },
    []
  );

  const clearAuthState = useCallback(() => {
    tokenRef.current = null;
    refreshTokenRef.current = null;
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
    persistSession(null, null, null, preferredLanguages, audioQuality);
  }, [persistSession, preferredLanguages, audioQuality]);

  const refreshSession = useCallback(async () => {
    const currentRefresh = refreshTokenRef.current;
    if (!currentRefresh) return null;

    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    refreshPromiseRef.current = (async () => {
      try {
        const res = await apiRequest('/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({ refresh_token: currentRefresh }),
        });
        const nextToken = res.access_token || null;
        const nextRefresh = res.refresh_token || currentRefresh;
        const nextLangs = res.preferred_languages || preferredLanguages;
        const nextQuality = res.audio_quality || audioQuality;
        const nextUser = {
          id: res.user?.id,
          email: res.user?.email,
          display_name: res.user?.display_name || 'Listener',
          bio: res.user?.bio || '',
          mode: 'supabase',
        };

        tokenRef.current = nextToken;
        refreshTokenRef.current = nextRefresh;
        setUser(nextUser);
        setAccessToken(nextToken);
        setRefreshToken(nextRefresh);
        setPreferredLanguages(nextLangs);
        setAudioQuality(nextQuality);
        persistSession(nextUser, nextToken, nextRefresh, nextLangs, nextQuality);
        return nextToken;
      } catch {
        clearAuthState();
        return null;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();

    return refreshPromiseRef.current;
  }, [preferredLanguages, audioQuality, persistSession, clearAuthState]);

  const authorizedRequest = useCallback(
    async (endpoint, options = {}) => {
      const token = tokenRef.current;
      const sendWithToken = (bearer) =>
        apiRequest(endpoint, {
          ...options,
          headers: {
            ...(options.headers || {}),
            ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
          },
        });

      try {
        return await sendWithToken(token);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401 && refreshTokenRef.current) {
          const freshToken = await refreshSession();
          if (freshToken) {
            return sendWithToken(freshToken);
          }
        }
        throw err;
      }
    },
    [refreshSession]
  );

  useEffect(() => {
    let active = true;

    async function bootstrapAuth() {
      try {
        const statusRes = await apiRequest('/auth/status');
        if (!active) return;
        const configured = Boolean(statusRes.supabaseConfigured);
        setSupabaseConfigured(configured);

        if (configured && (tokenRef.current || refreshTokenRef.current)) {
          try {
            if (!tokenRef.current && refreshTokenRef.current) {
              await refreshSession();
            }
            if (!tokenRef.current) return;
            const meRes = await authorizedRequest('/auth/me');
            if (!active) return;
            if (meRes?.authenticated && meRes.user) {
              const nextLangs = meRes.preferred_languages || preferredLanguages;
              const nextQuality = meRes.audio_quality || audioQuality;
              setUser(meRes.user);
              setPreferredLanguages(nextLangs);
              setAudioQuality(nextQuality);
              persistSession(
                meRes.user,
                tokenRef.current,
                refreshTokenRef.current,
                nextLangs,
                nextQuality
              );
            }
          } catch {
            // Leave clearAuthState from authorizedRequest if refresh failed
          }
        }
      } catch {
        if (!active) return;
        setSupabaseConfigured(false);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    bootstrapAuth();
    return () => {
      active = false;
    };
    // Run once on mount to verify backend status & hydrate current session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const register = useCallback(
    async ({ email, password, displayName }) => {
      if (supabaseConfigured) {
        const res = await apiRequest('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ email, password, display_name: displayName }),
        });

        if (res.requiresConfirmation || !res.access_token) {
          return {
            requiresConfirmation: true,
            email: res.user?.email || email,
            message:
              res.message ||
              'Account created. Check your email to confirm your address before signing in.',
          };
        }

        const nextUser = {
          id: res.user?.id,
          email: res.user?.email || email,
          display_name: res.user?.display_name || displayName,
          bio: '',
          mode: 'supabase',
        };
        tokenRef.current = res.access_token;
        refreshTokenRef.current = res.refresh_token || null;
        setUser(nextUser);
        setAccessToken(res.access_token);
        setRefreshToken(res.refresh_token || null);
        persistSession(
          nextUser,
          res.access_token,
          res.refresh_token || null,
          preferredLanguages,
          audioQuality
        );
        return { requiresConfirmation: false, user: nextUser };
      }

      // Local profile session fallback when Supabase env keys are not set
      const localUser = {
        id: `local-${Date.now().toString(36)}`,
        email: email.trim(),
        display_name: displayName.trim() || email.split('@')[0],
        bio: 'BEATIFY Listener',
        mode: 'local',
      };
      setUser(localUser);
      setAccessToken(null);
      setRefreshToken(null);
      persistSession(localUser, null, null, preferredLanguages, audioQuality);
      return { requiresConfirmation: false, user: localUser };
    },
    [supabaseConfigured, persistSession, preferredLanguages, audioQuality]
  );

  const login = useCallback(
    async ({ email, password }) => {
      if (supabaseConfigured) {
        const res = await apiRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        const nextLangs = res.preferred_languages || preferredLanguages;
        const nextQuality = res.audio_quality || audioQuality;
        const nextUser = {
          id: res.user?.id,
          email: res.user?.email || email,
          display_name: res.user?.display_name || email.split('@')[0],
          bio: res.user?.bio || '',
          mode: 'supabase',
        };
        tokenRef.current = res.access_token || null;
        refreshTokenRef.current = res.refresh_token || null;
        setUser(nextUser);
        setAccessToken(res.access_token || null);
        setRefreshToken(res.refresh_token || null);
        setPreferredLanguages(nextLangs);
        setAudioQuality(nextQuality);
        persistSession(
          nextUser,
          res.access_token || null,
          res.refresh_token || null,
          nextLangs,
          nextQuality
        );
        return nextUser;
      }

      const localUser = {
        id: `local-${email.toLowerCase()}`,
        email: email.trim(),
        display_name: email.split('@')[0],
        bio: 'BEATIFY Listener',
        mode: 'local',
      };
      setUser(localUser);
      setAccessToken(null);
      setRefreshToken(null);
      persistSession(localUser, null, null, preferredLanguages, audioQuality);
      return localUser;
    },
    [supabaseConfigured, persistSession, preferredLanguages, audioQuality]
  );

  const logout = useCallback(async () => {
    const token = tokenRef.current;
    if (supabaseConfigured && token) {
      apiRequest('/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    clearAuthState();
  }, [supabaseConfigured, clearAuthState]);

  const updateProfile = useCallback(
    async ({ displayName, bio, languages, audioQuality: nextQualityArg }) => {
      const nextLangs = languages || preferredLanguages;
      const nextQuality = nextQualityArg || audioQuality;
      const nextUser = {
        ...(user || { id: 'guest', email: 'guest@beatify.local', mode: 'local' }),
        display_name: displayName?.trim() || user?.display_name || 'BEATIFY Listener',
        bio: bio ?? user?.bio ?? '',
      };

      if (supabaseConfigured && tokenRef.current) {
        await authorizedRequest('/auth/profile', {
          method: 'PATCH',
          body: JSON.stringify({
            display_name: nextUser.display_name,
            bio: nextUser.bio,
            preferred_languages: nextLangs,
            audio_quality: nextQuality,
          }),
        });
      }

      setUser(nextUser);
      setPreferredLanguages(nextLangs);
      setAudioQuality(nextQuality);
      persistSession(
        nextUser,
        tokenRef.current,
        refreshTokenRef.current,
        nextLangs,
        nextQuality
      );
      return nextUser;
    },
    [
      user,
      preferredLanguages,
      audioQuality,
      supabaseConfigured,
      authorizedRequest,
      persistSession,
    ]
  );

  return (
    <AuthContext.Provider
      value={{
        supabaseConfigured,
        isLoading,
        user,
        accessToken,
        refreshToken,
        isAuthenticated: Boolean(user),
        preferredLanguages,
        audioQuality,
        register,
        login,
        logout,
        refreshSession,
        authorizedRequest,
        updateProfile,
        applyRemotePreferences: useCallback(
          ({ preferredLanguages: langs, audioQuality: quality }) => {
            const nextLangs = langs || preferredLanguages;
            const nextQuality = quality || audioQuality;
            setPreferredLanguages(nextLangs);
            setAudioQuality(nextQuality);
            if (user) {
              persistSession(
                user,
                tokenRef.current,
                refreshTokenRef.current,
                nextLangs,
                nextQuality
              );
            }
          },
          [user, preferredLanguages, audioQuality, persistSession]
        ),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
