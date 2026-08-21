<script setup lang="ts">
defineProps<{
  isPlaying: boolean
  isComplete: boolean
  progress: number
  speed: number
}>()

defineEmits<{
  toggle: []
  reset: []
  speed: []
}>()
</script>

<template>
  <div class="w-full rounded-xl border border-white/70 bg-white/95 p-2.5 text-slate-700 shadow-lg backdrop-blur sm:w-auto sm:min-w-80">
    <div class="flex items-center gap-2">
      <button
        class="grid h-9 min-w-24 place-items-center rounded-lg bg-rose-500 px-3 text-sm font-bold text-white transition hover:bg-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
        type="button"
        :aria-label="isPlaying ? 'Tạm dừng mô phỏng' : 'Phát mô phỏng'"
        @click="$emit('toggle')"
      >
        {{ isPlaying ? '❚❚ Tạm dừng' : isComplete ? '▶ Chạy lại' : '▶ Phát' }}
      </button>
      <button
        class="h-9 rounded-lg border border-slate-200 px-3 text-sm font-semibold transition hover:bg-slate-100"
        type="button"
        aria-label="Đưa mô phỏng về điểm đầu"
        @click="$emit('reset')"
      >
        ↺ Về đầu
      </button>
      <button
        class="ml-auto h-9 min-w-14 rounded-lg bg-sky-100 px-3 text-sm font-bold text-sky-800 transition hover:bg-sky-200"
        type="button"
        aria-label="Thay đổi tốc độ mô phỏng"
        title="Bấm để đổi tốc độ"
        @click="$emit('speed')"
      >
        {{ speed }}×
      </button>
    </div>
    <div class="mt-2 flex items-center gap-2">
      <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Tiến trình mô phỏng" :aria-valuenow="Math.round(progress * 100)" aria-valuemin="0" aria-valuemax="100">
        <div class="h-full rounded-full bg-rose-500 transition-[width] duration-75" :style="{ width: `${progress * 100}%` }"></div>
      </div>
      <span class="w-9 text-right text-xs font-bold tabular-nums text-slate-500">{{ Math.round(progress * 100) }}%</span>
    </div>
  </div>
</template>
