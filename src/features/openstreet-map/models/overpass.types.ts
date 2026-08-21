import type { RouteCoordinate } from '../../route-map/utils/route-distance'

export interface OverpassGeometryPoint {
  lat: number
  lon: number
}

export interface OverpassWay {
  type: 'way'
  id: number
  geometry?: OverpassGeometryPoint[]
  tags?: Record<string, string>
}

export interface OverpassResponse {
  elements: OverpassWay[]
}

export interface OneWayRoad {
  id: number
  coordinates: RouteCoordinate[]
  isRoundabout: boolean
}
