import re
from typing import Any, Optional
import httpx

from app.config import get_supabase_config

YOUTUBE_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{11}$")
AUDIUS_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{3,32}$")


class SupabaseApiError(Exception):
    """Raised when Supabase returns an HTTP error status."""

    def __init__(self, status_code: int, message: str, code: Optional[str] = None):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.code = code


class SupabaseService:
    """Handles Supabase Auth and PostgreSQL PostgREST operations using user JWTs and strict RLS."""

    def is_configured(self) -> bool:
        cfg = get_supabase_config()
        return bool(cfg["url"] and cfg["anon_key"])

    def _auth_headers(self, access_token: Optional[str] = None) -> dict[str, str]:
        cfg = get_supabase_config()
        headers = {
            "apikey": cfg["anon_key"],
            "Content-Type": "application/json",
        }
        if access_token:
            headers["Authorization"] = f"Bearer {access_token}"
        return headers

    @staticmethod
    def _parse_error(resp: httpx.Response, fallback: str) -> tuple[str, Optional[str]]:
        try:
            data = resp.json()
            if isinstance(data, dict):
                msg = (
                    data.get("error_description")
                    or data.get("msg")
                    or data.get("message")
                    or data.get("error")
                    or fallback
                )
                return str(msg), data.get("code")
        except Exception:
            pass
        return fallback, None

    async def register_user(self, email: str, password: str, display_name: str) -> dict[str, Any]:
        cfg = get_supabase_config()
        if not self.is_configured():
            return {"configured": False, "error": "Cloud authentication service is not configured."}

        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                f"{cfg['url']}/auth/v1/signup",
                headers=self._auth_headers(),
                json={
                    "email": email,
                    "password": password,
                    "data": {"display_name": display_name},
                },
            )
            data = resp.json() if resp.content else {}
            if resp.status_code >= 400:
                msg, _ = self._parse_error(resp, "Registration failed.")
                return {"configured": True, "error": msg}

            user = data.get("user") if isinstance(data.get("user"), dict) else data
            session = data.get("session") if isinstance(data.get("session"), dict) else {}
            access_token = session.get("access_token") or data.get("access_token")
            refresh_token = session.get("refresh_token") or data.get("refresh_token")
            expires_in = session.get("expires_in") or data.get("expires_in")
            user_id = user.get("id")
            user_email = user.get("email") or email

            # Empty identities array indicates an existing account in Supabase Auth
            if isinstance(user.get("identities"), list) and len(user["identities"]) == 0:
                return {
                    "configured": True,
                    "error": "An account with this email already exists. Please sign in.",
                }

            # If signup returned a confirmed session JWT, ensure profile & preferences via user JWT
            if user_id and access_token:
                try:
                    await self.ensure_profile_and_preferences(
                        user_id=user_id,
                        display_name=display_name,
                        access_token=access_token,
                    )
                except SupabaseApiError:
                    pass

            requires_confirmation = not bool(access_token)
            return {
                "configured": True,
                "requiresConfirmation": requires_confirmation,
                "message": (
                    "Account created. Please check your email to confirm your address before signing in."
                    if requires_confirmation
                    else "Account created and signed in."
                ),
                "user": {
                    "id": user_id,
                    "email": user_email,
                    "display_name": display_name,
                },
                "access_token": access_token,
                "refresh_token": refresh_token,
                "expires_in": expires_in,
            }

    async def login_user(self, email: str, password: str) -> dict[str, Any]:
        cfg = get_supabase_config()
        if not self.is_configured():
            return {"configured": False, "error": "Cloud authentication service is not configured."}

        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                f"{cfg['url']}/auth/v1/token?grant_type=password",
                headers=self._auth_headers(),
                json={"email": email, "password": password},
            )
            data = resp.json() if resp.content else {}
            if resp.status_code >= 400:
                msg, _ = self._parse_error(resp, "Invalid credentials.")
                return {"configured": True, "error": msg}

            user = data.get("user") or {}
            meta = user.get("user_metadata") or {}
            display_name = meta.get("display_name") or email.split("@")[0]
            access_token = data.get("access_token")
            user_id = user.get("id")

            profile = None
            prefs = None
            if user_id and access_token:
                try:
                    profile, prefs = await self.ensure_profile_and_preferences(
                        user_id=user_id,
                        display_name=display_name,
                        access_token=access_token,
                    )
                except SupabaseApiError:
                    pass

            return {
                "configured": True,
                "user": {
                    "id": user_id,
                    "email": user.get("email") or email,
                    "display_name": (profile or {}).get("display_name") or display_name,
                    "bio": (profile or {}).get("bio") or "",
                },
                "preferred_languages": (prefs or {}).get("preferred_languages")
                or ["hindi", "telugu", "english"],
                "audio_quality": (prefs or {}).get("audio_quality") or "high",
                "autoplay": (prefs or {}).get("autoplay", True),
                "access_token": access_token,
                "refresh_token": data.get("refresh_token"),
                "expires_in": data.get("expires_in"),
            }

    async def refresh_session(self, refresh_token: str) -> dict[str, Any]:
        cfg = get_supabase_config()
        if not self.is_configured():
            return {"configured": False, "error": "Cloud authentication service is not configured."}
        if not refresh_token:
            return {"configured": True, "error": "Missing refresh token."}

        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                f"{cfg['url']}/auth/v1/token?grant_type=refresh_token",
                headers=self._auth_headers(),
                json={"refresh_token": refresh_token},
            )
            data = resp.json() if resp.content else {}
            if resp.status_code >= 400:
                msg, _ = self._parse_error(resp, "Session expired. Please sign in again.")
                return {"configured": True, "error": msg}

            user = data.get("user") or {}
            meta = user.get("user_metadata") or {}
            email = user.get("email") or ""
            return {
                "configured": True,
                "user": {
                    "id": user.get("id"),
                    "email": email,
                    "display_name": meta.get("display_name")
                    or (email.split("@")[0] if email else "Listener"),
                },
                "access_token": data.get("access_token"),
                "refresh_token": data.get("refresh_token") or refresh_token,
                "expires_in": data.get("expires_in"),
            }

    async def logout_user(self, access_token: str) -> bool:
        cfg = get_supabase_config()
        if not self.is_configured() or not access_token:
            return False
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                f"{cfg['url']}/auth/v1/logout",
                headers=self._auth_headers(access_token=access_token),
            )
            return resp.status_code < 400

    async def get_user(self, access_token: str) -> Optional[dict[str, Any]]:
        cfg = get_supabase_config()
        if not self.is_configured() or not access_token:
            return None
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{cfg['url']}/auth/v1/user",
                headers=self._auth_headers(access_token=access_token),
            )
            if resp.status_code != 200:
                return None
            return resp.json()

    async def _rest_request(
        self,
        method: str,
        path: str,
        *,
        params: Optional[dict[str, str]] = None,
        payload: Optional[Any] = None,
        access_token: Optional[str] = None,
        prefer: Optional[str] = None,
    ) -> Any:
        cfg = get_supabase_config()
        if not self.is_configured():
            raise SupabaseApiError(503, "Database service is not configured.")

        headers = self._auth_headers(access_token=access_token)
        if prefer:
            headers["Prefer"] = prefer

        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.request(
                method,
                f"{cfg['url']}/rest/v1/{path.lstrip('/')}",
                headers=headers,
                params=params,
                json=payload,
            )
            if resp.status_code >= 400:
                msg, code = self._parse_error(resp, f"Database {method} operation failed")
                raise SupabaseApiError(resp.status_code, msg, code)
            if not resp.content:
                return []
            return resp.json()

    async def rest_select(
        self,
        table: str,
        params: dict[str, str],
        access_token: Optional[str] = None,
    ) -> list[dict[str, Any]]:
        rows = await self._rest_request(
            "GET",
            table,
            params=params,
            access_token=access_token,
        )
        return rows if isinstance(rows, list) else []

    async def rest_insert(
        self,
        table: str,
        payload: dict[str, Any] | list[dict[str, Any]],
        access_token: Optional[str] = None,
    ) -> Any:
        rows = await self._rest_request(
            "POST",
            table,
            payload=payload,
            access_token=access_token,
            prefer="return=representation",
        )
        if isinstance(payload, dict) and isinstance(rows, list):
            return rows[0] if rows else None
        return rows

    async def rest_upsert(
        self,
        table: str,
        payload: dict[str, Any] | list[dict[str, Any]],
        on_conflict: Optional[str] = None,
        access_token: Optional[str] = None,
        ignore_duplicates: bool = False,
    ) -> Any:
        strategy = "ignore-duplicates" if ignore_duplicates else "merge-duplicates"
        params = {"on_conflict": on_conflict} if on_conflict else None
        rows = await self._rest_request(
            "POST",
            table,
            params=params,
            payload=payload,
            access_token=access_token,
            prefer=f"resolution={strategy},return=representation",
        )
        if isinstance(payload, dict) and isinstance(rows, list):
            return rows[0] if rows else None
        return rows

    async def rest_update(
        self,
        table: str,
        params: dict[str, str],
        payload: dict[str, Any],
        access_token: Optional[str] = None,
    ) -> list[dict[str, Any]]:
        rows = await self._rest_request(
            "PATCH",
            table,
            params=params,
            payload=payload,
            access_token=access_token,
            prefer="return=representation",
        )
        return rows if isinstance(rows, list) else []

    async def rest_delete(
        self,
        table: str,
        params: dict[str, str],
        access_token: Optional[str] = None,
    ) -> list[dict[str, Any]]:
        rows = await self._rest_request(
            "DELETE",
            table,
            params=params,
            access_token=access_token,
            prefer="return=representation",
        )
        return rows if isinstance(rows, list) else []

    async def rest_rpc(
        self,
        fn_name: str,
        payload: dict[str, Any],
        access_token: str,
    ) -> Any:
        if not access_token:
            raise SupabaseApiError(401, "Authentication required for catalog RPC.")
        return await self._rest_request(
            "POST",
            f"rpc/{fn_name}",
            payload=payload,
            access_token=access_token,
        )

    async def ensure_profile_and_preferences(
        self,
        user_id: str,
        display_name: str,
        access_token: str,
    ) -> tuple[Optional[dict[str, Any]], Optional[dict[str, Any]]]:
        """Ensure profile and user_preferences rows exist under strict user JWT + RLS."""
        if not access_token:
            return None, None

        existing_profiles = await self.rest_select(
            "profiles",
            {"id": f"eq.{user_id}", "select": "*"},
            access_token=access_token,
        )
        if existing_profiles:
            profile = existing_profiles[0]
        else:
            profile = await self.rest_upsert(
                "profiles",
                {"id": user_id, "display_name": display_name},
                on_conflict="id",
                access_token=access_token,
                ignore_duplicates=True,
            )

        existing_prefs = await self.rest_select(
            "user_preferences",
            {"user_id": f"eq.{user_id}", "select": "*"},
            access_token=access_token,
        )
        if existing_prefs:
            prefs = existing_prefs[0]
        else:
            prefs = await self.rest_upsert(
                "user_preferences",
                {
                    "user_id": user_id,
                    "preferred_languages": ["hindi", "telugu", "english"],
                    "audio_quality": "high",
                    "autoplay": True,
                },
                on_conflict="user_id",
                access_token=access_token,
                ignore_duplicates=True,
            )
        return profile, prefs

    async def ensure_artist_metadata(
        self,
        artist: dict[str, Any],
        access_token: Optional[str] = None,
    ) -> None:
        """Verify seeded artist exists without runtime catalog mutation privileges."""
        artist_id = artist.get("id")
        if not artist_id:
            return
        existing = await self.rest_select(
            "artists",
            {"id": f"eq.{artist_id}", "select": "id"},
            access_token=access_token,
        )
        if not existing:
            raise SupabaseApiError(
                422,
                "Artist metadata is not present in the catalog.",
            )

    async def ensure_album_metadata(
        self,
        album: dict[str, Any],
        access_token: Optional[str] = None,
    ) -> None:
        """Verify seeded album exists without runtime catalog mutation privileges."""
        existing = await self.rest_select(
            "albums",
            {"id": f"eq.{album['id']}", "select": "id"},
            access_token=access_token,
        )
        if not existing:
            raise SupabaseApiError(
                422,
                "Album metadata is not present in the catalog.",
            )

    async def ensure_song_metadata(
        self,
        song: dict[str, Any],
        access_token: Optional[str] = None,
    ) -> None:
        """
        Verify seeded studio track exists OR register an external Audius track via
        the constrained `register_audius_track_metadata` Postgres RPC using user JWT.
        Never overwrites existing catalog rows and never requires service_role.
        """
        song_id = str(song.get("id") or "").strip()
        if not song_id:
            raise SupabaseApiError(422, "Missing track identifier.")

        existing = await self.rest_select(
            "songs",
            {"id": f"eq.{song_id}", "select": "id"},
            access_token=access_token,
        )
        if existing:
            return

        raw_aud = str(song.get("audius_track_id") or "").strip()
        if not raw_aud and song_id.startswith("aud-"):
            raw_aud = song_id[4:]

        if AUDIUS_ID_PATTERN.match(raw_aud) and (song.get("provider") == "audius" or song_id.startswith("aud-")):
            if not access_token:
                raise SupabaseApiError(401, "Sign in required to save Audius tracks.")
            title_clean = re.sub(r"[\x00-\x1f\x7f]+", " ", str(song.get("title") or "")).strip()
            if not title_clean:
                raise SupabaseApiError(422, "Track title cannot be empty.")
            duration_val = int(song.get("duration_seconds") or 0)
            if duration_val < 0 or duration_val > 43200:
                raise SupabaseApiError(422, "Duration must be between 0 and 43200 seconds.")
            audio_val = str(song.get("audio_url") or "").strip()
            if not re.match(r'^https://[^\s<>"{}|\\^`]+$', audio_val):
                raise SupabaseApiError(422, "Invalid Audius HTTPS audio stream URL.")
            cover_val = (str(song.get("cover_url") or "")).strip() or None
            if cover_val is not None:
                is_https = bool(re.match(r'^https://[^\s<>"{}|\\^`]+$', cover_val))
                is_local_cover = bool(re.match(r"^/covers/[A-Za-z0-9._/-]+$", cover_val)) and ".." not in cover_val
                if not (is_https or is_local_cover):
                    raise SupabaseApiError(422, "Invalid cover URL scheme or path.")
            await self.rest_rpc(
                "register_audius_track_metadata",
                {
                    "p_audius_track_id": raw_aud,
                    "p_title": title_clean[:200],
                    "p_artist_name": (song.get("artist_name") or "Audius Artist")[:150],
                    "p_language": song.get("language") or "english",
                    "p_genre": (song.get("genre") or "Independent")[:80],
                    "p_duration_seconds": duration_val,
                    "p_cover_url": cover_val[:500] if cover_val else None,
                    "p_audio_url": audio_val[:500],
                    "p_is_full_length": bool(song.get("is_full_length", False)),
                },
                access_token=access_token,
            )
            return

        raise SupabaseApiError(
            422,
            "Track metadata is not present in the authorized audio catalog.",
        )


supabase_service = SupabaseService()
