import type { EonetCategory, EventFeatureCollection, GibsLayer } from "../types/eonet";

export interface EventFilters {
    status: 'open' | 'closed' | 'all';
    category?: string;
    days?: number;
    limit?: number;
    bbox?: string;
}

export async function fetchCategories(): Promise<EonetCategory[]> {
    const res = await fetch('/api/v1/categories');
    if (!res.ok) throw new Error('Failed to load categories');
    const data = await res.json();
    return data.categories || [];
}

export async function fetchEventsGeoJson(
    filters: EventFilters
): Promise<EventFeatureCollection> {
    const params = new URLSearchParams();
    params.set('status', filters.status);
    if (filters.category) params.set('category', filters.category);
    if (filters.days) params.set('days', String(filters.days));
    if (filters.bbox) params.set('bbox', filters.bbox);
    params.set('limit', String(filters.limit || 2000));

    const res = await fetch(`/api/v1/events/geojson?${params.toString()}`);
    if (!res.ok) throw new Error('Failed to load events');
    return res.json();
}

export async function fetchCategoryLayers(
    categoryId: string,
    date?: string
): Promise<GibsLayer[]> {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    const query = params.toString() ? `?${params.toString()}` : '';

    const res = await fetch(`/api/v1/layers/${categoryId}${query}`);
    if (!res.ok) throw new Error('Failed to load satellite layers');
    const data = await res.json();
    return data.layers || [];
}
