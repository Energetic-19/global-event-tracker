from typing import Optional
import httpx
from fastapi import APIRouter, HTTPException, Query
from app.services.eonet_client import eonet_client
from app.services.geo_processor import (
    events_to_geojson,
    format_gibs_layers,
    parse_gibs_capabilities,
)

router = APIRouter()


async def get_gibs_capabilities_map() -> dict[str, str]:
    cached = eonet_client._get_cached("gibs_epsg3857_caps", ttl=86400)
    if cached is not None:
        return cached

    gibs_host = ".".join(["https://gibs", "earthdata", "nasa", "gov"])
    caps_url = f"{gibs_host}/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml"

    async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
        resp = await client.get(caps_url)
        resp.raise_for_status()
        parsed = parse_gibs_capabilities(resp.text)
        eonet_client._set_cache("gibs_epsg3857_caps", parsed)
        return parsed


@router.get("/categories")
async def get_categories():
    try:
        return await eonet_client.fetch("categories", ttl=86400)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"NASA EONET error: {str(e)}")


@router.get("/sources")
async def get_sources():
    try:
        return await eonet_client.fetch("sources", ttl=86400)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"NASA EONET error: {str(e)}")


@router.get("/layers/{category_id}")
async def get_layers(
    category_id: str,
    date: Optional[str] = Query(
        None, description="ISO date YYYY-MM-DD to inject into satellite tile URLs"
    ),
):
    try:
        raw_layers = await eonet_client.fetch(f"layers/{category_id}", ttl=86400)
        caps_map = await get_gibs_capabilities_map()
        return {
            "category": category_id,
            "layers": format_gibs_layers(
                raw_layers, date_str=date, capabilities_map=caps_map
            ),
        }
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"NASA EONET error: {str(e)}")


@router.get("/events")
async def get_events(
    status: Optional[str] = Query("open", pattern="^(open|closed|all)$"),
    category: Optional[str] = None,
    source: Optional[str] = None,
    days: Optional[int] = Query(None, ge=1, le=365),
    limit: Optional[int] = Query(2000, ge=1, le=2000),
    bbox: Optional[str] = Query(None, description="minLon,maxLat,maxLon,minLat"),
):
    params = {
        k: v
        for k, v in {
            "status": status,
            "category": category,
            "source": source,
            "days": days,
            "limit": limit,
            "bbox": bbox,
        }.items()
        if v is not None
    }

    try:
        return await eonet_client.fetch("events", params=params, ttl=300)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"NASA EONET error: {str(e)}")


@router.get("/events/geojson")
async def get_events_geojson(
    status: Optional[str] = Query("open", pattern="^(open|closed|all)$"),
    category: Optional[str] = None,
    source: Optional[str] = None,
    days: Optional[int] = Query(None, ge=1, le=365),
    limit: Optional[int] = Query(2000, ge=1, le=2000),
    bbox: Optional[str] = Query(None, description="minLon,maxLat,maxLon,minLat"),
):
    params = {
        k: v
        for k, v in {
            "status": status,
            "category": category,
            "source": source,
            "days": days,
            "limit": limit,
            "bbox": bbox,
        }.items()
        if v is not None
    }

    try:
        raw_events = await eonet_client.fetch("events", params=params, ttl=300)
        return events_to_geojson(raw_events)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"NASA EONET error: {str(e)}")
