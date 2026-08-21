export type RouteCoordinate = [number, number]

interface RouteMeasure {
  cumulativeDistances: number[]
  totalDistance: number
}

const EARTH_RADIUS_METRES = 6_371_000

function toRadians(value: number) {
  return (value * Math.PI) / 180
}

function distanceBetween(start: RouteCoordinate, end: RouteCoordinate) {
  const latitudeDelta = toRadians(end[1] - start[1])
  const longitudeDelta = toRadians(end[0] - start[0])
  const startLatitude = toRadians(start[1])
  const endLatitude = toRadians(end[1])
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDelta / 2) ** 2

  return 2 * EARTH_RADIUS_METRES * Math.asin(Math.sqrt(haversine))
}

export function measureRoute(coordinates: RouteCoordinate[]): RouteMeasure {
  const cumulativeDistances = [0]

  for (let index = 1; index < coordinates.length; index += 1) {
    cumulativeDistances.push(
      cumulativeDistances[index - 1] + distanceBetween(coordinates[index - 1], coordinates[index]),
    )
  }

  return {
    cumulativeDistances,
    totalDistance: cumulativeDistances.at(-1) ?? 0,
  }
}

export function coordinateAtProgress(
  coordinates: RouteCoordinate[],
  measure: RouteMeasure,
  progress: number,
): RouteCoordinate {
  if (coordinates.length === 0) return [0, 0]
  if (coordinates.length === 1 || measure.totalDistance === 0) return coordinates[0]

  const clampedProgress = Math.min(Math.max(progress, 0), 1)
  const targetDistance = measure.totalDistance * clampedProgress
  let segmentIndex = 1

  while (
    segmentIndex < measure.cumulativeDistances.length - 1 &&
    measure.cumulativeDistances[segmentIndex] < targetDistance
  ) {
    segmentIndex += 1
  }

  const segmentStartDistance = measure.cumulativeDistances[segmentIndex - 1]
  const segmentEndDistance = measure.cumulativeDistances[segmentIndex]
  const segmentLength = segmentEndDistance - segmentStartDistance
  const ratio = segmentLength === 0 ? 0 : (targetDistance - segmentStartDistance) / segmentLength
  const start = coordinates[segmentIndex - 1]
  const end = coordinates[segmentIndex]

  return [
    start[0] + (end[0] - start[0]) * ratio,
    start[1] + (end[1] - start[1]) * ratio,
  ]
}
