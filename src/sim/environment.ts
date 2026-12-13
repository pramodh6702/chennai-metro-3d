import { clamp } from "@/lib/geo";

export type Weather = "clear" | "rain" | "fog" | "storm";

export const WEATHER_PRESETS: {
  id: Weather;
  label: string;
  description: string;
  rainIntensity: number;
  fogDensity: number;
  cloudCover: number;
}[] = [
  { id: "clear", label: "Clear", description: "Typical hot Chennai afternoon", rainIntensity: 0, fogDensity: 0.00016, cloudCover: 0.15 },
  { id: "rain", label: "Monsoon rain", description: "Northeast monsoon showers", rainIntensity: 0.55, fogDensity: 0.00032, cloudCover: 0.75 },
  { id: "storm", label: "Thunderstorm", description: "Heavy rain and low visibility", rainIntensity: 1, fogDensity: 0.0007, cloudCover: 0.95 },
  { id: "fog", label: "Morning fog", description: "Dense early-morning mist", rainIntensity: 0, fogDensity: 0.0013, cloudCover: 0.4 },
];

export function formatClock(minutes: number): string {
  const normalised = ((minutes % 1440) + 1440) % 1440;
  const hours = Math.floor(normalised / 60);
  const mins = Math.floor(normalised % 60);
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

/** Sun altitude factor: -1 at midnight, 0 at 06:00/18:00, +1 at noon. */
export function solarFactor(minutes: number): number {
  const normalised = ((minutes % 1440) + 1440) % 1440;
  return Math.sin(((normalised - 360) / 720) * Math.PI);
}

export interface EnvironmentState {
  minutes: number;
  solarAltitude: number;
  dayFactor: number;
  nightFactor: number;
  skyColor: string;
  horizonColor: string;
  sunColor: string;
  sunIntensity: number;
  ambientIntensity: number;
  fogColor: string;
  fogDensity: number;
  rainIntensity: number;
  cloudCover: number;
  sunPosition: { x: number; y: number; z: number };
  isNight: boolean;
}

function mixChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function mixHex(a: string, b: string, t: number): string {
  const parse = (hex: string) => {
    const value = Number.parseInt(hex.replace("#", ""), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255] as const;
  };
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const toHex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${toHex(mixChannel(ar, br, t))}${toHex(mixChannel(ag, bg, t))}${toHex(mixChannel(ab, bb, t))}`;
}

const NIGHT_SKY = "#070d1a";
const DUSK_SKY = "#ef9a63";
const DAY_SKY = "#8ec5f0";
const NIGHT_FOG = "#0a1220";
const DAY_FOG = "#c9d9e8";

export function computeEnvironment(minutes: number, weather: Weather): EnvironmentState {
  const preset = WEATHER_PRESETS.find((entry) => entry.id === weather) ?? (WEATHER_PRESETS[0] as (typeof WEATHER_PRESETS)[number]);
  const altitude = solarFactor(minutes);
  const dayFactor = clamp((altitude + 0.08) / 0.38, 0, 1);
  const duskFactor = clamp(1 - Math.abs(altitude) / 0.35, 0, 1) * (altitude > -0.3 ? 1 : 0);
  const nightFactor = 1 - dayFactor;

  let skyColor = mixHex(NIGHT_SKY, DAY_SKY, dayFactor);
  skyColor = mixHex(skyColor, DUSK_SKY, duskFactor * 0.55);
  let fogColor = mixHex(NIGHT_FOG, DAY_FOG, dayFactor);
  fogColor = mixHex(fogColor, "#9aa7b8", preset.cloudCover * 0.5);

  const azimuth = ((minutes - 360) / 720) * Math.PI + Math.PI / 2;
  const altitudeRad = (altitude * 68 * Math.PI) / 180;
  const sunPosition = {
    x: Math.cos(azimuth) * Math.cos(altitudeRad) * 1200,
    y: Math.sin(altitudeRad) * 1200,
    z: Math.sin(azimuth) * Math.cos(altitudeRad) * 1200,
  };

  const cloudDim = 1 - preset.cloudCover * 0.45;

  return {
    minutes,
    solarAltitude: altitude,
    dayFactor,
    nightFactor,
    skyColor,
    horizonColor: mixHex(fogColor, skyColor, 0.45),
    sunColor: duskFactor > 0.45 ? "#ffb27a" : "#fff6e8",
    sunIntensity: (0.35 + dayFactor * 1.55) * cloudDim,
    ambientIntensity: 0.22 + dayFactor * 0.55,
    fogColor,
    fogDensity: preset.fogDensity,
    rainIntensity: preset.rainIntensity,
    cloudCover: preset.cloudCover,
    sunPosition,
    isNight: altitude < -0.05,
  };
}

/** Advance the simulation clock, returning the wrapped minute-of-day. */
export function advanceClock(minutes: number, dtSeconds: number, timeScale: number): number {
  return (minutes + (dtSeconds * timeScale) / 60) % 1440;
}
