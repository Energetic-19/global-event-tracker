import xml.etree.ElementTree as ET
from typing import Any, Dict, List, Optional


def events_to_geojson(eonet_response: Dict[str, Any]) -> Dict[str, Any]:
    """
    Transforms raw NASA EONET events into a GeoJSON FeatureCollection
    with both current marker features and historical track LineStrings.
    """
    features: List[Dict[str, Any]] = []

    for event in eonet_response.get("events", []):
        geometries = event.get("geometry", [])
        if not geometries:
            continue

        categories = event.get("categories", [])
        primary_category = categories[0]["id"] if categories else "unknown"
        category_title = categories[0]["title"] if categories else "Unknown"

        latest_geom = geometries[-1]
        base_props = {
            "id": event.get("id"),
            "title": event.get("title"),
            "description": event.get("description"),
            "link": event.get("link"),
            "closed": event.get("closed"),
            "categoryId": primary_category,
            "categoryTitle": category_title,
            "sources": event.get("sources", []),
            "latestDate": latest_geom.get("date"),
            "magnitudeValue": latest_geom.get("magnitudeValue"),
            "magnitudeUnit": latest_geom.get("magnitudeUnit"),
            "geometryCount": len(geometries),
        }

        # 1. Latest Position Marker / Polygon Feature
        features.append(
            {
                "type": "Feature",
                "id": event.get("id"),
                "geometry": {
                    "type": latest_geom["type"],
                    "coordinates": latest_geom["coordinates"],
                },
                "properties": {
                    **base_props,
                    "featureRole": "marker",
                },
            }
        )

        # 2. Historical Movement Path (if event has multiple Point observations)
        point_coords = [
            g["coordinates"] for g in geometries if g.get("type") == "Point"
        ]
        if len(point_coords) > 1:
            features.append(
                {
                    "type": "Feature",
                    "id": f"{event.get('id')}_track",
                    "geometry": {
                        "type": "LineString",
                        "coordinates": point_coords,
                    },
                    "properties": {
                        **base_props,
                        "featureRole": "track",
                        "timeline": [
                            {
                                "date": g.get("date"),
                                "coordinates": g.get("coordinates"),
                                "magnitudeValue": g.get("magnitudeValue"),
                                "magnitudeUnit": g.get("magnitudeUnit"),
                            }
                            for g in geometries
                            if g.get("type") == "Point"
                        ],
                    },
                }
            )

    return {
        "type": "FeatureCollection",
        "metadata": {
            "title": eonet_response.get("title"),
            "count": len(eonet_response.get("events", [])),
        },
        "features": features,
    }


def parse_gibs_capabilities(xml_text: str) -> Dict[str, str]:
    """
    Parses NASA GIBS EPSG:3857 WMTSCapabilities XML to map each layer identifier
    to its exact supported TileMatrixSet (e.g. GoogleMapsCompatible_Level6/7/8/9).
    """
    layer_matrices: Dict[str, str] = {}
    root = ET.fromstring(xml_text)

    for elem in root.iter():
        if elem.tag.endswith("Layer"):
            identifier = None
            matrix_set = None
            for child in elem:
                if child.tag.endswith("Identifier") and child.text:
                    identifier = child.text.strip()
                elif child.tag.endswith("TileMatrixSetLink"):
                    for sub in child:
                        if sub.tag.endswith("TileMatrixSet") and sub.text:
                            matrix_set = sub.text.strip()
            if identifier and matrix_set:
                layer_matrices[identifier] = matrix_set

    return layer_matrices


def _classify_layer(layer_name: str) -> tuple[int, str]:
    """Assigns sort priority and a readable badge label based on layer type."""
    if "TrueColor" in layer_name:
        return 0, "True Color"
    if any(k in layer_name for k in ("Bands", "Thermal", "Snow", "Ice", "Water")):
        return 1, "Surface / Thermal"
    return 2, "Atmospheric"


def format_gibs_layers(
    layers_response: Dict[str, Any],
    date_str: Optional[str] = None,
    capabilities_map: Optional[Dict[str, str]] = None,
) -> List[Dict[str, Any]]:
    formatted_layers: List[Dict[str, Any]] = []
    target_date = date_str or "default"
    gibs_host = ".".join(["https://gibs", "earthdata", "nasa", "gov"])

    for cat in layers_response.get("categories", []):
        for layer in cat.get("layers", []):
            if layer.get("serviceTypeId") != "WMTS_1_0_0":
                continue

            name = layer.get("name")
            if not name:
                continue

            # Skip layers unsupported in EPSG:3857 and use the exact TileMatrixSet GIBS requires
            if capabilities_map is not None:
                if name not in capabilities_map:
                    continue
                matrix_set = capabilities_map[name]
            else:
                matrix_set = "GoogleMapsCompatible_Level9"

            params_list = layer.get("parameters") or []
            params = (
                params_list[0]
                if isinstance(params_list, list) and len(params_list) > 0
                else {}
            )

            img_format = params.get("FORMAT", "image/jpeg")
            ext = "png" if "png" in img_format else "jpg"

            try:
                max_zoom = int(matrix_set.split("Level")[-1])
            except ValueError:
                max_zoom = 9

            tile_url = (
                f"{gibs_host}/wmts/epsg3857/best/{name}/default/{target_date}/{matrix_set}/"
                + "/".join(["{z}", "{y}", f"{{x}}.{ext}"])
            )

            priority, badge = _classify_layer(name)
            clean_title = name.replace("_", " ")

            formatted_layers.append(
                {
                    "name": name,
                    "title": f"[{badge}] {clean_title}",
                    "format": img_format,
                    "tileUrlTemplate": tile_url,
                    "maxZoom": max_zoom,
                    "priority": priority,
                }
            )

    formatted_layers.sort(key=lambda item: (item["priority"], item["title"]))
    return formatted_layers
