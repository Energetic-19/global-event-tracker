import time
from typing import Any, Dict, Optional
import httpx
from app.core.config import settings

class EonetClient:
    def __init__(self):
        # Uses "https://eonet.gsfc.nasa.gov/api/v3/" directly from config.py
        self.base_url = settings.EONET_BASE_URL
        self._cache: Dict[str, tuple[float, Any]] = {}

    def _get_cached(self, key: str, ttl: int) -> Optional[Any]:
        if key in self._cache:
            timestamp, data = self._cache[key]
            if time.time() - timestamp < ttl:
                return data
            return None

    def _set_cache(self, key: str, data: Any):
        self._cache[key] = (time.time(), data)

    async def fetch(
            self, endpoint: str, params: Optional[Dict[str, Any]] = None, ttl: int = 300
    ) -> Any:
        param_str = str(sorted(params.items())) if params else ""
        cache_key = f"{endpoint}:{param_str}"

        cached = self._get_cached(cache_key, ttl)
        if cached is not None:
            return cached

        async with httpx.AsyncClient(
            base_url=self.base_url, timeout=15.0, follow_redirects=True
        ) as client:
            # Relative endpoint (e.g., "categories") resolved against "https://eonet.gsfc.nasa.gov/api/v3/" 
            response = await client.get(endpoint, params=params)
            response.raise_for_status()
            data = response.json()
            self._set_cache(cache_key, data) 
            return data
eonet_client = EonetClient()         