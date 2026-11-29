import { useEffect, useState, useMemo } from 'react';
import {
  fetchCategories,
  fetchEventsGeoJson,
  fetchCategoryLayers,
} from './api/eonetApi';
import type {
  EonetCategory,
  EventFeature,
  EventFeatureCollection,
  GibsLayer,
  TimelinePoint,
} from './types/eonet';
import { Sidebar } from './components/Sidebar';
import {
  EventMap,
  type BasemapMode,
  type CameraTarget,
} from './components/EventMap';
import { EventDrawer } from './components/EventDrawer';

export function App() {
  const [categories, setCategories] = useState<EonetCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [status, setStatus] = useState<'open' | 'closed' | 'all'>('open');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeBbox, setActiveBbox] = useState<string | null>(null);

  const [geojson, setGeojson] = useState<EventFeatureCollection | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const [selectedEvent, setSelectedEvent] = useState<EventFeature | null>(null);
  const [imageryDate, setImageryDate] = useState<string>('');
  const [gibsLayers, setGibsLayers] = useState<GibsLayer[]>([]);
  const [activeLayerName, setActiveLayerName] = useState<string | null>(null);
  const [layerOpacity, setLayerOpacity] = useState<number>(0.75);
  const [playbackPoint, setPlaybackPoint] = useState<TimelinePoint | null>(null);

  const [basemapMode, setBasemapMode] = useState<BasemapMode>('dark');
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch((err) => console.error('Category fetch error:', err));
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchEventsGeoJson({
      status,
      category: selectedCategory || undefined,
      bbox: activeBbox || undefined,
      limit: 1000,
    })
      .then((data) => {
        setGeojson(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Events fetch error:', err);
        setLoading(false);
      });
  }, [status, selectedCategory, activeBbox]);

  const handleSelectEvent = (feature: EventFeature | null) => {
    setSelectedEvent(feature);
    setActiveLayerName(null);
    setPlaybackPoint(null);
    setImageryDate(feature?.properties.latestDate?.slice(0, 10) || '');

    if (feature && feature.geometry.type === 'Point') {
      const [lng, lat] = feature.geometry.coordinates;
      setCameraTarget({ lat, lng, zoom: 6, timestamp: Date.now() });
    }
  };

  const handleTriggerGroundView = () => {
    if (!selectedEvent || selectedEvent.geometry.type !== 'Point') return;
    const [lng, lat] = selectedEvent.geometry.coordinates;
    setActiveLayerName(null);
    setBasemapMode('aerial');
    setCameraTarget({ lat, lng, zoom: 15, timestamp: Date.now() });
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setUserLocation([latitude, longitude]);
        setCameraTarget({
          lat: latitude,
          lng: longitude,
          zoom: 6,
          timestamp: Date.now(),
        });
        const minLon = Math.max(-180, longitude - 10).toFixed(4);
        const maxLat = Math.min(90, latitude + 10).toFixed(4);
        const maxLon = Math.min(180, longitude + 10).toFixed(4);
        const minLat = Math.max(-90, latitude - 10).toFixed(4);
        setActiveBbox(`${minLon},${maxLat},${maxLon},${minLat}`);
      },
      () => alert('Unable to retrieve your location.')
    );
  };

  useEffect(() => {
    if (!selectedEvent) {
      setGibsLayers([]);
      return;
    }

    const catId = selectedEvent.properties.categoryId;
    fetchCategoryLayers(catId, imageryDate || undefined)
      .then(setGibsLayers)
      .catch((err) => console.error('Layer fetch error:', err));
  }, [selectedEvent, imageryDate]);

  const filteredGeojson = useMemo<EventFeatureCollection | null>(() => {
    if (!geojson) return null;
    if (!searchQuery.trim()) return geojson;

    const q = searchQuery.toLowerCase();
    const matchingIds = new Set(
      geojson.features
        .filter(
          (f) =>
            f.properties.title.toLowerCase().includes(q) ||
            f.properties.categoryTitle.toLowerCase().includes(q)
        )
        .map((f) => f.properties.id)
    );

    return {
      ...geojson,
      features: geojson.features.filter((f) => matchingIds.has(f.properties.id)),
    };
  }, [geojson, searchQuery]);

  const selectedTrackFeature = useMemo(() => {
    if (!selectedEvent || !geojson) return undefined;
    return geojson.features.find(
      (f) =>
        f.properties.id === selectedEvent.properties.id &&
        f.properties.featureRole === 'track'
    );
  }, [selectedEvent, geojson]);

  const activeGibsLayer = useMemo(() => {
    if (!activeLayerName) return null;
    return gibsLayers.find((l) => l.name === activeLayerName) || null;
  }, [activeLayerName, gibsLayers]);

  return (
    <div className="flex h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden">
      <Sidebar
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        status={status}
        onChangeStatus={setStatus}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        events={filteredGeojson?.features || []}
        selectedEventId={selectedEvent?.properties.id || null}
        onSelectEvent={handleSelectEvent}
        loading={loading}
      />

      <main className="flex-1 h-full relative">
        <EventMap
          geojson={filteredGeojson}
          selectedEvent={selectedEvent}
          onSelectEvent={handleSelectEvent}
          activeGibsUrl={activeGibsLayer?.tileUrlTemplate || null}
          activeGibsMaxZoom={activeGibsLayer?.maxZoom ?? 9}
          layerOpacity={layerOpacity}
          basemapMode={basemapMode}
          onChangeBasemapMode={setBasemapMode}
          cameraTarget={cameraTarget}
          activeBbox={activeBbox}
          onSearchBbox={setActiveBbox}
          playbackPoint={playbackPoint}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          onLocateMe={handleLocateMe}
          userLocation={userLocation}
        />

        <EventDrawer
          event={selectedEvent}
          trackFeature={selectedTrackFeature}
          layers={gibsLayers}
          activeLayerName={activeLayerName}
          onSelectLayerName={setActiveLayerName}
          imageryDate={imageryDate}
          onChangeImageryDate={setImageryDate}
          layerOpacity={layerOpacity}
          onChangeOpacity={setLayerOpacity}
          onTriggerGroundView={handleTriggerGroundView}
          playbackPoint={playbackPoint}
          onChangePlaybackPoint={setPlaybackPoint}
          onClose={() => handleSelectEvent(null)}
        />
      </main>
    </div>
  );
}

export default App;
