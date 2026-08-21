import rawRouteData from '../../../../data.json'
import type { RouteData } from '../models/route.types'

function isFiniteCoordinate(value: number, min: number, max: number) {
  return Number.isFinite(value) && value >= min && value <= max
}

function validateRouteData(data: RouteData) {
  if (!data.polyline || !Array.isArray(data.steps) || data.steps.length === 0) {
    throw new Error('Dữ liệu tuyến đường không hợp lệ hoặc không có điểm đi qua.')
  }

  const hasInvalidCoordinate = data.steps.some(
    (step) =>
      !isFiniteCoordinate(step.latitude, -90, 90) ||
      !isFiniteCoordinate(step.longitude, -180, 180),
  )

  if (hasInvalidCoordinate) {
    throw new Error('Dữ liệu chứa tọa độ nằm ngoài phạm vi hợp lệ.')
  }

  return data
}

export const routeData = validateRouteData(rawRouteData as RouteData)
