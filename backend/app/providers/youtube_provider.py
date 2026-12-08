import html
import re
import time
from typing import Any, Optional
import httpx

from app.config import get_cache_ttl, get_youtube_api_key
from app.providers.base import BaseMusicProvider

YOUTUBE_SEARCH_URL = "https://www.googleapis.com/youtube/v3/search"
YOUTUBE_VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos"

SUPPORTED_LANGUAGES = {
    "hindi": {"label": "Bollywood / Hindi", "hint": "bollywood hindi song", "relevance": "hi"},
    "telugu": {"label": "Telugu / Tollywood", "hint": "telugu tollywood song", "relevance": "te"},
    "english": {"label": "English International", "hint": "english pop music", "relevance": "en"},
    "punjabi": {"label": "Punjabi", "hint": "punjabi song", "relevance": "pa"},
    "bhojpuri": {"label": "Bhojpuri", "hint": "bhojpuri song", "relevance": "hi"},
    "tamil": {"label": "Tamil", "hint": "tamil kollywood song", "relevance": "ta"},
    "malayalam": {"label": "Malayalam", "hint": "malayalam song", "relevance": "ml"},
    "kannada": {"label": "Kannada", "hint": "kannada sandalwood song", "relevance": "kn"},
}

_yt_cache: dict[str, tuple[float, dict[str, Any]]] = {}


def _parse_iso8601_duration(duration_str: str) -> int:
    if not duration_str:
        return 0
    match = re.match(r"^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$", duration_str)
    if not match:
        return 0
    hours = int(match.group(1) or 0)
    minutes = int(match.group(2) or 0)
    seconds = int(match.group(3) or 0)
    return hours * 3600 + minutes * 60 + seconds


class YouTubeMusicProvider(BaseMusicProvider):
    """Provider 1: YouTube Data API v3 + Official IFrame Embed playback."""

    provider_id = "youtube"
    display_name = "YouTube Data API v3"

    def is_configured(self) -> bool:
        return bool(get_youtube_api_key())

    async def search_tracks(
        self,
        query: str,
        language: str = "all",
        latest: bool = False,
        page_token: Optional[str] = None,
        limit: int = 12,
    ) -> dict[str, Any]:
        api_key = get_youtube_api_key()
        if not api_key:
            return {
                "provider": self.provider_id,
                "configured": False,
                "items": [],
                "nextPageToken": None,
                "prevPageToken": None,
                "totalResults": 0,
                "error": "YOUTUBE_API_KEY is not configured on the backend server.",
                "errorCode": "MISSING_API_KEY",
            }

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
            }

        lang_key = (language or "all").lower()
        lang_info = SUPPORTED_LANGUAGES.get(lang_key)
        effective_query = (
            f"{clean_query} {lang_info['hint']}"
            if lang_info and lang_key not in clean_query.lower()
            else clean_query
        )
        max_results = max(1, min(limit, 25))
        cache_key = f"{effective_query}|{lang_key}|{latest}|{page_token or ''}|{max_results}"

        now = time.time()
        cached = _yt_cache.get(cache_key)
        if cached and (now - cached[0]) < get_cache_ttl():
            return cached[1]

        params: dict[str, Any] = {
            "part": "snippet",
            "q": effective_query,
            "type": "video",
            "videoCategoryId": "10",
            "videoEmbeddable": "true",
            "maxResults": max_results,
            "key": api_key,
        }
        if latest:
            params["order"] = "date"
        if lang_info:
            params["relevanceLanguage"] = lang_info["relevance"]
        if page_token:
            params["pageToken"] = page_token

        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.get(YOUTUBE_SEARCH_URL, params=params)
                if resp.status_code != 200:
                    err_data = {}
                    try:
                        err_data = resp.json().get("error", {})
                    except Exception:
                        pass
                    reasons = [e.get("reason", "") for e in err_data.get("errors", [])]
                    message = err_data.get("message", f"YouTube API error ({resp.status_code})")

                    if resp.status_code == 403 and any(
                        r in ("quotaExceeded", "dailyLimitExceeded", "dailyLimitExceededUnreg")
                        for r in reasons
                    ):
                        return {
                            "provider": self.provider_id,
                            "configured": True,
                            "items": [],
                            "nextPageToken": None,
                            "prevPageToken": None,
                            "totalResults": 0,
                            "error": "YouTube Data API daily quota exceeded.",
                            "errorCode": "QUOTA_EXCEEDED",
                        }
                    if resp.status_code == 403 and any(
                        "accessNotConfigured" in r for r in reasons
                    ):
                        return {
                            "provider": self.provider_id,
                            "configured": True,
                            "items": [],
                            "nextPageToken": None,
                            "prevPageToken": None,
                            "totalResults": 0,
                            "error": "YouTube Data API v3 is not enabled for this Google Cloud API key.",
                            "errorCode": "API_NOT_ENABLED",
                        }
                    if resp.status_code == 403 and any(
                        r in ("ipRefererBlocked", "refererBlocked") or "Blocked" in r
                        for r in reasons
                    ):
                        return {
                            "provider": self.provider_id,
                            "configured": True,
                            "items": [],
                            "nextPageToken": None,
                            "prevPageToken": None,
                            "totalResults": 0,
                            "error": "YOUTUBE_API_KEY is blocked by Google Cloud referrer or IP restrictions.",
                            "errorCode": "API_KEY_RESTRICTED",
                        }
                    if resp.status_code in (400, 403) and any("keyInvalid" in r for r in reasons):
                        return {
                            "provider": self.provider_id,
                            "configured": False,
                            "items": [],
                            "nextPageToken": None,
                            "prevPageToken": None,
                            "totalResults": 0,
                            "error": "Configured YOUTUBE_API_KEY was rejected as invalid by YouTube Data API v3.",
                            "errorCode": "INVALID_API_KEY",
                        }
                    return {
                        "provider": self.provider_id,
                        "configured": True,
                        "items": [],
                        "nextPageToken": None,
                        "prevPageToken": None,
                        "totalResults": 0,
                        "error": html.unescape(message),
                        "errorCode": f"HTTP_{resp.status_code}",
                    }

                search_data = resp.json()
                raw_items = search_data.get("items", [])
                video_ids = [
                    item.get("id", {}).get("videoId")
                    for item in raw_items
                    if item.get("id", {}).get("videoId")
                ]

                durations: dict[str, int] = {}
                embeddable_map: dict[str, bool] = {}

                if video_ids:
                    vid_resp = await client.get(
                        YOUTUBE_VIDEOS_URL,
                        params={
                            "part": "contentDetails,status",
                            "id": ",".join(video_ids),
                            "key": api_key,
                        },
                    )
                    if vid_resp.status_code == 200:
                        for v in vid_resp.json().get("items", []):
                            vid = v.get("id")
                            durations[vid] = _parse_iso8601_duration(
                                v.get("contentDetails", {}).get("duration", "")
                            )
                            embeddable_map[vid] = v.get("status", {}).get("embeddable", True)

                normalized = []
                for item in raw_items:
                    vid = item.get("id", {}).get("videoId")
                    if not vid or embeddable_map.get(vid) is False:
                        continue
                    snippet = item.get("snippet", {})
                    thumbs = snippet.get("thumbnails", {})
                    cover = (
                        thumbs.get("high", {}).get("url")
                        or thumbs.get("medium", {}).get("url")
                        or thumbs.get("default", {}).get("url")
                    )
                    normalized.append(
                        {
                            "id": f"yt-{vid}",
                            "youtubeVideoId": vid,
                            "title": html.unescape(snippet.get("title", "Untitled Video")),
                            "artistName": html.unescape(
                                snippet.get("channelTitle", "YouTube Music")
                            ),
                            "channelId": snippet.get("channelId"),
                            "albumTitle": "YouTube Music Video",
                            "cover": cover,
                            "publishedAt": snippet.get("publishedAt"),
                            "duration": durations.get(vid, 0),
                            "language": lang_key if lang_key != "all" else "english",
                            "sourceType": "youtube",
                            "playbackMode": "full_embed",
                            "isFullLength": True,
                            "youtubeUrl": f"https://www.youtube.com/watch?v={vid}",
                        }
                    )

                result = {
                    "provider": self.provider_id,
                    "configured": True,
                    "items": normalized,
                    "nextPageToken": search_data.get("nextPageToken"),
                    "prevPageToken": search_data.get("prevPageToken"),
                    "totalResults": search_data.get("pageInfo", {}).get(
                        "totalResults", len(normalized)
                    ),
                    "error": None,
                    "errorCode": None,
                }
                _yt_cache[cache_key] = (now, result)
                return result

        except httpx.TimeoutException:
            return {
                "provider": self.provider_id,
                "configured": True,
                "items": [],
                "nextPageToken": None,
                "prevPageToken": None,
                "totalResults": 0,
                "error": "YouTube Data API request timed out.",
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
                "error": f"YouTube Data API error: {str(exc)}",
                "errorCode": "NETWORK_ERROR",
            }


youtube_provider = YouTubeMusicProvider()
