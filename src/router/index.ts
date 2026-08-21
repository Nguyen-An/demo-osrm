import { createRouter, createWebHistory } from 'vue-router'
import MapboxRoutePage from '../pages/MapboxRoutePage.vue'
import OpenStreetMapRoutePage from '../pages/OpenStreetMapRoutePage.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'mapbox', component: MapboxRoutePage },
    { path: '/OpenStreetMap', name: 'open-street-map', component: OpenStreetMapRoutePage },
  ],
})
