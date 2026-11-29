export interface EonetCategory {
    id: string;
    title: string;
    description: string;
    link: string;
    layers: string;
}

export interface EonetSource {
    id: string;
    url: string;
}

export interface TimelinePoint {
    date: string;
    coordinates: [number, number];
    magnitudeValue: number | null;
    magnitudeUnit: string | null;
}

export interface EventProperties {
    id: string;
    title: string;
    description: string | null;
    link: string;
    closed: string | null;
    categoryId: string;
    categoryTitle: string;
    sources: EonetSource[];
    latestDate: string;
    magnitudeValue: number | null;
    magnitudeUnit: string | null;
    geometryCount: number;
    featureRole: 'marker'| 'track';
    timeline?: TimelinePoint[];
}

export interface EventFeature {
    type: 'Feature';
    id: string;
    geometry: {
        type: 'Point' | 'Polygon' | 'LineString';
        coordinates: any;
    };
    properties: EventProperties;
}

export interface EventFeatureCollection {
    type: 'FeatureCollection';
    metadata: {
        title: string;
        count: number;
    };
    features: EventFeature[];
}

export interface GibsLayer {
    name: string;
    title: string;
    format: string;
    tileUrlTemplate: string;
    maxZoom: number;
}

