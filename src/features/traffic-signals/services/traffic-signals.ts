import sampleTrafficSignals from '../../../../data-traffic-signals.json'
import type { TrafficSignal, TrafficSignalsResponse } from '../models/traffic-signal.types'

function isFiniteCoordinate(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

function isTrafficSignal(value: unknown): value is TrafficSignal {
  if (!value || typeof value !== 'object') return false
  const signal = value as Partial<TrafficSignal>

  return (
    typeof signal.id === 'string' && signal.id.length > 0 &&
    isFiniteCoordinate(signal.lat, -90, 90) &&
    isFiniteCoordinate(signal.lng, -180, 180) &&
    typeof signal.source === 'string' && signal.source.length > 0 &&
    typeof signal.distance_from_route === 'number' && Number.isFinite(signal.distance_from_route) &&
    typeof signal.route_offset === 'number' && Number.isFinite(signal.route_offset)
  )
}

function validateTrafficSignals(data: unknown): TrafficSignalsResponse {
  if (!data || typeof data !== 'object') {
    throw new Error('Dữ liệu đèn tín hiệu không hợp lệ.')
  }

  const response = data as Partial<TrafficSignalsResponse>
  if (!Array.isArray(response.signals) || !response.signals.every(isTrafficSignal)) {
    throw new Error('Danh sách đèn tín hiệu chứa dữ liệu không hợp lệ.')
  }

  return {
    signals: response.signals,
    count: response.signals.length,
    data_version: typeof response.data_version === 'string' ? response.data_version : '',
  }
}

export async function fetchTrafficSignals(signal?: AbortSignal): Promise<TrafficSignalsResponse> {
  const endpoint = import.meta.env.VITE_TRAFFIC_SIGNALS_API_URL?.trim()
  if (!endpoint) return validateTrafficSignals(sampleTrafficSignals)

  const response = await fetch(endpoint, { headers: { Accept: 'application/json' }, signal })
  if (!response.ok) throw new Error(`API đèn tín hiệu trả về HTTP ${response.status}.`)
  return validateTrafficSignals(await response.json())
}
