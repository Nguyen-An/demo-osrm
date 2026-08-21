import polyline from '@mapbox/polyline'
import type { RouteCoordinate } from './route-distance'

interface ReferencePoint {
  latitude: number
  longitude: number
}

function decodeWithPrecision(encoded: string, precision: number): RouteCoordinate[] {
  return polyline
    .decode(encoded, precision)
    .map(([latitude, longitude]) => [longitude, latitude] as RouteCoordinate)
}

function coordinateError(coordinates: RouteCoordinate[], references: ReferencePoint[]) {
  if (coordinates.length === 0 || references.length === 0) return Number.POSITIVE_INFINITY

  const sampleStep = Math.max(1, Math.floor(references.length / 12))
  let totalError = 0
  let sampleCount = 0

  for (let index = 0; index < references.length; index += sampleStep) {
    const reference = references[index]
    let nearestSquaredDistance = Number.POSITIVE_INFINITY

    for (const [longitude, latitude] of coordinates) {
      const squaredDistance =
        (latitude - reference.latitude) ** 2 +
        (longitude - reference.longitude) ** 2
      nearestSquaredDistance = Math.min(nearestSquaredDistance, squaredDistance)
    }

    totalError += nearestSquaredDistance
    sampleCount += 1
  }

  return totalError / sampleCount
}

export function decodeRoutePolyline(
  encoded: string,
  referencePoints: ReferencePoint[] = [],
): RouteCoordinate[] {
  const precisionFive = decodeWithPrecision(encoded, 5)
  const precisionSix = decodeWithPrecision(encoded, 6)

  if (referencePoints.length === 0) return precisionSix

  return coordinateError(precisionFive, referencePoints) < coordinateError(precisionSix, referencePoints)
    ? precisionFive
    : precisionSix
}
