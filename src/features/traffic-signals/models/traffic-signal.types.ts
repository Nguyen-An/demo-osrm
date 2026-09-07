export interface TrafficSignal {
  id: string
  lat: number
  lng: number
  source: string
  distance_from_route: number
  route_offset: number
}

export interface TrafficSignalsResponse {
  signals: TrafficSignal[]
  count: number
  data_version: string
}
