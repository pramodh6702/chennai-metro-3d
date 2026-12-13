/**
 * Schematic landmarks shown in the 3D scene.
 *
 * Positions use published approximate coordinates for real Chennai landmarks.
 * The models are stylised low-poly stand-ins, not survey reconstructions. The
 * HUD links to DATA_SOURCES.md, which records the provenance and the
 * coordinate accuracy caveat.
 */

export type LandmarkKind =
  | "temple"
  | "civic"
  | "park"
  | "port"
  | "beach"
  | "lighthouse"
  | "memorial";

export interface Landmark {
  id: string;
  name: string;
  nameTa?: string;
  kind: LandmarkKind;
  lat: number;
  lon: number;
  /** Approximate height of the rendered model, in metres. */
  heightM: number;
  note: string;
}

export const LANDMARKS: Landmark[] = [
  {
    id: "marina-beach",
    name: "Marina Beach",
    nameTa: "மெரினா கடற்கரை",
    kind: "beach",
    lat: 13.055,
    lon: 80.2858,
    heightM: 6,
    note: "Sandy shoreline on the Bay of Bengal; schematic beach and promenade.",
  },
  {
    id: "kapaleeshwarar-temple",
    name: "Kapaleeshwarar Temple",
    nameTa: "கபாலீசுவரர் கோயில்",
    kind: "temple",
    lat: 13.0339,
    lon: 80.2699,
    heightM: 38,
    note: "Mylapore temple; the gopuram is represented by stepped tiers.",
  },
  {
    id: "ripon-building",
    name: "Ripon Building",
    nameTa: "ரிப்பன் மாளிகை",
    kind: "civic",
    lat: 13.0816,
    lon: 80.2735,
    heightM: 26,
    note: "Greater Chennai Corporation headquarters beside Central station.",
  },
  {
    id: "chennai-lighthouse",
    name: "Chennai Lighthouse",
    nameTa: "சென்னை கலங்கரை விளக்கம்",
    kind: "lighthouse",
    lat: 13.0396,
    lon: 80.279,
    heightM: 45,
    note: "Lighthouse on the Marina; the lamps are shown as an emissive ring.",
  },
  {
    id: "chennai-port",
    name: "Chennai Port",
    nameTa: "சென்னை துறைமுகம்",
    kind: "port",
    lat: 13.1046,
    lon: 80.2967,
    heightM: 30,
    note: "Artificial harbour north of the city; containers and cranes are schematic.",
  },
  {
    id: "guindy-national-park",
    name: "Guindy National Park",
    nameTa: "கிண்டி தேசியப் பூங்கா",
    kind: "park",
    lat: 13.006,
    lon: 80.22,
    heightM: 18,
    note: "Protected dry evergreen forest inside the city.",
  },
  {
    id: "valluvar-kottam",
    name: "Valluvar Kottam",
    nameTa: "வள்ளுவர் கோட்டம்",
    kind: "memorial",
    lat: 13.052,
    lon: 80.2409,
    heightM: 34,
    note: "Memorial to Thiruvalluvar; rendered as a stepped stone plinth.",
  },
];

/**
 * Coarse Bay of Bengal coastline (WGS84), used to separate land from water and
 * to keep generated city tiles off the sea. This is a stylised shoreline, not a
 * cadastral boundary.
 */
export const COASTLINE: { lat: number; lon: number }[] = [
  { lat: 13.24, lon: 80.32 },
  { lat: 13.2, lon: 80.316 },
  { lat: 13.16, lon: 80.309 },
  { lat: 13.12, lon: 80.303 },
  { lat: 13.08, lon: 80.296 },
  { lat: 13.04, lon: 80.289 },
  { lat: 13.0, lon: 80.283 },
  { lat: 12.96, lon: 80.276 },
  { lat: 12.92, lon: 80.268 },
  { lat: 12.88, lon: 80.26 },
  { lat: 12.84, lon: 80.252 },
  { lat: 12.8, lon: 80.244 },
];

/** Longitude of the coastline at a given latitude (linear interpolation). */
export function coastLonAt(lat: number): number {
  const sorted = COASTLINE;
  const first = sorted[0] as { lat: number; lon: number };
  const last = sorted[sorted.length - 1] as { lat: number; lon: number };
  if (lat >= first.lat) return first.lon;
  if (lat <= last.lat) return last.lon;
  for (let i = 1; i < sorted.length; i += 1) {
    const a = sorted[i - 1] as { lat: number; lon: number };
    const b = sorted[i] as { lat: number; lon: number };
    if (lat <= a.lat && lat >= b.lat) {
      const t = (a.lat - lat) / (a.lat - b.lat);
      return a.lon + (b.lon - a.lon) * t;
    }
  }
  return last.lon;
}
