import React, { useState, useEffect } from 'react';
import {
  X,
  Satellite,
  ExternalLink,
  Calendar,
  MapPin,
  Layers,
  ChevronLeft,
  ChevronRight,
  Eye,
  Compass,
  Play,
  Pause,
} from 'lucide-react';
import type { EventFeature, GibsLayer, TimelinePoint } from '../types/eonet';
import { getCategoryColor } from '../utils/categoryTheme';

interface EventDrawerProps {
  event: EventFeature | null;
  trackFeature?: EventFeature;
  layers: GibsLayer[];
  activeLayerName: string | null;
  onSelectLayerName: (name: string | null) => void;
  imageryDate: string;
  onChangeImageryDate: (newDate: string) => void;
  layerOpacity: number;
  onChangeOpacity: (val: number) => void;
  onTriggerGroundView: () => void;
  playbackPoint: TimelinePoint | null;
  onChangePlaybackPoint: (pt: TimelinePoint | null) => void;
  onClose: () => void;
}

function shiftDate(isoDate: string, deltaDays: number): string {
  const dateObj = new Date(`${isoDate}T00:00:00Z`);
  dateObj.setUTCDate(dateObj.getUTCDate() + deltaDays);
  return dateObj.toISOString().slice(0, 10);
}

export const EventDrawer: React.FC<EventDrawerProps> = ({
  event,
  trackFeature,
  layers,
  activeLayerName,
  onSelectLayerName,
  imageryDate,
  onChangeImageryDate,
  layerOpacity,
  onChangeOpacity,
  onTriggerGroundView,
  playbackPoint,
  onChangePlaybackPoint,
  onClose,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const timeline = trackFeature?.properties.timeline || [];

  // Reset playback state when switching events
  useEffect(() => {
    setIsPlaying(false);
    setStepIndex(0);
    onChangePlaybackPoint(null);
  }, [event?.properties.id]);

  // Step through timeline observations automatically when playing
  useEffect(() => {
    if (!isPlaying || timeline.length < 2) return;

    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        const next = (prev + 1) % timeline.length;
        const pt = timeline.at(next) || null;
        onChangePlaybackPoint(pt);
        if (pt?.date) {
          onChangeImageryDate(pt.date.slice(0, 10));
        }
        return next;
      });
    }, 900);

    return () => window.clearInterval(timer);
  }, [isPlaying, timeline]);

  if (!event) return null;

  const {
    id,
    title,
    description,
    categoryId,
    categoryTitle,
    latestDate,
    magnitudeValue,
    magnitudeUnit,
    sources,
    link,
  } = event.properties;

  const originalEventDate = latestDate ? latestDate.slice(0, 10) : '';
  const color = getCategoryColor(categoryId);

  const isPoint =
    event.geometry.type === 'Point' && Array.isArray(event.geometry.coordinates);
  const coordsArr = isPoint ? (event.geometry.coordinates as number[]) : [];
  const lng = coordsArr.length >= 2 ? Number(coordsArr.at(0)) : null;
  const lat = coordsArr.length >= 2 ? Number(coordsArr.at(1)) : null;

  const coordsLabel =
    lat !== null && lng !== null
      ? `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`
      : 'Polygon Area';

  const streetViewUrl =
    lat !== null && lng !== null
      ? 'https://' +
        ['www', 'google', 'com'].join('.') +
        '/maps/@?' +
        new URLSearchParams({
          api: '1',
          map_action: 'pano',
          viewpoint: `${lat},${lng}`,
        }).toString()
      : null;

  const mapillaryUrl =
    lat !== null && lng !== null
      ? 'https://' +
        ['www', 'mapillary', 'com'].join('.') +
        '/app/?' +
        new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          z: '16',
        }).toString()
      : null;

  const handleSliderChange = (idx: number) => {
    setIsPlaying(false);
    setStepIndex(idx);
    const pt = timeline.at(idx) || null;
    onChangePlaybackPoint(pt);
    if (pt?.date) {
      onChangeImageryDate(pt.date.slice(0, 10));
    }
  };

  return (
    <div className="absolute top-4 right-4 w-96 max-h-[calc(100vh-2rem)] bg-slate-950/95 border border-slate-800 rounded-xl shadow-2xl z-20 flex flex-col overflow-hidden backdrop-blur-md">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 flex items-start justify-between gap-2">
        <div>
          <span
            className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
            style={{ backgroundColor: `${color}25`, color }}
          >
            {categoryTitle}
          </span>
          <h2 className="text-base font-bold text-white mt-2 leading-snug">
            {title}
          </h2>
          <p className="text-[11px] text-slate-500 font-mono mt-0.5">{id}</p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-4 overflow-y-auto space-y-4 text-sm">
        {description && (
          <p className="text-slate-300 text-xs leading-relaxed">{description}</p>
        )}

        {/* Metadata Grid */}
        <div className="grid grid-cols-2 gap-2 bg-slate-900/90 p-3 rounded-lg border border-slate-800 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Calendar className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>
              {latestDate ? new Date(latestDate).toLocaleDateString() : 'N/A'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{coordsLabel}</span>
          </div>
          {magnitudeValue !== null && (
            <div className="col-span-2 pt-1 border-t border-slate-800 text-amber-300 font-medium">
              Peak Magnitude: {magnitudeValue} {magnitudeUnit}
            </div>
          )}
        </div>

        {/* Animated Progression Player (for multi-point events) */}
        {timeline.length > 1 && (
          <div className="space-y-2 bg-sky-950/30 p-3 rounded-lg border border-sky-800/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-sky-400">
                Track Progression Player ({stepIndex + 1}/{timeline.length})
              </span>
              <button
                onClick={() => {
                  if (!isPlaying && !playbackPoint) {
                    onChangePlaybackPoint(timeline.at(stepIndex) || null);
                  }
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-md transition"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3 h-3" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" /> Play
                  </>
                )}
              </button>
            </div>

            <input
              type="range"
              min={0}
              max={timeline.length - 1}
              value={stepIndex}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              className="w-full accent-sky-400"
            />

            {playbackPoint && (
              <div className="flex justify-between text-[11px] text-slate-300 font-mono bg-slate-950/80 px-2 py-1 rounded">
                <span>{new Date(playbackPoint.date).toLocaleString()}</span>
                <span className="text-amber-300">
                  {playbackPoint.magnitudeValue
                    ? `${playbackPoint.magnitudeValue} ${playbackPoint.magnitudeUnit}`
                    : 'Observed'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Ground View & Street Level Inspection */}
        {isPoint && (
          <div className="space-y-2.5 bg-emerald-950/25 p-3 rounded-lg border border-emerald-800/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                <Eye className="w-4 h-4" />
                Ground & Terrain Inspection
              </span>
            </div>

            <button
              onClick={onTriggerGroundView}
              className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition shadow"
            >
              <Compass className="w-4 h-4" />
              Zoom to Ground Aerial (15x)
            </button>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              {streetViewUrl && (
                <a
                  href={streetViewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-1.5 text-[11px] bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 py-1.5 px-2 rounded-md transition"
                >
                  Street View
                  <ExternalLink className="w-3 h-3 text-emerald-400" />
                </a>
              )}
              {mapillaryUrl && (
                <a
                  href={mapillaryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-1.5 text-[11px] bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 py-1.5 px-2 rounded-md transition"
                >
                  Mapillary Photos
                  <ExternalLink className="w-3 h-3 text-emerald-400" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* NASA GIBS Satellite Imagery Selector */}
<div className="space-y-2.5 bg-slate-900/70 p-3 rounded-lg border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sky-400 flex items-center gap-1.5">
              <Satellite className="w-4 h-4" />
              NASA GIBS Satellite Overlay
            </span>
            {activeLayerName && (
              <button
                onClick={() => onSelectLayerName(null)}
                className="text-[11px] text-rose-400 hover:underline"
              >
                Turn Off
              </button>
            )}
          </div>

          {imageryDate && (
            <div className="flex items-center justify-between bg-slate-950/90 px-2.5 py-1.5 rounded-lg border border-slate-800 text-xs">
              <button
                onClick={() => onChangeImageryDate(shiftDate(imageryDate, -1))}
                className="inline-flex items-center gap-0.5 text-slate-300 hover:text-sky-400 transition"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                -1d
              </button>

              <div className="flex items-center gap-2">
                <span className="font-mono text-slate-100">{imageryDate}</span>
                {imageryDate !== originalEventDate && (
                  <button
                    onClick={() => onChangeImageryDate(originalEventDate)}
                    className="text-[10px] text-sky-400 hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>

              <button
                onClick={() => onChangeImageryDate(shiftDate(imageryDate, 1))}
                className="inline-flex items-center gap-0.5 text-slate-300 hover:text-sky-400 transition"
              >
                +1d
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={activeLayerName || ''}
              onChange={(e) => onSelectLayerName(e.target.value || null)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="">-- No Satellite Overlay --</option>
              {layers.map((layer) => (
                <option key={layer.name} value={layer.name}>
                  {layer.title}
                </option>
              ))}
            </select>
          </div>

          {activeLayerName && (
            <div className="pt-1">
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Layer Opacity</span>
                <span>{Math.round(layerOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={layerOpacity}
                onChange={(e) => onChangeOpacity(parseFloat(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>
          )}
        </div>

        {/* Official Sources */}
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-300">
            Official Telemetry Sources
          </h3>
          <div className="flex flex-wrap gap-2">
            {sources.map((src) => (
              <a
                key={src.id}
                href={src.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 text-sky-300 px-2.5 py-1 rounded-md transition"
              >
                {src.id}
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1 rounded-md transition"
            >
              EONET JSON
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};