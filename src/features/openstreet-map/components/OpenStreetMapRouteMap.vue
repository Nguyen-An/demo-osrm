<script setup lang="ts">
import L, { type CircleMarker, type LayerGroup, type Map as LeafletMap, type Polyline } from 'leaflet'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import RoutePlaybackControls from '../../route-map/components/RoutePlaybackControls.vue'
import { useRoutePlayback } from '../../route-map/composables/useRoutePlayback'
import type { RouteData } from '../../route-map/models/route.types'
import { decodeRoutePolyline } from '../../route-map/utils/decode-polyline'
import { coordinateAtProgress, measureRoute, type RouteCoordinate } from '../../route-map/utils/route-distance'
import type { TrafficSignal } from '../../traffic-signals/models/traffic-signal.types'
import { fetchTrafficSignals } from '../../traffic-signals/services/traffic-signals'
import { createTrafficSignalPopup } from '../../traffic-signals/utils/traffic-signal-popup'
import type { OneWayRoad } from '../models/overpass.types'
import { fetchOneWayRoads } from '../services/openstreet-oneway'

const props = defineProps<{ route: RouteData }>()

const mapContainer = ref<HTMLDivElement | null>(null)
const mapError = ref('')
const showRoute = ref(true)
const showMarkers = ref(true)
const showOneWay = ref(true)
const showTrafficSignals = ref(true)
const isLoadingOneWay = ref(false)
const isLoadingTrafficSignals = ref(false)
const oneWayError = ref('')
const trafficSignalsError = ref('')
let map: LeafletMap | null = null
let routeGroup: LayerGroup | null = null
let markerGroup: LayerGroup | null = null
let oneWayGroup: LayerGroup | null = null
let trafficSignalsGroup: LayerGroup | null = null
let routeLine: Polyline | null = null
let playbackMarker: CircleMarker | null = null
let oneWayRoads: OneWayRoad[] = []
let oneWayRequest: AbortController | null = null
let trafficSignalsRequest: AbortController | null = null
const trafficSignals = ref<TrafficSignal[]>([])

const MIN_ONE_WAY_ZOOM = 15
const MAX_ONE_WAY_ARROWS = 600

const routeCoordinates = computed(() => decodeRoutePolyline(props.route.polyline, props.route.steps))
const routeMeasure = computed(() => measureRoute(routeCoordinates.value))
const routeLatLngs = computed(() => routeCoordinates.value.map(([longitude, latitude]) => L.latLng(latitude, longitude)))

function segmentKey(start: RouteCoordinate, end: RouteCoordinate) {
  return [start.join(','), end.join(',')].sort().join('|')
}

function repeatedSegments() {
  const counts = new Map<string, number>()
  for (let index = 0; index < routeCoordinates.value.length - 1; index += 1) {
    const key = segmentKey(routeCoordinates.value[index], routeCoordinates.value[index + 1])
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return routeCoordinates.value.slice(0, -1).flatMap((start, index) => {
    const end = routeCoordinates.value[index + 1]
    return (counts.get(segmentKey(start, end)) ?? 0) > 1 ? [[start, end]] : []
  })
}

function bearing(start: RouteCoordinate, end: RouteCoordinate) {
  const startLatitude = (start[1] * Math.PI) / 180
  const endLatitude = (end[1] * Math.PI) / 180
  const longitudeDelta = ((end[0] - start[0]) * Math.PI) / 180
  const y = Math.sin(longitudeDelta) * Math.cos(endLatitude)
  const x = Math.cos(startLatitude) * Math.sin(endLatitude) -
    Math.sin(startLatitude) * Math.cos(endLatitude) * Math.cos(longitudeDelta)
  return (Math.atan2(y, x) * 180) / Math.PI
}

function addDirectionArrows(group: LayerGroup) {
  const arrowCount = Math.min(140, Math.max(8, Math.floor(routeMeasure.value.totalDistance / 100)))
  for (let index = 1; index < arrowCount; index += 1) {
    const progress = index / arrowCount
    const coordinate = coordinateAtProgress(routeCoordinates.value, routeMeasure.value, progress)
    const nextCoordinate = coordinateAtProgress(routeCoordinates.value, routeMeasure.value, Math.min(progress + 0.0005, 1))
    const rotation = bearing(coordinate, nextCoordinate) - 90
    L.marker([coordinate[1], coordinate[0]], {
      interactive: false,
      icon: L.divIcon({
        className: 'osm-direction-icon',
        html: `<span style="transform:rotate(${rotation}deg)">➤</span>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      }),
    }).addTo(group)
  }
}

function oneWayArrowSpacing() {
  const zoom = map?.getZoom() ?? MIN_ONE_WAY_ZOOM
  if (zoom >= 19) return 35
  if (zoom >= 17) return 55
  return 85
}

function renderOneWayArrows() {
  if (!map || !oneWayGroup) return
  oneWayGroup.clearLayers()
  if (map.getZoom() < MIN_ONE_WAY_ZOOM) return

  const spacing = oneWayArrowSpacing()
  let arrowTotal = 0

  for (const road of oneWayRoads) {
    if (arrowTotal >= MAX_ONE_WAY_ARROWS) break
    const roadMeasure = measureRoute(road.coordinates)
    if (roadMeasure.totalDistance < 12) continue

    const arrowCount = Math.max(1, Math.floor(roadMeasure.totalDistance / spacing))
    for (let index = 0; index < arrowCount && arrowTotal < MAX_ONE_WAY_ARROWS; index += 1) {
      const progress = (index + 0.5) / arrowCount
      const coordinate = coordinateAtProgress(road.coordinates, roadMeasure, progress)
      const lookAhead = Math.min(progress + Math.min(5 / roadMeasure.totalDistance, 0.03), 1)
      const nextCoordinate = coordinateAtProgress(road.coordinates, roadMeasure, lookAhead)
      const rotation = bearing(coordinate, nextCoordinate) - 90

      L.marker([coordinate[1], coordinate[0]], {
        interactive: false,
        pane: 'oneWayPane',
        icon: L.divIcon({
          className: 'osm-oneway-icon',
          html: `<span style="transform:rotate(${rotation}deg)">➜</span>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        }),
      }).addTo(oneWayGroup)
      arrowTotal += 1
    }
  }
}

function syncOneWayVisibility() {
  if (!map || !oneWayGroup) return
  const shouldShow = showOneWay.value && map.getZoom() >= MIN_ONE_WAY_ZOOM
  if (shouldShow) {
    if (!map.hasLayer(oneWayGroup)) oneWayGroup.addTo(map)
  } else if (map.hasLayer(oneWayGroup)) {
    oneWayGroup.removeFrom(map)
  }
}

function handleZoomEnd() {
  renderOneWayArrows()
  syncOneWayVisibility()
}

async function loadOneWayRoads() {
  isLoadingOneWay.value = true
  oneWayError.value = ''
  oneWayRequest = new AbortController()

  try {
    oneWayRoads = await fetchOneWayRoads(routeCoordinates.value, oneWayRequest.signal)
    renderOneWayArrows()
    syncOneWayVisibility()
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return
    oneWayError.value = error instanceof Error ? error.message : 'Không thể tải dữ liệu một chiều.'
  } finally {
    isLoadingOneWay.value = false
  }
}

function addRoute() {
  if (!map) return
  routeGroup = L.layerGroup().addTo(map)
  routeLine = L.polyline(routeLatLngs.value, {
    color: '#07111f', weight: 10, opacity: 0.55, lineCap: 'round', lineJoin: 'round',
  }).addTo(routeGroup)
  L.polyline(routeLatLngs.value, {
    color: '#06b6d4', weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round',
  }).addTo(routeGroup)

  repeatedSegments().forEach(([start, end]) => {
    L.polyline([[start[1], start[0]], [end[1], end[0]]], {
      color: '#f59e0b', weight: 4, opacity: 1, dashArray: '7 6', lineCap: 'round',
    }).addTo(routeGroup!)
  })
  addDirectionArrows(routeGroup)
}

function markerIcon(index: number) {
  const lastIndex = props.route.steps.length - 1
  const className = index === 0 ? 'is-start' : index === lastIndex ? 'is-end' : ''
  return L.divIcon({
    className: 'osm-step-icon',
    html: `<span class="${className}">${index + 1}</span>`,
    iconSize: index === 0 || index === lastIndex ? [34, 34] : [28, 28],
    iconAnchor: index === 0 || index === lastIndex ? [17, 17] : [14, 14],
  })
}

function addStepMarkers() {
  if (!map) return
  markerGroup = L.layerGroup().addTo(map)
  props.route.steps.forEach((step, index) => {
    L.marker([step.latitude, step.longitude], {
      icon: markerIcon(index),
      keyboard: true,
      title: `Điểm ${index + 1}, mã ${step.id}`,
    })
      .bindPopup(`<strong>Điểm ${index + 1} · #${step.id}</strong><br>${step.latitude.toFixed(6)}, ${step.longitude.toFixed(6)}<br>${step.distance.toFixed(1)} m · ${step.duration.toFixed(1)} giây`)
      .addTo(markerGroup!)
  })
}

function trafficSignalIcon(source: string) {
  return L.divIcon({
    className: 'osm-traffic-signal-icon',
    html: `<span class="${source === 'jartic' ? 'is-jartic' : ''}"></span>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  })
}

function addTrafficSignals() {
  if (!map || trafficSignals.value.length === 0) return
  trafficSignalsGroup = L.layerGroup()
  trafficSignals.value.forEach((signal) => {
    L.marker([signal.lat, signal.lng], {
      icon: trafficSignalIcon(signal.source),
      keyboard: true,
      title: `Đèn tín hiệu ${signal.id}`,
      pane: 'trafficSignalsPane',
    })
      .bindPopup(createTrafficSignalPopup(signal))
      .addTo(trafficSignalsGroup!)
  })
  if (showTrafficSignals.value) trafficSignalsGroup.addTo(map)
}

function fitTrafficSignals() {
  if (!map || trafficSignals.value.length === 0) return
  map.stop()
  const bounds = L.latLngBounds(trafficSignals.value.map(({ lat, lng }) => [lat, lng]))
  map.fitBounds(bounds, { padding: [55, 55], maxZoom: 17 })
}

async function loadTrafficSignals() {
  isLoadingTrafficSignals.value = true
  trafficSignalsError.value = ''
  trafficSignalsRequest = new AbortController()

  try {
    const response = await fetchTrafficSignals(trafficSignalsRequest.signal)
    trafficSignals.value = response.signals
    addTrafficSignals()
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return
    trafficSignalsError.value = error instanceof Error ? error.message : 'Không thể tải đèn tín hiệu.'
  } finally {
    isLoadingTrafficSignals.value = false
  }
}

function updatePlaybackPosition(progress: number) {
  const [longitude, latitude] = coordinateAtProgress(routeCoordinates.value, routeMeasure.value, progress)
  playbackMarker?.setLatLng([latitude, longitude])
}

const playback = useRoutePlayback(props.route.total_duration, updatePlaybackPosition)

function addPlaybackMarker() {
  if (!map || routeCoordinates.value.length === 0) return
  const [longitude, latitude] = routeCoordinates.value[0]
  playbackMarker = L.circleMarker([latitude, longitude], {
    radius: 9, color: '#ffffff', weight: 4, fillColor: '#ef4444', fillOpacity: 1,
    className: 'osm-playback-marker', interactive: false,
  }).addTo(map)
}

function fitRoute() {
  if (!map || !routeLine) return
  map.fitBounds(routeLine.getBounds(), { padding: [55, 55], maxZoom: 17 })
}

watch(showRoute, (visible) => {
  if (!map || !routeGroup) return
  if (visible) routeGroup.addTo(map)
  else routeGroup.removeFrom(map)
})

watch(showMarkers, (visible) => {
  if (!map || !markerGroup) return
  if (visible) markerGroup.addTo(map)
  else markerGroup.removeFrom(map)
})

watch(showOneWay, syncOneWayVisibility)

watch(showTrafficSignals, (visible) => {
  if (!map || !trafficSignalsGroup) return
  if (visible) trafficSignalsGroup.addTo(map)
  else trafficSignalsGroup.removeFrom(map)
})

onMounted(() => {
  if (!mapContainer.value || routeCoordinates.value.length === 0) {
    mapError.value = 'Không có tọa độ hợp lệ để hiển thị.'
    return
  }

  try {
    const [longitude, latitude] = routeCoordinates.value[0]
    map = L.map(mapContainer.value, { zoomControl: false }).setView([latitude, longitude], 14)
    const oneWayPane = map.createPane('oneWayPane')
    oneWayPane.style.zIndex = '440'
    oneWayPane.style.pointerEvents = 'none'
    oneWayGroup = L.layerGroup()
    const trafficSignalsPane = map.createPane('trafficSignalsPane')
    trafficSignalsPane.style.zIndex = '460'
    map.on('zoomend', handleZoomEnd)
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxNativeZoom: 18,
      maxZoom: 21,
      keepBuffer: 2,
      updateWhenZooming: false,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)
    addRoute()
    addStepMarkers()
    addPlaybackMarker()
    fitRoute()
    void loadTrafficSignals()
    void loadOneWayRoads()
    requestAnimationFrame(() => map?.invalidateSize())
  } catch (error) {
    mapError.value = error instanceof Error ? error.message : 'Không thể khởi tạo OpenStreetMap.'
  }
})

onBeforeUnmount(() => {
  trafficSignalsRequest?.abort()
  oneWayRequest?.abort()
  map?.off('zoomend', handleZoomEnd)
  map?.remove()
  map = null
})
</script>

<template>
  <section class="relative min-h-[62vh] flex-1 overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-2xl shadow-black/20 lg:min-h-0">
    <div ref="mapContainer" class="openstreet-map-canvas"></div>

    <div class="absolute left-3 right-3 top-3 z-[1000] flex flex-wrap items-center gap-2 sm:left-4 sm:right-auto sm:top-4">
      <div class="flex items-center gap-1 rounded-xl border border-white/60 bg-white/95 p-1 text-sm text-slate-700 shadow-lg backdrop-blur">
        <button class="rounded-lg px-3 py-2 font-semibold transition hover:bg-slate-100" type="button" @click="fitRoute">Căn tuyến</button>
        <button class="rounded-lg px-3 py-2 font-semibold transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50" type="button" :disabled="trafficSignals.length === 0" @click="fitTrafficSignals">Căn đèn</button>
        <button class="rounded-lg px-3 py-2 font-semibold transition" :class="showRoute ? 'bg-cyan-100 text-cyan-800' : 'hover:bg-slate-100'" type="button" @click="showRoute = !showRoute">Đường đi</button>
        <button class="rounded-lg px-3 py-2 font-semibold transition" :class="showMarkers ? 'bg-cyan-100 text-cyan-800' : 'hover:bg-slate-100'" type="button" @click="showMarkers = !showMarkers">Điểm</button>
        <button
          class="rounded-lg px-3 py-2 font-semibold transition"
          :class="showOneWay ? 'bg-amber-100 text-amber-800' : 'hover:bg-slate-100'"
          type="button"
          :title="oneWayError || 'Hiển thị đường một chiều từ OpenStreetMap ở zoom 15+'"
          @click="showOneWay = !showOneWay"
        >
          {{ isLoadingOneWay ? 'Một chiều…' : 'Một chiều' }}
        </button>
        <button
          class="rounded-lg px-3 py-2 font-semibold transition"
          :class="showTrafficSignals ? 'bg-rose-100 text-rose-800' : 'hover:bg-slate-100'"
          type="button"
          @click="showTrafficSignals = !showTrafficSignals"
        >
          {{ isLoadingTrafficSignals ? 'Đèn…' : `Đèn tín hiệu (${trafficSignals.length})` }}
        </button>
      </div>
    </div>

    <div class="absolute left-3 right-3 top-17 z-[1000] sm:left-4 sm:right-auto">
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

    <div class="absolute bottom-8 left-3 z-[1000] flex items-center gap-3 rounded-lg border border-white/70 bg-white/95 px-3 py-2 text-xs font-medium text-slate-700 shadow-lg backdrop-blur sm:left-4">
      <span class="flex items-center gap-1.5"><i class="h-1 w-6 rounded-full bg-cyan-500"></i>Lượt đi</span>
      <span class="flex items-center gap-1.5"><i class="h-1 w-6 border-t-2 border-dashed border-amber-500"></i>Đoạn đi trùng</span>
      <span class="flex items-center gap-1 text-sky-700"><b class="text-base leading-none">➤</b>Hướng đi</span>
      <span v-if="showOneWay" class="flex items-center gap-1 text-amber-700"><b class="text-base leading-none">➜</b>Một chiều (OSM)</span>
      <span v-if="showTrafficSignals" class="flex items-center gap-1 text-rose-700"><i class="h-3 w-3 rounded-full border-2 border-white bg-rose-500 shadow"></i>Đèn tín hiệu</span>
    </div>

    <div v-if="trafficSignalsError" class="absolute bottom-20 left-3 z-[1000] max-w-sm rounded-lg border border-amber-300 bg-amber-50/95 px-3 py-2 text-xs font-medium text-amber-800 shadow-lg sm:left-4">
      {{ trafficSignalsError }}
    </div>

    <div v-if="oneWayError" class="absolute bottom-20 left-3 z-[1000] max-w-sm rounded-lg border border-amber-300 bg-amber-50/95 px-3 py-2 text-xs font-medium text-amber-800 shadow-lg sm:left-4">
      Không tải được lớp một chiều. Bản đồ và tuyến vẫn hoạt động bình thường.
    </div>

    <div v-if="mapError" class="absolute inset-0 z-[1100] grid place-items-center bg-[#07111f] p-6 text-center">
      <div class="max-w-md rounded-2xl border border-rose-400/20 bg-rose-400/10 p-6">
        <p class="font-bold text-rose-300">Không tải được bản đồ</p>
        <p class="mt-2 text-sm leading-6 text-slate-300">{{ mapError }}</p>
      </div>
    </div>
  </section>
</template>
