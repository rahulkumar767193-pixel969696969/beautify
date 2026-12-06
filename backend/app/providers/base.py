from abc import ABC, abstractmethod
from typing import Any, Optional


class BaseMusicProvider(ABC):
    """Modular music provider contract for BEATIFY."""

    provider_id: str = "base"
    display_name: str = "Base Provider"

    @abstractmethod
    def is_configured(self) -> bool:
        """Return True if external credentials/configuration are available."""

    @abstractmethod
    async def search_tracks(
        self,
        query: str,
        language: str = "all",
        latest: bool = False,
        page_token: Optional[str] = None,
        limit: int = 12,
    ) -> dict[str, Any]:
        """Search tracks/videos and return normalized metadata + pagination."""
