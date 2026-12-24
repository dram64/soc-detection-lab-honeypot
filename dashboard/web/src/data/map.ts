import raw from './map.json';

/** Dotted world map (one path of round dots) and a center for each country in the run. */
export const map = raw as unknown as {
  width: number;
  height: number;
  land: string;
  centers: Record<string, [number, number]>;
  lonlat: Record<string, [number, number]>;
};

/** Longitude and latitude of each country's center, for the globe. */
export const mapLonLat = map.lonlat;
