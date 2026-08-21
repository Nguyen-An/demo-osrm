import { computed, onBeforeUnmount, ref } from 'vue'

const SPEEDS = [0.5, 1, 2, 4, 5, 10, 15, 20] as const

export function useRoutePlayback(durationSeconds: number, onProgress: (progress: number) => void) {
  const progress = ref(0)
  const speed = ref<number>(1)
  const isPlaying = ref(false)
  let animationFrame: number | null = null
  let previousTimestamp: number | null = null

  const isComplete = computed(() => progress.value >= 1)

  function stopFrame() {
    if (animationFrame !== null) cancelAnimationFrame(animationFrame)
    animationFrame = null
    previousTimestamp = null
  }

  function animate(timestamp: number) {
    if (!isPlaying.value) return
    if (previousTimestamp === null) previousTimestamp = timestamp

    const elapsedSeconds = (timestamp - previousTimestamp) / 1000
    previousTimestamp = timestamp
    const safeDuration = Math.max(durationSeconds, 1)
    progress.value = Math.min(progress.value + (elapsedSeconds * speed.value) / safeDuration, 1)
    onProgress(progress.value)

    if (progress.value >= 1) {
      isPlaying.value = false
      stopFrame()
      return
    }

    animationFrame = requestAnimationFrame(animate)
  }

  function play() {
    if (isComplete.value) {
      progress.value = 0
      onProgress(0)
    }
    if (isPlaying.value) return
    isPlaying.value = true
    animationFrame = requestAnimationFrame(animate)
  }

  function pause() {
    isPlaying.value = false
    stopFrame()
  }

  function toggle() {
    if (isPlaying.value) pause()
    else play()
  }

  function reset() {
    pause()
    progress.value = 0
    onProgress(0)
  }

  function cycleSpeed() {
    const currentIndex = SPEEDS.indexOf(speed.value as (typeof SPEEDS)[number])
    speed.value = SPEEDS[(currentIndex + 1) % SPEEDS.length]
  }

  onBeforeUnmount(stopFrame)

  return { progress, speed, isPlaying, isComplete, toggle, reset, cycleSpeed }
}
