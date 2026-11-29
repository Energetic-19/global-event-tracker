import React, { useEffect, useState, useMemo } from 'react';
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
  Polygon,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  Map as MapIcon,
  Eye,
  ScanSearch,
  RotateCcw,
  Navigation,
} from 'lucide-react';
import type {
  EventFeature,
  EventFeatureCollection,
  TimelinePoint,
} from '../types/eonet';
import { getCategoryColor } from '../utils/categoryTheme';

export type BasemapMode = 'dark' | 'aerial';

export interface CameraTarget {
  lat: number;
  lng: number;
  zoom: number;
  timestamp: number;
}

interface EventMapProps {
  geojson: EventFeatureCollection | null;
  selectedEvent: EventFeature | null;
  onSelectEvent: (feature: EventFeature) => void;
  activeGibsUrl: string | null;
  activeGibsMaxZoom?: number;
  layerOpacity: number;
  basemapMode: BasemapMode;
  onChangeBasemapMode: (mode: BasemapMode) => void;
  cameraTarget: CameraTarget | null;
  activeBbox: string | null;
  onSearchBbox: (bbox: string | null) => void;
  playbackPoint: TimelinePoint | null;
  selectedCategory: string;
  onSelectCategory: (catId: string) => void;
  onLocateMe: () => void;
  userLocation: [number, number] | null;
}

const MapController: React.FC<{
  cameraTarget: CameraTarget | null;
  onBoundsChanged: (bboxStr: string) => void;
}> = ({ cameraTarget, onBoundsChanged }) => {
  const map = useMap();

  useEffect(() => {
    if (!cameraTarget) return;
    map.flyTo([cameraTarget.lat, cameraTarget.lng], cameraTarget.zoom, {
      duration: 1.5,
    });
  }, [cameraTarget, map]);

  useMapEvents({
    moveend: () => {
      const b = map.getBounds();
      const minLon = Math.max(-180, b.getWest()).toFixed(4);
      const maxLat = Math.min(90, b.getNorth()).toFixed(4);
      const maxLon = Math.min(180, b.getEast()).toFixed(4);
      const minLat = Math.max(-90, b.getSouth()).toFixed(4);
      onBoundsChanged(`${minLon},${maxLat},${maxLon},${minLat}`);
    },
  });

  return null;
};

export const EventMap: React.FC<EventMapProps> = ({
  geojson,
  selectedEvent,
  onSelectEvent,
  activeGibsUrl,
  activeGibsMaxZoom = 9,
  layerOpacity,
  basemapMode,
  onChangeBasemapMode,
  cameraTarget,
  activeBbox,
  onSearchBbox,
  playbackPoint,
  selectedCategory,
  onSelectCategory,
  onLocateMe,
  userLocation,
}) => {
  const [pendingBbox, setPendingBbox] = useState<string | null>(null);
  const [mapMoved, setMapMoved] = useState<boolean>(false);

  const features = geojson?.features || [];

  const markers = features.filter(
    (f) => f.properties.featureRole === 'marker' && f.geometry.type === 'Point'
  );
  const polygons = features.filter((f) => f.geometry.type === 'Polygon');
  const tracks = features.filter(
    (f) =>
      f.properties.featureRole === 'track' && f.geometry.type === 'LineString'
  );

  // Compute live category counts for the bottom-left HUD legend
  const categoryStats = useMemo(() => {
    const counts = new Map<string, { title: string; count: number }>();
    for (const m of markers) {
      const id = m.properties.categoryId;
      const existing = counts.get(id);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(id, { title: m.properties.categoryTitle, count: 1 });
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b.count - a.count);
  }, [markers]);

  const osmUrl =
    ['https://tile', 'openstreetmap', 'org'].join('.') +
    '/' +
    ['{z}', '{x}', '{y}.png'].join('/');

  const esriBase = ['https://server', 'arcgisonline', 'com'].join('.');
  const esriAerialUrl =
    `${esriBase}/ArcGIS/rest/services/World_Imagery/MapServer/tile/` +
    ['{z}', '{y}', '{x}'].join('/');
  const esriLabelsUrl =
    `${esriBase}/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/` +
    ['{z}', '{y}', '{x}'].join('/');

  return (
    <div className="flex-1 h-full relative z-10">
      {/* Top-Left Floating Map Controls */}
      <div className="absolute top-4 left-14 z- flex flex-wrap items-center gap-2">
        <div className="flex items-center bg-slate-950/90 border border-slate-700/80 rounded-lg p-1 shadow-xl backdrop-blur-md">
          <button
            onClick={() => onChangeBasemapMode('dark')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition ${
              basemapMode === 'dark'
                ? 'bg-sky-600 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            Dark Map
          </button>
          <button
            onClick={() => onChangeBasemapMode('aerial')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition ${
              basemapMode === 'aerial'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Ground Aerial
          </button>
        </div>

        <button
          onClick={onLocateMe}
          title="Jump to my location and check nearby events"
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-950/90 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-medium rounded-lg shadow-xl backdrop-blur-md transition"
        >
          <Navigation className="w-3.5 h-3.5 text-sky-400" />
          Near Me
        </button>

        {mapMoved && pendingBbox && (
          <button
            onClick={() => {
              onSearchBbox(pendingBbox);
              setMapMoved(false);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg shadow-xl transition"
          >
            <ScanSearch className="w-3.5 h-3.5" />
            Search This Area
          </button>
        )}

        {activeBbox && (
          <button
            onClick={() => {
              onSearchBbox(null);
              setMapMoved(false);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/95 hover:bg-slate-800 border border-amber-500/50 text-amber-300 text-xs font-medium rounded-lg shadow-xl transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Global View
          </button>
        )}
      </div>

      {/* Bottom-Left Live Category Telemetry HUD */}
      {categoryStats.length > 0 && (
        <div className="absolute bottom-5 left-4 z- bg-slate-950/90 border border-slate-800 rounded-xl p-2.5 shadow-2xl backdrop-blur-md max-w-xs">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5 px-1">
            Active Telemetry ({markers.length} Events)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categoryStats.map(([catId, info]) => {
              const color = getCategoryColor(catId);
              const isActive = selectedCategory === catId;
              return (
                <button
                  key={catId}
                  onClick={() => onSelectCategory(isActive ? '' : catId)}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border transition ${
                    isActive
                      ? 'border-white bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  {info.title}: <strong>{info.count}</strong>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <MapContainer
        center={[-26.1, 28.2]}
        zoom={2}
        minZoom={2}
        maxZoom={19}
        className="w-full h-full bg-slate-950"
        worldCopyJump={true}
      >
        <MapController
          cameraTarget={cameraTarget}
          onBoundsChanged={(bboxStr) => {
            setPendingBbox(bboxStr);
            setMapMoved(true);
          }}
        />

        {basemapMode === 'dark' ? (
          <TileLayer
            key="dark-osm"
            url={osmUrl}
            attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
            className="dark-basemap-tiles"
          />
        ) : (
          <>
            <TileLayer
              key="esri-aerial"
              url={esriAerialUrl}
              attribution="Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics"
              maxNativeZoom={18}
              maxZoom={19}
            />
            <TileLayer
              key="esri-labels"
              url={esriLabelsUrl}
              maxNativeZoom={18}
              maxZoom={19}
              zIndex={5}
            />
          </>
        )}

        {activeGibsUrl && (
          <TileLayer
            key={activeGibsUrl}
            url={activeGibsUrl}
            opacity={layerOpacity}
            maxNativeZoom={activeGibsMaxZoom}
            maxZoom={19}
            zIndex={10}
          />
        )}
        {/* User Geolocation Marker ("Near Me") */}
        {userLocation && (
          <CircleMarker
            center={userLocation}
            radius={8}
            pathOptions={{
              color: '#ffffff',
              weight: 2.5,
              fillColor: '#10b981',
              fillOpacity: 1,
            }}
          >
            <Tooltip permanent direction="top" offset={[0, -8]}>
              <span className="text-[11px] font-bold text-slate-900">
                Your Location
              </span>
            </Tooltip>
          </CircleMarker>
        )}

        {/* Animated Playback Marker along Event Track */}
        {playbackPoint && Array.isArray(playbackPoint.coordinates) && (
          <CircleMarker
            center={[
              Number(playbackPoint.coordinates.at(1)),
              Number(playbackPoint.coordinates.at(0)),
            ]}
            radius={10}
            pathOptions={{
              color: '#facc15',
              weight: 3,
              fillColor: '#ef4444',
              fillOpacity: 0.95,
            }}
          />
        )}

        {/* Historical Movement Tracks */}
        {tracks.map((track) => {
          const positions: [number, number][] = track.geometry.coordinates.map(
            ([lng, lat]: [number, number]) => [lat, lng]
          );
          return (
            <Polyline
              key={track.id}
              positions={positions}
              pathOptions={{
                color: '#38bdf8',
                weight: 2.5,
                dashArray: '5, 5',
                opacity: 0.85,
              }}
            />
          );
        })}

        {/* Polygon Event Areas */}
        {polygons.map((poly) => {
          const outerRing = Array.isArray(poly.geometry.coordinates?.at(0))
            ? poly.geometry.coordinates.at(0)
            : [];
          const ring: [number, number][] = outerRing.map(
            ([lng, lat]: [number, number]) => [lat, lng]
          );
          return (
            <Polygon
              key={poly.id}
              positions={ring}
              pathOptions={{
                color: '#fb923c',
                fillColor: '#f97316',
                fillOpacity: 0.35,
              }}
              eventHandlers={{
                click: () => onSelectEvent(poly),
              }}
            />
          );
        })}

        {/* Event Point Markers */}
        {markers.map((marker) => {
          const [lng, lat] = marker.geometry.coordinates;
          const isSelected =
            selectedEvent?.properties.id === marker.properties.id;
          const color = getCategoryColor(marker.properties.categoryId);

          return (
            <CircleMarker
              key={marker.id}
              center={[lat, lng]}
              radius={isSelected ? 11 : 6.5}
              pathOptions={{
                color: '#ffffff',
                weight: isSelected ? 2.5 : 1.5,
                fillColor: color,
                fillOpacity: 0.95,
              }}
              eventHandlers={{
                click: () => onSelectEvent(marker),
              }}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                <div className="text-xs font-semibold text-slate-900">
                  {marker.properties.title}
                </div>
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
};

       
                