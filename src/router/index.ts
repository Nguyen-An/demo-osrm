import { createRouter, createWebHistory } from 'vue-router'
import MapboxRoutePage from '../pages/MapboxRoutePage.vue'
import OpenStreetMapRoutePage from '../pages/OpenStreetMapRoutePage.vue'
import BearingCompassPage from '../pages/BearingCompassPage.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'mapbox', component: MapboxRoutePage },
    { path: '/OpenStreetMap', name: 'open-street-map', component: OpenStreetMapRoutePage },
    { path: '/BearingCompass', name: 'bearing-compass', component: BearingCompassPage },
  ],
})
