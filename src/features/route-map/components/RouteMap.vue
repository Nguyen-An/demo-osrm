<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import mapboxgl, { LngLatBounds, type Map as MapboxMap, type Marker } from 'mapbox-gl'
import RoutePlaybackControls from './RoutePlaybackControls.vue'
import { useRoutePlayback } from '../composables/useRoutePlayback'
import type { RouteData } from '../models/route.types'
import { decodeRoutePolyline } from '../utils/decode-polyline'
import { coordinateAtProgress, measureRoute, type RouteCoordinate } from '../utils/route-distance'

const props = defineProps<{ route: RouteData }>()

const mapContainer = ref<HTMLDivElement | null>(null)
const mapError = ref('')
const showRoute = ref(true)
const showMarkers = ref(true)
const showOneWay = ref(true)
let map: MapboxMap | null = null
let markers: Marker[] = []
let playbackMarker: Marker | null = null

const routeCoordinates = computed(() => decodeRoutePolyline(props.route.polyline, props.route.steps))
const playbackCoordinates = computed(() => routeCoordinates.value as RouteCoordinate[])
const routeMeasure = computed(() => measureRoute(playbackCoordinates.value))

function updatePlaybackPosition(progress: number) {
  if (!playbackMarker) return
  playbackMarker.setLngLat(coordinateAtProgress(playbackCoordinates.value, routeMeasure.value, progress))
}

const playback = useRoutePlayback(props.route.total_duration, updatePlaybackPosition)

function segmentKey(start: number[], end: number[]) {
  return [start.join(','), end.join(',')].sort().join('|')
}

const routeSegments = computed(() => {
  const coordinates = routeCoordinates.value as number[][]
  const totals = new Map<string, number>()

  for (let index = 0; index < coordinates.length - 1; index += 1) {
    const key = segmentKey(coordinates[index], coordinates[index + 1])
    totals.set(key, (totals.get(key) ?? 0) + 1)
  }

  const occurrences = new Map<string, number>()
  return coordinates.slice(0, -1).map((start, index) => {
    const end = coordinates[index + 1]
    const key = segmentKey(start, end)
    const occurrence = occurrences.get(key) ?? 0
    const overlapCount = totals.get(key) ?? 1
    occurrences.set(key, occurrence + 1)

    return {
      type: 'Feature' as const,
      properties: {
        overlap: overlapCount > 1,
        occurrence,
        offset: overlapCount > 1 ? (occurrence === 0 ? -5 : 5) : 0,
      },
      geometry: { type: 'LineString' as const, coordinates: [start, end] },
    }
  })
})

const routeLayerIds = [
  'osrm-route-shadow',
  'osrm-route-line',
  'osrm-route-overlap-highlight',
  'osrm-route-arrows',
]

const ONE_WAY_LAYER_ID = 'mapbox-oneway-arrows'

function fitRoute() {
  if (!map || routeCoordinates.value.length === 0) return
  const bounds = new LngLatBounds()
  routeCoordinates.value.forEach((coordinate) => bounds.extend(coordinate))
  map.fitBounds(bounds, { padding: 70, duration: 800, maxZoom: 17 })
}

function addRouteLayer() {
  if (!map) return
  map.addSource('osrm-route', {
    type: 'geojson',
    data: {
      type: 'FeatureCollection',
      features: routeSegments.value,
    },
  })
  map.addSource('osrm-route-direction', {
    type: 'geojson',
    data: {
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: routeCoordinates.value as number[][] },
    },
  })
  map.addLayer({
    id: 'osrm-route-shadow',
    type: 'line',
    source: 'osrm-route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#07111f',
      'line-width': 10,
      'line-opacity': 0.52,
      'line-offset': ['get', 'offset'],
    },
  })
  map.addLayer({
    id: 'osrm-route-line',
    type: 'line',
    source: 'osrm-route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': [
        'case',
        ['all', ['get', 'overlap'], ['==', ['get', 'occurrence'], 1]],
        '#f59e0b',
        '#06b6d4',
      ],
      'line-width': 5,
      'line-offset': ['get', 'offset'],
    },
  })
  map.addLayer({
    id: 'osrm-route-overlap-highlight',
    type: 'line',
    source: 'osrm-route',
    filter: ['==', ['get', 'overlap'], true],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#ffffff',
      'line-width': 1.5,
      'line-opacity': 0.9,
      'line-offset': ['get', 'offset'],
    },
  })
  map.addLayer({
    id: 'osrm-route-arrows',
    type: 'symbol',
    source: 'osrm-route-direction',
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': 75,
      'text-field': '➤',
      'text-size': 17,
      'text-rotation-alignment': 'map',
      'text-keep-upright': false,
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: {
      'text-color': '#ffffff',
      'text-halo-color': '#075985',
      'text-halo-width': 2,
      'text-halo-blur': 0.5,
    },
  })
}

function addOneWayLayer() {
  if (!map) return

  const streetsSourceId = map.getSource('composite') ? 'composite' : 'mapbox-streets-oneway'
  if (streetsSourceId === 'mapbox-streets-oneway' && !map.getSource(streetsSourceId)) {
    map.addSource(streetsSourceId, {
      type: 'vector',
      url: 'mapbox://mapbox.mapbox-streets-v8',
    })
  }

  map.addLayer({
    id: ONE_WAY_LAYER_ID,
    type: 'symbol',
    source: streetsSourceId,
    'source-layer': 'road',
    minzoom: 15,
    filter: ['==', ['get', 'oneway'], 'true'],
    layout: {
      visibility: showOneWay.value ? 'visible' : 'none',
      'symbol-placement': 'line',
      'symbol-spacing': ['interpolate', ['linear'], ['zoom'], 15, 110, 19, 65],
      'text-field': '➜',
      'text-size': ['interpolate', ['linear'], ['zoom'], 15, 12, 19, 16],
      'text-offset': [0, 0.9],
      'text-rotation-alignment': 'map',
      'text-keep-upright': false,
      'text-allow-overlap': false,
      'text-ignore-placement': false,
    },
    paint: {
      'text-color': '#f59e0b',
      'text-halo-color': '#ffffff',
      'text-halo-width': 2,
      'text-halo-blur': 0.5,
    },
  })
}

function addMarkers() {
  if (!map) return
  markers = props.route.steps.map((step, index) => {
    const element = document.createElement('button')
    element.type = 'button'
    element.setAttribute('aria-label', `Điểm ${index + 1}, mã ${step.id}`)
    element.textContent = String(index + 1)
    const endpoint = index === 0 || index === props.route.steps.length - 1
    const color = index === 0 ? '#34d399' : index === props.route.steps.length - 1 ? '#fb7185' : '#334155'
    Object.assign(element.style, {
      width: endpoint ? '34px' : '28px', height: endpoint ? '34px' : '28px', borderRadius: '50%',
      border: '3px solid white', background: color, color: endpoint ? '#07111f' : 'white',
      fontWeight: '800', fontSize: '12px', cursor: 'pointer', boxShadow: '0 4px 14px rgba(7,17,31,.35)',
    })
    const popup = new mapboxgl.Popup({ offset: 18 }).setHTML(
      `<strong>Điểm ${index + 1} · #${step.id}</strong><br><span>${step.latitude.toFixed(6)}, ${step.longitude.toFixed(6)}</span><br><span>${step.distance.toFixed(1)} m · ${step.duration.toFixed(1)} giây</span>`,
    )
    return new mapboxgl.Marker({ element }).setLngLat([step.longitude, step.latitude]).setPopup(popup).addTo(map!)
  })
}

function addPlaybackMarker() {
  if (!map || playbackCoordinates.value.length === 0) return
  const element = document.createElement('div')
  element.className = 'route-playback-marker'
  element.setAttribute('role', 'img')
  element.setAttribute('aria-label', 'Vị trí mô phỏng hiện tại')
  playbackMarker = new mapboxgl.Marker({ element })
    .setLngLat(playbackCoordinates.value[0])
    .addTo(map)
}

watch(showRoute, (visible) => {
  const visibility = visible ? 'visible' : 'none'
  routeLayerIds.forEach((layerId) => {
    if (map?.getLayer(layerId)) map.setLayoutProperty(layerId, 'visibility', visibility)
  })
})

watch(showMarkers, (visible) => markers.forEach((marker) => {
  marker.getElement().style.display = visible ? '' : 'none'
}))

watch(showOneWay, (visible) => {
  if (map?.getLayer(ONE_WAY_LAYER_ID)) {
    map.setLayoutProperty(ONE_WAY_LAYER_ID, 'visibility', visible ? 'visible' : 'none')
  }
})

onMounted(() => {
  const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN
  if (!token) {
    mapError.value = 'Thiếu VITE_MAPBOX_ACCESS_TOKEN trong file .env.local.'
    return
  }
  if (!mapContainer.value) return

  try {
    mapboxgl.accessToken = token
    map = new mapboxgl.Map({
      container: mapContainer.value,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: routeCoordinates.value[0],
      zoom: 14,
      attributionControl: false,
    })
    map.addControl(new mapboxgl.NavigationControl(), 'bottom-right')
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-left')
    map.on('load', () => {
      map?.resize()
      addRouteLayer()
      addOneWayLayer()
      addMarkers()
      addPlaybackMarker()
      fitRoute()
    })
    map.on('error', (event) => {
      if (!map?.loaded()) mapError.value = event.error?.message || 'Không thể tải bản đồ Mapbox.'
    })
  } catch (error) {
    mapError.value = error instanceof Error ? error.message : 'Không thể khởi tạo bản đồ.'
  }
})

onBeforeUnmount(() => {
  markers.forEach((marker) => marker.remove())
  playbackMarker?.remove()
  map?.remove()
})
</script>

<template>
  <section class="relative min-h-[62vh] flex-1 overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-2xl shadow-black/20 lg:min-h-0">
    <div ref="mapContainer" class="route-map-canvas"></div>

    <div class="absolute left-3 right-3 top-3 z-10 flex flex-wrap items-center gap-2 sm:left-4 sm:right-auto sm:top-4">
      <div class="flex items-center gap-1 rounded-xl border border-white/60 bg-white/90 p-1 text-sm text-slate-700 shadow-lg backdrop-blur">
        <button class="rounded-lg px-3 py-2 font-semibold transition hover:bg-slate-100" type="button" @click="fitRoute">Căn tuyến</button>
        <button class="rounded-lg px-3 py-2 font-semibold transition" :class="showRoute ? 'bg-cyan-100 text-cyan-800' : 'hover:bg-slate-100'" type="button" @click="showRoute = !showRoute">Đường đi</button>
        <button class="rounded-lg px-3 py-2 font-semibold transition" :class="showMarkers ? 'bg-cyan-100 text-cyan-800' : 'hover:bg-slate-100'" type="button" @click="showMarkers = !showMarkers">Điểm</button>
        <button class="rounded-lg px-3 py-2 font-semibold transition" :class="showOneWay ? 'bg-amber-100 text-amber-800' : 'hover:bg-slate-100'" type="button" @click="showOneWay = !showOneWay">Một chiều</button>
      </div>
    </div>

    <div class="absolute left-3 right-3 top-17 z-10 sm:left-4 sm:right-auto">
      <RoutePlaybackControls
        :is-playing="playback.isPlaying.value"
        :is-complete="playback.isComplete.value"
        :progress="playback.progress.value"
        :speed="playback.speed.value"
        @toggle="playback.toggle"
        @reset="playback.reset"
        @speed="playback.cycleSpeed"
      />
    </div>

    <div class="absolute bottom-8 left-3 z-10 flex items-center gap-3 rounded-lg border border-white/70 bg-white/90 px-3 py-2 text-xs font-medium text-slate-700 shadow-lg backdrop-blur sm:left-4">
      <span class="flex items-center gap-1.5"><i class="h-1 w-6 rounded-full bg-cyan-500"></i>Lượt đi</span>
      <span class="flex items-center gap-1.5"><i class="h-1 w-6 rounded-full bg-amber-500"></i>Lượt trùng</span>
      <span class="flex items-center gap-1 text-sky-700"><b class="text-base leading-none">➤</b>Hướng đi</span>
      <span v-if="showOneWay" class="flex items-center gap-1 text-amber-700"><b class="text-base leading-none">➜</b>Đường một chiều</span>
    </div>

    <div v-if="mapError" class="absolute inset-0 z-20 grid place-items-center bg-[#07111f] p-6 text-center">
      <div class="max-w-md rounded-2xl border border-rose-400/20 bg-rose-400/10 p-6">
        <p class="font-bold text-rose-300">Không tải được bản đồ</p>
        <p class="mt-2 text-sm leading-6 text-slate-300">{{ mapError }}</p>
      </div>
    </div>
  </section>
</template>
