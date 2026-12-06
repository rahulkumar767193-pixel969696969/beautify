from typing import Any, Optional
import httpx

from app.config import get_licensed_provider_config
from app.providers.base import BaseMusicProvider


class LicensedMusicProviderAdapter(BaseMusicProvider):
    """
    Provider 2: Adapter architecture for authorized full-length licensed audio providers.
    Connects to LICENSED_PROVIDER_BASE_URL + LICENSED_PROVIDER_API_KEY when configured,
    and cleanly separates authorized full-length streams from short previews.
    """

    provider_id = "licensed"
    display_name = "Licensed Audio Adapter"

    def is_configured(self) -> bool:
        base_url, api_key = get_licensed_provider_config()
        return bool(base_url and api_key)

    async def search_tracks(
        self,
        query: str,
        language: str = "all",
        latest: bool = False,
        page_token: Optional[str] = None,
        limit: int = 12,
    ) -> dict[str, Any]:
        base_url, api_key = get_licensed_provider_config()
        if not base_url or not api_key:
            return {
                "provider": self.provider_id,
                "configured": False,
                "items": [],
                "nextPageToken": None,
                "prevPageToken": None,
                "error": None,
                "notice": "External licensed catalog adapter ready (set LICENSED_PROVIDER_BASE_URL & LICENSED_PROVIDER_API_KEY).",
            }

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(
                    f"{base_url.rstrip('/')}/tracks/search",
                    params={
                        "q": query,
                        "language": language,
                        "latest": str(latest).lower(),
                        "limit": limit,
                        "cursor": page_token or "",
                    },
                    headers={"Authorization": f"Bearer {api_key}"},
                )
                if resp.status_code != 200:
                    return {
                        "provider": self.provider_id,
                        "configured": True,
                        "items": [],
                        "nextPageToken": None,
                        "prevPageToken": None,
                        "error": f"Licensed provider returned HTTP {resp.status_code}",
                    }
                payload = resp.json()
                normalized = []
                for item in payload.get("items", []):
                    if not item.get("audioUrl"):
                        continue
                    normalized.append(
                        {
                            "id": f"lic-{item.get('id')}",
                            "title": item.get("title"),
                            "artistName": item.get("artistName"),
                            "albumTitle": item.get("albumTitle", "Single"),
                            "cover": item.get("cover"),
                            "audioUrl": item.get("audioUrl"),
                            "duration": item.get("duration", 0),
                            "language": item.get("language", language),
                            "sourceType": "licensed",
                            "playbackMode": "full_audio",
                            "isFullLength": True,
                        }
                    )
                return {
                    "provider": self.provider_id,
                    "configured": True,
                    "items": normalized,
                    "nextPageToken": payload.get("nextCursor"),
                    "prevPageToken": payload.get("prevCursor"),
                    "error": None,
                }
        except Exception as exc:
            return {
                "provider": self.provider_id,
                "configured": True,
                "items": [],
                "nextPageToken": None,
                "prevPageToken": None,
                "error": f"Licensed provider request failed: {str(exc)}",
            }


licensed_provider = LicensedMusicProviderAdapter()
