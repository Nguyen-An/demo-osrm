<script setup lang="ts">
import { computed } from 'vue'
import {
  bearingDirection,
  clampBearingRange,
  normalizeBearing,
} from '../utils/bearing-direction'

const props = defineProps<{
  bearing: number
  bearingRange: number
}>()

const center = 150
const rangeRadius = 105
const normalizedBearing = computed(() => normalizeBearing(props.bearing))
const normalizedRange = computed(() => clampBearingRange(props.bearingRange))
const direction = computed(() => bearingDirection(normalizedBearing.value))
const rangeStart = computed(() => normalizeBearing(normalizedBearing.value - normalizedRange.value))
const rangeEnd = computed(() => normalizeBearing(normalizedBearing.value + normalizedRange.value))

function pointAt(angle: number, radius: number) {
  const radians = angle * Math.PI / 180
  return {
    x: center + radius * Math.sin(radians),
    y: center - radius * Math.cos(radians),
  }
}

const rangePath = computed(() => {
  if (normalizedRange.value === 0 || normalizedRange.value >= 180) return ''

  const start = pointAt(rangeStart.value, rangeRadius)
  const end = pointAt(rangeEnd.value, rangeRadius)
  const largeArc = normalizedRange.value * 2 > 180 ? 1 : 0

  return `M ${center} ${center} L ${start.x} ${start.y} A ${rangeRadius} ${rangeRadius} 0 ${largeArc} 1 ${end.x} ${end.y} Z`
})

function formatAngle(value: number) {
  return `${Number(value.toFixed(1))}°`
}
</script>

<template>
  <section class="rounded-3xl border border-white/10 bg-slate-900/80 p-5 shadow-2xl shadow-black/30 sm:p-8">
    <div class="mx-auto aspect-square w-full max-w-[460px]">
      <svg
        class="h-full w-full drop-shadow-2xl"
        viewBox="0 0 300 300"
        role="img"
        :aria-label="`Hướng ${direction}, bearing ${formatAngle(normalizedBearing)}`"
      >
        <defs>
          <radialGradient id="compass-face" cx="50%" cy="42%" r="58%">
            <stop offset="0%" stop-color="#1e293b" />
            <stop offset="100%" stop-color="#0f172a" />
          </radialGradient>
          <filter id="arrow-shadow" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#020617" flood-opacity="0.65" />
          </filter>
        </defs>

        <circle cx="150" cy="150" r="139" fill="url(#compass-face)" stroke="#475569" stroke-width="2" />
        <circle
          v-if="normalizedRange >= 180"
          cx="150"
          cy="150"
          :r="rangeRadius"
          fill="#38bdf8"
          fill-opacity="0.2"
        />
        <path v-else-if="rangePath" :d="rangePath" fill="#38bdf8" fill-opacity="0.25" stroke="#38bdf8" stroke-opacity="0.65" />

        <g stroke="#64748b">
          <line v-for="angle in 36" :key="angle" x1="150" y1="18" x2="150" :y2="angle % 9 === 0 ? 31 : angle % 3 === 0 ? 26 : 23" :stroke-width="angle % 9 === 0 ? 2.5 : 1" :transform="`rotate(${angle * 10} 150 150)`" />
        </g>

        <g fill="#cbd5e1" font-size="16" font-weight="800" text-anchor="middle">
          <text x="150" y="48" fill="#fb7185">B</text>
          <text x="254" y="156">Đ</text>
          <text x="150" y="265">N</text>
          <text x="46" y="156">T</text>
        </g>

        <g :transform="`rotate(${normalizedBearing} 150 150)`" filter="url(#arrow-shadow)">
          <polygon points="150,40 137,153 150,142 163,153" fill="#fb7185" />
          <polygon points="150,260 137,147 150,158 163,147" fill="#e2e8f0" />
        </g>
        <circle cx="150" cy="150" r="12" fill="#0f172a" stroke="#f8fafc" stroke-width="4" />
        <circle cx="150" cy="150" r="3.5" fill="#38bdf8" />
      </svg>
    </div>

    <div class="mt-5 grid gap-3 text-center sm:grid-cols-3">
      <div class="rounded-2xl bg-slate-800/80 p-3">
        <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Hướng di chuyển</p>
        <p class="mt-1 text-lg font-bold text-sky-300">{{ direction }}</p>
      </div>
      <div class="rounded-2xl bg-slate-800/80 p-3">
        <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Bearing</p>
        <p class="mt-1 text-lg font-bold text-white">{{ formatAngle(normalizedBearing) }}</p>
      </div>
      <div class="rounded-2xl bg-slate-800/80 p-3">
        <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Khoảng hướng</p>
        <p class="mt-1 text-lg font-bold text-white">
          {{ formatAngle(rangeStart) }} – {{ formatAngle(rangeEnd) }}
        </p>
      </div>
    </div>
  </section>
</template>
