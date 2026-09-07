import type { TrafficSignal } from '../models/traffic-signal.types'

export function createTrafficSignalPopup(signal: TrafficSignal) {
  const container = document.createElement('div')
  container.className = 'traffic-signal-popup'

  const title = document.createElement('strong')
  title.textContent = `Đèn tín hiệu #${signal.id}`

  const details = document.createElement('div')
  details.textContent = `${signal.lat.toFixed(6)}, ${signal.lng.toFixed(6)}`

  const metadata = document.createElement('div')
  metadata.textContent = `Nguồn: ${signal.source} · Cách tuyến ${signal.distance_from_route.toFixed(1)} m · Km ${(signal.route_offset / 1000).toFixed(2)}`

  container.append(title, details, metadata)
  return container
}
