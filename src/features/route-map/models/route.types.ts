export interface RouteStep {
  id: number
  latitude: number
  longitude: number
  bearing: number | null
  bearing_range: number | null
  distance: number
  duration: number
}

export interface RouteData {
  steps: RouteStep[]
  total_duration: number
  total_distance: number
  polyline: string
  raw_routes: Array<{ geometry: string; duration: number; distance: number }>
  invalid_points: unknown[]
  warning_points: unknown[]
}
