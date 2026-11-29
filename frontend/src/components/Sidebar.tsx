import React from 'react';
import { Globe, Search, Filter, Flame, AlertTriangle } from 'lucide-react';
import type { EonetCategory, EventFeature } from '../types/eonet';
import { getCategoryColor } from '../utils/categoryTheme';

interface SidebarProps {
    categories: EonetCategory[];
    selectedCategory: string;
    onSelectCategory: (catId: string) => void;
    status: 'open' | 'closed' | 'all';
    onChangeStatus: (status: 'open' | 'closed' | 'all') => void;
    searchQuery: string;
    onSearchChange: (q: string) => void;
    events: EventFeature[];
    selectedEventId: string | null;
    onSelectEvent: (feature: EventFeature) => void;
    loading: boolean
}

export const Sidebar: React.FC<SidebarProps> = ({
    categories,
    selectedCategory,
    onSelectCategory,
    status,
    onChangeStatus,
    searchQuery,
    onSearchChange,
    events,
    selectedEventId,
    onSelectEvent,
    loading,
}) => {
    const markerEvents = events.filter((f) => f.properties.featureRole === 'marker');

    return (
        <aside className="w-96 h-full bg-slate-950/95 border-r border-slate-800 flex flex-col z-20 backdrop-blur-md">
            {/* Header */}
            <div className='p-4 border-b border-slate-800 flex items-center gap-3'>
                <div className='p-2 bg-sky-500/10 border border-sky-500/30 rounded-lg text-sky-400'>
                    <Globe className='w-6 h-6' />
                </div>
                <div>
                    <h1 className='font-bold text-lg tracking-tight text-white'>
                        Global Event Tracker
                    </h1>
                    <p className="text-xs text-slate-400">NASA EONET v3 + GIBS Imagery</p>
                </div>
            </div>

            {/* Search & Status Filters */}
            <div className="p-4 space-y-3 border-b border-slate-800">
                <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                        type="text"
                        placeholder="Filter by event title or region..." 
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-non focus:border-sky-500"
                    />
                </div> 

                {/* Status Toggle */}
                <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                    {(['open', 'closed', 'all'] as const).map((s) => (
                        <button
                            key={s}
                            onClick={() => onChangeStatus(s)}
                            className={`py-1 text-xs font-medium rounded-md capitalize transition ${
                                status === s
                                ? 'bg-sky-600 text-white shadow'
                                : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            {s}
                        </button>
                    ))}
                </div>

                {/* Category Dropdown */}
                <div className="flex items-center gap-2">
                    <Filter className="w-4 h-4 text-slate-400 shrink-0" />
                    <select
                        value={selectedCategory}
                        onChange={(e) => onSelectCategory(e.target.value)}
                        className='w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-sky-500'
                    >
                        <option value="">All Categories ({categories.length})</option>
                        {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                                {cat.title}
                            </option>
                        ))}

                    </select>
                </div>       
            </div>

            {/* Event List*/}
            <div className='flex-1 overflow-y-auto divide-y divide-slate-800/70'>
              {loading ? (
                <div className='p-8 text-center text-sm text-slate-400'>
                    Fetching live NASA EONET telemetry...
                </div>
              ) : markerEvents.length === 0 ? (
                <div className='p-8 text-center text-sm text-slate-500'>
                    No matching events found.
                </div>
              ) : (
                markerEvents.map((feature) => {
                    const { id, title, categoryId, categoryTitle, latestDate, magnitudeValue, magnitudeUnit } = feature.properties
                    const isSelected = id === selectedEventId;
                    const color = getCategoryColor(categoryId);
                    
                    return (
                        <button
                            key={id}
                            onClick={() => onSelectEvent(feature)}
                            className={`w-full text-left p-3.5 transition hover:bg-slate-900/90 ${isSelected ? 'bg-slate-900 border-1-4 border-sky-500' : ''}`}
                        >
                            <div className="flex items-center justify-between gap-2 mb-1">
                                <span
                                    className='inline-flex items-center gap-1,5 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full'
                                    style={{
                                        backgroundColor: `${color}20`,
                                        color: color
                                    }}
                                >
                                    <Flame className='w-3 h-3' />
                                    {categoryTitle}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                    {latestDate ? new Date(latestDate).toLocaleDateString() : ''}
                                </span>
                            </div>

                            <p className='text-sm font-medium text-slate-100 line-clamp-2'>
                                {title}
                            </p>

                            {magnitudeValue !== null && (
                                <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                                    <AlertTriangle className='w-3 h-3 text-amber-400' />
                                    Magnitude: {magnitudeValue} {magnitudeUnit}
                                </p>
                            )}       
                        </button>
                    )
                })
              )}               
            </div>
        </aside>
    )
}