export type LineId = 'blue' | 'green' | 'purple' | 'yellow' | 'red'
export type StationType = 'elevated' | 'underground' | 'ground'
export type LineStatus = 'operational' | 'partial' | 'under_construction'
export type StationStatus = 'operational' | 'under_construction'

export interface RawStation {
  id: string
  name: string
  tamil: string | null
  latitude: number
  longitude: number
  lines: LineId[]
  interchange: boolean
  type: StationType
  status: StationStatus
  approximate: boolean
  source: string | null
}

export interface RawTrackSegment {
  kind: 'elevated' | 'underground' | 'ground'
  pts: [number, number][]
  schematic?: boolean
}

export interface RawLine {
  id: LineId
  ref: string
  name: string
  color: string
  colorName: string
  status: LineStatus
  stationIds: string[]
  track: RawTrackSegment[]
  lengthKm: number
}

export interface NetworkData {
  meta: {
    name: string
    generated: string
    attribution: string
    origin: { latitude: number; longitude: number; name: string }
  }
  lines: RawLine[]
  stations: RawStation[]
}

export interface Station extends RawStation {
  /** projected local metres */
  x: number
  z: number
  lineNames: string[]
}

export interface TrackPoint {
  x: number
  y: number
  z: number
}

export interface LineSegment {
  kind: 'elevated' | 'underground' | 'ground'
  schematic: boolean
  points: TrackPoint[]
}

export interface MetroLine extends RawLine {
  stations: Station[]
  segments: LineSegment[]
  /** ordered [x,y,z] of the full ride path */
  path: TrackPoint[]
  /** distance along path in metres for each station, aligned with stationIds */
  stationDistances: number[]
}

export interface CityData {
  meta: { attribution: string; origin: { latitude: number; longitude: number } }
  landmarks: { name: string; lat: number; lon: number; kind: string }[]
  majorRoads: [number, number][][]
  secondaryRoads: [number, number][][]
  railways: [number, number][][]
  coastline: [number, number][][]
  water: [number, number][][]
  parks: [number, number][][]
}

export interface JourneyEdge {
  from: string
  to: string
  lineId: LineId
  distance: number
}

export interface Journey {
  stationIds: string[]
  lines: LineId[]
  distanceKm: number
  transfers: number
}
