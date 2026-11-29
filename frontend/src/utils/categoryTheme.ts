export const CATEGORY_COLORS: Record<string, string> = {
  wildfires: '#ef4444',      // Red
  severeStorms: '#3b82f6',   // Blue
  volcanoes: '#f97316',      // Orange
  earthquakes: '#eab308',    // Yellow
  floods: '#06b6d4',         // Cyan
  seaLakeIce: '#a5f3fc',     // Ice Blue
  dustHaze: '#d97706',       // Amber
  drought: '#b45309',        // Brown-Orange
  landslides: '#84cc16',     // Lime
  snow: '#e2e8f0',           // Slate White
  tempExtremes: '#ec4899',   // Pink
  waterColor: '#14b8a6',     // Teal
  manmade: '#a855f7',        // Purple
};

export function getCategoryColor(categoryId: string): string {
  return CATEGORY_COLORS[categoryId] || '#38bdf8';
}
