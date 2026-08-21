<script setup lang="ts">
import OpenStreetMapRouteMap from '../features/openstreet-map/components/OpenStreetMapRouteMap.vue'
import RouteSummary from '../features/route-map/components/RouteSummary.vue'
import { routeData } from '../features/route-map/services/route-data'
</script>

<template>
  <main class="min-h-screen bg-[#07111f] p-3 sm:p-5 lg:p-6">
    <div class="mx-auto flex min-h-[calc(100vh-1.5rem)] max-w-[1600px] flex-col gap-3 sm:min-h-[calc(100vh-2.5rem)] lg:flex-row lg:gap-5">
      <RouteSummary :route="routeData" provider="OpenStreetMap" />
      <OpenStreetMapRouteMap :route="routeData" />
    </div>
  </main>
</template>
