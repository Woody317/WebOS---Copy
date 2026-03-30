import { ref, watch, computed } from 'vue'

const ANIMATION_MODE_KEY = 'webos_animation_mode'
const VALID_ANIMATION_MODES = ['off', 'simple', 'on']

const normalizeAnimationMode = (mode) => {
  return VALID_ANIMATION_MODES.includes(mode) ? mode : 'on'
}

const animationMode = ref(normalizeAnimationMode(localStorage.getItem(ANIMATION_MODE_KEY) || 'on'))
let animationWatchBound = false

function applyAnimationMode(mode) {
  const normalized = normalizeAnimationMode(mode)

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-animation-mode', normalized)
  }

  localStorage.setItem(ANIMATION_MODE_KEY, normalized)
}

export function initAnimationMode() {
  const savedMode = normalizeAnimationMode(localStorage.getItem(ANIMATION_MODE_KEY) || 'on')
  animationMode.value = savedMode
  applyAnimationMode(savedMode)

  if (!animationWatchBound) {
    watch(
      () => animationMode.value,
      (newMode) => {
        applyAnimationMode(newMode)
      }
    )
    animationWatchBound = true
  }

  return animationMode
}

export function getAnimationMode() {
  return animationMode.value
}

export function setAnimationMode(mode) {
  animationMode.value = normalizeAnimationMode(mode)
}

export function useAnimationMode() {
  return {
    animationMode,
    isAnimationOff: computed(() => animationMode.value === 'off'),
    isAnimationSimple: computed(() => animationMode.value === 'simple'),
    isAnimationOn: computed(() => animationMode.value === 'on'),
    setAnimationMode,
    getAnimationMode
  }
}
