<script setup lang="ts">
import { computed, ref } from 'vue'
import BearingCompass from '../features/bearing-compass/components/BearingCompass.vue'

const bearing = ref(90)
const bearingRange = ref(20)

const bearingRangeError = computed(() => {
  if (!Number.isFinite(bearingRange.value)) return 'Hãy nhập một số hợp lệ.'
  if (bearingRange.value < 0 || bearingRange.value > 180) return 'Bearing range phải nằm trong khoảng 0–180°.'
  return ''
})
</script>

<template>
  <main class="min-h-screen bg-[#07111f] px-4 pb-8 pt-24 sm:px-6">
    <div class="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[320px_1fr] lg:items-start">
      <section class="rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-2xl shadow-black/30">
        <p class="text-sm font-bold uppercase tracking-[0.2em] text-sky-400">Công cụ phụ</p>
        <h1 class="mt-2 text-3xl font-black text-white">La bàn hướng di chuyển</h1>
        <p class="mt-3 text-sm leading-6 text-slate-400">
          Nhập góc bearing và biên sai số để xem hướng trung tâm cùng vùng hướng có thể di chuyển.
        </p>

        <div class="mt-7 space-y-5">
          <label class="block">
            <span class="text-sm font-semibold text-slate-200">Bearing (độ)</span>
            <input
              v-model.number="bearing"
              class="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-lg font-bold text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
              type="number"
              step="1"
              placeholder="Ví dụ: 90"
            >
            <span class="mt-1.5 block text-xs text-slate-500">Có thể nhập mọi số; góc sẽ được chuẩn hóa về 0–359°.</span>
          </label>

          <label class="block">
            <span class="text-sm font-semibold text-slate-200">Bearing range (độ)</span>
            <input
              v-model.number="bearingRange"
              class="mt-2 w-full rounded-xl border bg-slate-950 px-4 py-3 text-lg font-bold text-white outline-none transition focus:ring-2"
              :class="bearingRangeError ? 'border-rose-500 focus:border-rose-400 focus:ring-rose-400/20' : 'border-slate-700 focus:border-sky-400 focus:ring-sky-400/20'"
              type="number"
              min="0"
              max="180"
              step="1"
              placeholder="Ví dụ: 20"
            >
            <span v-if="bearingRangeError" class="mt-1.5 block text-xs font-semibold text-rose-400">{{ bearingRangeError }}</span>
            <span v-else class="mt-1.5 block text-xs text-slate-500">Biên sai số được tính đều về hai phía của bearing.</span>
          </label>
        </div>
      </section>

      <BearingCompass :bearing="bearing" :bearing-range="bearingRange" />
    </div>
  </main>
</template>
