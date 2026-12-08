import html
import re
import time
from typing import Any, Optional
from urllib.parse import quote
import httpx

from app.config import get_audius_config, get_cache_ttl
from app.providers.base import BaseMusicProvider

SUPPORTED_LANGUAGES = {
    "hindi": {"label": "Hindi", "query_hint": "hindi"},
    "telugu": {"label": "Telugu", "query_hint": "telugu"},
    "english": {"label": "English", "query_hint": ""},
    "punjabi": {"label": "Punjabi", "query_hint": "punjabi"},
    "bhojpuri": {"label": "Bhojpuri", "query_hint": "bhojpuri"},
    "tamil": {"label": "Tamil", "query_hint": "tamil"},
    "malayalam": {"label": "Malayalam", "query_hint": "malayalam"},
    "kannada": {"label": "Kannada", "query_hint": "kannada"},
}

AUDIUS_TRACK_ID_RE = re.compile(r"^[A-Za-z0-9_-]{3,32}$")

_audius_cache: dict[tuple, tuple[float, dict[str, Any]]] = {}


def _extract_artwork(track: dict[str, Any]) -> str:
    artwork = track.get("artwork") or track.get("cover_art_sizes")
    if isinstance(artwork, dict):
        for size in ("480x480", "1000x1000", "150x150", "medium", "big", "small"):
            candidate = artwork.get(size)
            if isinstance(candidate, str) and candidate.startswith("https://"):
                return candidate
    if isinstance(artwork, str) and artwork.startswith("https://"):
        return artwork
    return "/covers/album-2.jpg"


def _verify_audius_stream_availability(track: dict[str, Any]) -> tuple[bool, bool]:
    """
    Validate Audius track stream availability strictly.
    Returns (can_include, is_verified_full_length).
    Never marks gated, unlisted, or unverified streams as full-length.
    """
    tid = str(track.get("id") or "").strip()
    if not AUDIUS_TRACK_ID_RE.match(tid):
        return False, False
    if track.get("is_delete") or track.get("is_unlisted"):
        return False, False
    if track.get("is_available") is False:
        return False, False
    if track.get("is_streamable") is not True:
        return False, False
    if track.get("is_stream_gated") or track.get("stream_conditions") is not None:
        return False, False
    if track.get("allowed_api_keys"):
        return False, False

    access = track.get("access")
    if isinstance(access, dict) and access.get("stream") is not True:
        return False, False

    stream_obj = track.get("stream")
    has_verified_stream_url = isinstance(stream_obj, dict) and bool(
        str(stream_obj.get("url") or "").strip().startswith(("https://", "http://"))
    )
    if not has_verified_stream_url:
        return False, False

    try:
        duration_sec = int(track.get("duration") or 0)
    except (TypeError, ValueError):
        duration_sec = 0

    if duration_sec <= 0:
        return False, False

    # Do not label short clips (<= 30s) or preview-only items as full-length
    is_full_length = duration_sec > 30 and not (
        track.get("preview_cid") and not stream_obj.get("url")
    )
    return True, is_full_length


class AudiusMusicProvider(BaseMusicProvider):
    """Free, zero-budget Open Audio Protocol provider (direct MP3 HTML5 audio streaming)."""

    provider_id = "audius"
    display_name = "Audius Open Audio"

    def is_configured(self) -> bool:
        return True

    async def search_tracks(
        self,
        query: str,
        language: str = "all",
        latest: bool = False,
        page_token: Optional[str] = None,
        limit: int = 12,
    ) -> dict[str, Any]:
        cfg = get_audius_config()
        api_base = cfg["api_base"]
        app_name = cfg["app_name"]
        api_key = cfg["api_key"]

        clean_query = query.strip()
        if not clean_query:
            return {
                "provider": self.provider_id,
                "configured": True,
                "items": [],
                "nextPageToken": None,
                "prevPageToken": None,
                "totalResults": 0,
                "error": None,
                "errorCode": None,
                "catalogNote": "Independent & open-audio creators on Audius. Mainstream commercial film labels are not included.",
            }

        try:
            offset = max(0, int(page_token)) if page_token else 0
        except (TypeError, ValueError):
            offset = 0

        lang_key = (language or "all").lower()
        lang_info = SUPPORTED_LANGUAGES.get(lang_key)
        effective_query = clean_query
        if lang_info and lang_info["query_hint"] and lang_info["query_hint"] not in clean_query.lower():
            effective_query = f"{clean_query} {lang_info['query_hint']}"

        cache_key = ("audius_search", effective_query.lower(), lang_key, latest, offset, limit)
        now = time.time()
        cached = _audius_cache.get(cache_key)
        if cached and (now - cached[0]) < get_cache_ttl():
            return cached[1]

        # Request a slightly larger window so filtering out gated/non-streamable items
        # still yields clean playable results.
        fetch_limit = min(max(limit * 2, 16), 30)
        params: dict[str, Any] = {
            "query": effective_query,
            "app_name": app_name,
            "limit": fetch_limit,
            "offset": offset,
        }
        if latest:
            params["sort_method"] = "recent"

        headers: dict[str, str] = {"Accept": "application/json"}
        if api_key:
            headers["x-api-key"] = api_key

        try:
            async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
                resp = await client.get(
                    f"{api_base}/tracks/search",
                    params=params,
                    headers=headers,
                )
                if resp.status_code == 429:
                    return {
                        "provider": self.provider_id,
                        "configured": True,
                        "items": [],
                        "nextPageToken": None,
                        "prevPageToken": None,
                        "totalResults": 0,
                        "error": "Audius free API rate limit reached briefly. Please retry in a moment.",
                        "errorCode": "RATE_LIMITED",
                    }
                if resp.status_code != 200:
                    return {
                        "provider": self.provider_id,
                        "configured": True,
                        "items": [],
                        "nextPageToken": None,
                        "prevPageToken": None,
                        "totalResults": 0,
                        "error": f"Audius API returned HTTP {resp.status_code}.",
                        "errorCode": f"HTTP_{resp.status_code}",
                    }

                payload = resp.json() or {}
                raw_tracks = payload.get("data") or []
                normalized: list[dict[str, Any]] = []

                for track in raw_tracks:
                    can_include, is_full_length = _verify_audius_stream_availability(track)
                    if not can_include:
                        continue

                    tid = str(track["id"]).strip()
                    user = track.get("user") or {}
                    artist_name = str(user.get("name") or user.get("handle") or "Audius Artist").strip()
                    title = html.unescape(str(track.get("title") or "Untitled Track")).strip()
                    duration_sec = int(track.get("duration") or 0)
                    genre = str(track.get("genre") or "Independent").strip() or "Independent"
                    mood = str(track.get("mood") or "trending").strip().lower() or "trending"
                    stream_url = f"{api_base}/tracks/{quote(tid, safe='')}/stream?app_name={quote(app_name, safe='')}"

                    normalized.append(
                        {
                            "id": f"aud-{tid}",
                            "audiusTrackId": tid,
                            "title": title,
                            "artistName": html.unescape(artist_name),
                            "albumTitle": "Audius Open Audio",
                            "genre": genre,
                            "mood": mood,
                            "language": lang_key if lang_key in SUPPORTED_LANGUAGES else "english",
                            "duration": duration_sec,
                            "cover": _extract_artwork(track),
                            "audioUrl": stream_url,
                            "sourceType": "audius",
                            "playbackMode": "full_audio" if is_full_length else "audio_clip",
                            "isFullLength": is_full_length,
                            "streamVerified": True,
                            "permalink": track.get("permalink"),
                        }
                    )
                    if len(normalized) >= limit:
                        break

                has_more = len(raw_tracks) >= fetch_limit and len(normalized) > 0
                next_token = str(offset + fetch_limit) if has_more else None
                prev_token = str(max(0, offset - fetch_limit)) if offset > 0 else None

                result = {
                    "provider": self.provider_id,
                    "configured": True,
                    "items": normalized,
                    "nextPageToken": next_token,
                    "prevPageToken": prev_token,
                    "totalResults": len(normalized),
                    "error": None,
                    "errorCode": None,
                    "catalogNote": "Independent & open-audio tracks via Audius (mainstream commercial film labels require separate licensing).",
                }
                _audius_cache[cache_key] = (now, result)
                return result

        except httpx.TimeoutException:
            return {
                "provider": self.provider_id,
                "configured": True,
                "items": [],
                "nextPageToken": None,
                "prevPageToken": None,
                "totalResults": 0,
                "error": "Audius API request timed out.",
                "errorCode": "TIMEOUT",
            }
        except Exception as exc:
            return {
                "provider": self.provider_id,
                "configured": True,
                "items": [],
                "nextPageToken": None,
                "prevPageToken": None,
                "totalResults": 0,
                "error": f"Audius API error: {str(exc)}",
                "errorCode": "NETWORK_ERROR",
            }


audius_provider = AudiusMusicProvider()
