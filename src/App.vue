<template>
  <nav class="fixed right-5 top-5 z-[2000] flex rounded-xl border border-white/70 bg-white/95 p-1 text-sm font-semibold text-slate-600 shadow-lg backdrop-blur">
    <RouterLink class="rounded-lg px-3 py-2 transition hover:bg-slate-100" active-class="bg-sky-100 text-sky-800" exact-active-class="bg-sky-100 text-sky-800" to="/">
      Mapbox
    </RouterLink>
    <RouterLink class="rounded-lg px-3 py-2 transition hover:bg-slate-100" active-class="bg-emerald-100 text-emerald-800" to="/OpenStreetMap">
      OpenStreetMap
    </RouterLink>
    <RouterLink class="rounded-lg px-3 py-2 transition hover:bg-slate-100" active-class="bg-violet-100 text-violet-800" to="/BearingCompass">
      La bàn
    </RouterLink>
  </nav>
  <RouterView />
</template>
