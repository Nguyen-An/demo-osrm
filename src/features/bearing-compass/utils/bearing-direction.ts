const DIRECTION_LABELS = [
  'Bắc',
  'Bắc Đông Bắc',
  'Đông Bắc',
  'Đông Đông Bắc',
  'Đông',
  'Đông Đông Nam',
  'Đông Nam',
  'Nam Đông Nam',
  'Nam',
  'Nam Tây Nam',
  'Tây Nam',
  'Tây Tây Nam',
  'Tây',
  'Tây Tây Bắc',
  'Tây Bắc',
  'Bắc Tây Bắc',
] as const

export function normalizeBearing(value: number) {
  if (!Number.isFinite(value)) return 0
  return ((value % 360) + 360) % 360
}

export function clampBearingRange(value: number) {
  if (!Number.isFinite(value)) return 0
  return Math.min(180, Math.max(0, value))
}

export function bearingDirection(value: number) {
  const index = Math.round(normalizeBearing(value) / 22.5) % DIRECTION_LABELS.length
  return DIRECTION_LABELS[index]
}
