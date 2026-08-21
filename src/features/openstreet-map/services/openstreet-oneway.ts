import type { OneWayRoad, OverpassResponse } from '../models/overpass.types'
import type { RouteCoordinate } from '../../route-map/utils/route-distance'

const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter'
const BOUNDS_PADDING = 0.0015
const MAX_BOUNDS_SPAN = 0.2
const requestCache = new Map<string, Promise<OneWayRoad[]>>()

function routeBounds(coordinates: RouteCoordinate[]) {
  const longitudes = coordinates.map(([longitude]) => longitude)
  const latitudes = coordinates.map(([, latitude]) => latitude)
  const south = Math.max(-90, Math.min(...latitudes) - BOUNDS_PADDING)
  const west = Math.max(-180, Math.min(...longitudes) - BOUNDS_PADDING)
  const north = Math.min(90, Math.max(...latitudes) + BOUNDS_PADDING)
  const east = Math.min(180, Math.max(...longitudes) + BOUNDS_PADDING)

  if (north - south > MAX_BOUNDS_SPAN || east - west > MAX_BOUNDS_SPAN) {
    throw new Error('Phạm vi tuyến quá lớn để tải dữ liệu một chiều trong một lần.')
  }

  return { south, west, north, east }
}

function normalizeWays(response: OverpassResponse): OneWayRoad[] {
  return response.elements.flatMap((way) => {
    if (way.type !== 'way' || !way.geometry || way.geometry.length < 2) return []

    const oneway = way.tags?.oneway?.toLowerCase()
    const isRoundabout = way.tags?.junction === 'roundabout'
    if (isRoundabout && oneway === 'no') return []

    const coordinates = way.geometry.map(({ lon, lat }) => [lon, lat] as RouteCoordinate)
    if (oneway === '-1') coordinates.reverse()

    return [{ id: way.id, coordinates, isRoundabout }]
  })
}

export function fetchOneWayRoads(
  routeCoordinates: RouteCoordinate[],
  signal?: AbortSignal,
): Promise<OneWayRoad[]> {
  if (routeCoordinates.length === 0) return Promise.resolve([])

  const { south, west, north, east } = routeBounds(routeCoordinates)
  const bbox = [south, west, north, east].map((value) => value.toFixed(6)).join(',')
  const cached = requestCache.get(bbox)
  if (cached) return cached

  const query = `[out:json][timeout:25];
(
  way["highway"]["oneway"~"^(yes|true|1|-1)$"](${bbox});
  way["highway"]["junction"="roundabout"](${bbox});
);
out geom;`

  const request = fetch(OVERPASS_ENDPOINT, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
    },
    body: new URLSearchParams({ data: query }),
    signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`Overpass trả về HTTP ${response.status}.`)
      }
      return normalizeWays(await response.json() as OverpassResponse)
    })
    .catch((error) => {
      requestCache.delete(bbox)
      throw error
    })

  requestCache.set(bbox, request)
  return request
}
