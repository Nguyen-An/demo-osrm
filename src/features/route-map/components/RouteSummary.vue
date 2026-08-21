<script setup lang="ts">
import type { RouteData } from '../models/route.types'

withDefaults(defineProps<{ route: RouteData; provider?: string }>(), {
  provider: 'Mapbox',
})

const formatDistance = (metres: number) =>
  metres >= 1000 ? `${(metres / 1000).toFixed(2)} km` : `${metres.toFixed(1)} m`

const formatDuration = (seconds: number) => {
  if (seconds < 60) return `${seconds.toFixed(1)} giây`
  return `${Math.floor(seconds / 60)} phút ${Math.round(seconds % 60)} giây`
}
</script>

<template>
  <aside class="flex shrink-0 flex-col rounded-2xl border border-white/10 bg-[#0d1b2d] p-5 shadow-2xl shadow-black/20 lg:w-80 xl:w-96">
    <div class="mb-7">
      <div class="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">
        <span class="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#67e8f9]"></span>
        Route inspector
      </div>
      <h1 class="text-2xl font-bold tracking-tight text-white">Tuyến đường OSRM</h1>
      <p class="mt-2 text-sm leading-6 text-slate-400">Kiểm tra polyline và các điểm backend trả về trực tiếp trên {{ provider }}.</p>
    </div>

    <div class="grid grid-cols-2 gap-3">
      <div class="rounded-xl border border-white/8 bg-white/[0.04] p-4">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Quãng đường</p>
        <p class="mt-2 text-lg font-bold text-white">{{ formatDistance(route.total_distance) }}</p>
      </div>
      <div class="rounded-xl border border-white/8 bg-white/[0.04] p-4">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Thời gian</p>
        <p class="mt-2 text-lg font-bold text-white">{{ formatDuration(route.total_duration) }}</p>
      </div>
      <div class="rounded-xl border border-white/8 bg-white/[0.04] p-4">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Điểm đi qua</p>
        <p class="mt-2 text-lg font-bold text-white">{{ route.steps.length }}</p>
      </div>
      <div class="rounded-xl border border-white/8 bg-white/[0.04] p-4">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Cảnh báo</p>
        <p class="mt-2 text-lg font-bold" :class="route.warning_points.length ? 'text-amber-300' : 'text-emerald-300'">
          {{ route.warning_points.length }}
        </p>
      </div>
    </div>

    <div class="mt-7 flex-1">
      <p class="mb-3 text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Thứ tự điểm</p>
      <ol class="space-y-1.5">
        <li v-for="(step, index) in route.steps" :key="step.id" class="flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-slate-300 hover:bg-white/[0.04]">
          <span class="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold"
            :class="index === 0 ? 'bg-emerald-400 text-emerald-950' : index === route.steps.length - 1 ? 'bg-rose-400 text-rose-950' : 'bg-slate-700 text-slate-200'">
            {{ index + 1 }}
          </span>
          <span class="font-medium">Điểm #{{ step.id }}</span>
          <span class="ml-auto text-xs tabular-nums text-slate-500">{{ step.distance.toFixed(1) }} m</span>
        </li>
      </ol>
    </div>

    <div class="mt-5 flex items-center gap-4 border-t border-white/8 pt-4 text-xs text-slate-500">
      <span class="flex items-center gap-1.5"><i class="h-2 w-2 rounded-full bg-emerald-400"></i>Bắt đầu</span>
      <span class="flex items-center gap-1.5"><i class="h-2 w-2 rounded-full bg-rose-400"></i>Kết thúc</span>
    </div>
  </aside>
</template>
