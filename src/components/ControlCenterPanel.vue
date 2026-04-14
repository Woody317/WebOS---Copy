<template>
  <Transition name="cc-shell-fade">
    <div v-if="modelValue" class="cc-overlay" @click.self="closePanel">
      <section class="control-center-shell" :class="themeModeClass" aria-label="控制中心">
        <main class="control-center" aria-label="macOS 控制中心复刻">
          <section class="top-grid reveal" style="--d: 70ms">
            <div class="tile connectivity">
              <button
                class="switch-row"
                :class="{ active: wifiEnabled }"
                :disabled="!wifiAvailable"
                data-name="Wi-Fi"
                @click="toggleWifi"
              >
                <span class="icon-wrap" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M5 12.55a11 11 0 0 1 14.08 0" />
                    <path d="M8.5 16a6 6 0 0 1 7 0" />
                    <path d="M12 20h.01" />
                    <circle cx="12" cy="20" r="1" fill="currentColor" stroke="none" />
                  </svg>
                </span>
                <span class="meta">
                  <strong>Wi-Fi</strong>
                  <small>{{ wifiSubLabel }}</small>
                </span>
              </button>

              <button
                class="switch-row"
                :class="{ active: bluetoothEnabled }"
                :disabled="!bluetoothAvailable"
                data-name="Bluetooth"
                @click="toggleBluetooth"
              >
                <span class="icon-wrap" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M8 7l8 10-4 3V4l4 3-8 10" />
                  </svg>
                </span>
                <span class="meta">
                  <strong>Bluetooth</strong>
                  <small>{{ bluetoothSubLabel }}</small>
                </span>
              </button>

              <button
                class="switch-row"
                :class="{ active: hotspotEnabled }"
                :disabled="!hotspotAvailable"
                data-name="热点"
                @click="toggleHotspot"
              >
                <span class="icon-wrap" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M8 12a4 4 0 0 1 4-4" />
                    <path d="M12 8a4 4 0 0 1 4 4" />
                    <path d="M4 12a8 8 0 0 1 8-8" />
                    <path d="M20 12a8 8 0 0 0-8-8" />
                    <path d="M12 20a4 4 0 0 1-4-4" />
                    <path d="M12 20a4 4 0 0 0 4-4" />
                  </svg>
                </span>
                <span class="meta">
                  <strong>热点</strong>
                  <small>{{ hotspotEnabled ? '打开' : '关闭' }}</small>
                </span>
              </button>
            </div>

            <div class="right-stack">
              <button class="tile focus-tile" :class="{ active: focusEnabled }" @click="triggerFocusAssistant">
                <span class="icon-wrap" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" fill="currentColor" stroke="none" />
                  </svg>
                </span>
                <span class="label">专注助手</span>
              </button>

              <div class="mini-grid">
                <button class="tile mini-tile" :class="{ active: stageManagerEnabled }" @click="triggerStageManager">
                  <span class="icon-wrap" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <rect x="3" y="4" width="8" height="7" rx="1.5" />
                      <rect x="13" y="4" width="8" height="16" rx="1.5" />
                      <rect x="3" y="13" width="8" height="7" rx="1.5" />
                    </svg>
                  </span>
                  <span class="mini-label">台前调度</span>
                </button>

                <button class="tile mini-tile" :class="{ active: projectionEnabled }" @click="triggerProjection">
                  <span class="icon-wrap" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <rect x="3" y="6" width="14" height="10" rx="2" />
                      <path d="M17 9h3v8h-3" />
                    </svg>
                  </span>
                  <span class="mini-label">投影</span>
                </button>
              </div>
            </div>
          </section>

          <section class="module reveal" style="--d: 130ms">
            <h3>显示器</h3>
            <div class="display-row">
              <button
                class="round-icon display-side-btn"
                :class="{ active: isLightMode }"
                :aria-label="isLightMode ? '切换到深色模式' : '切换到浅色模式'"
                @click="toggleDisplayTheme"
              >
                <svg v-if="isLightMode" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2.5M12 19.5V22M22 12h-2.5M4.5 12H2M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8M19.1 19.1l-1.8-1.8M6.7 6.7 4.9 4.9" />
                </svg>
                <svg v-else viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
                </svg>
              </button>

              <div class="slider-shell">
                <output class="slider-value" for="brightness">{{ brightness }}</output>
                <input
                  id="brightness"
                  type="range"
                  min="0"
                  max="100"
                  :disabled="!brightnessAvailable"
                  :value="brightness"
                  :style="brightnessTrackStyle"
                  @input="onBrightnessInput"
                  @change="commitBrightness"
                />
              </div>

              <button
                class="round-icon display-side-btn hdr-btn"
                :class="{ active: hdrEnabled }"
                :disabled="!hdrAvailable"
                :aria-label="hdrEnabled ? 'HDR 已打开' : 'HDR 已关闭'"
                @click="toggleHdr"
              >
                HDR
              </button>
            </div>
          </section>

          <section class="module reveal" style="--d: 190ms">
            <h3>声音</h3>
            <div class="audio-row">
              <button class="round-icon" aria-label="切换静音" @click="toggleMute">
                <svg viewBox="0 0 24 24">
                  <path d="M11 5L6 9H3v6h3l5 4z" />
                  <path d="M18 9l3 3-3 3" />
                  <path d="M21 9l-3 3 3 3" />
                </svg>
              </button>

              <output class="volume-value" for="volume">{{ volume }}</output>

              <input
                id="volume"
                type="range"
                min="0"
                max="100"
                :disabled="!volumeAvailable"
                :value="volume"
                :style="volumeTrackStyle"
                @input="onVolumeInput"
                @change="commitVolume"
              />

              <button class="round-icon" aria-label="麦克风">
                <svg viewBox="0 0 24 24">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 10a7 7 0 0 0 14 0" />
                  <path d="M12 17v4" />
                </svg>
              </button>
            </div>
          </section>

          <section class="module media reveal" style="--d: 250ms">
            <div class="album" aria-hidden="true"></div>
            <div class="track-title" title="WebOS Remote Media">WebOS Remote Media</div>
            <div class="controls">
              <button class="play-btn" aria-label="上一首" @click="sendMediaCommand('media_prev')">
                <svg viewBox="0 0 24 24">
                  <path d="M6 6v12h2V6zm4 6l8 6V6z" />
                </svg>
              </button>
              <button class="play-btn" aria-label="播放/暂停" @click="sendMediaCommand('media_play_pause')">
                <svg viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </button>
              <button class="play-btn" aria-label="下一首" @click="sendMediaCommand('media_next')">
                <svg viewBox="0 0 24 24">
                  <path d="M18 6v12h-2V6zm-4 6l-8 6V6z" />
                </svg>
              </button>
            </div>
          </section>
        </main>
      </section>
    </div>
  </Transition>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { remoteAPI } from '../api/client.js'
import { useTheme } from '../api/theme.js'
import { notifyError } from '../api/notification.js'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:modelValue'])

const { theme, toggleTheme } = useTheme()

const isLightMode = computed(() => theme.value === 'light')
const themeModeClass = computed(() => (isLightMode.value ? 'light-mode' : 'dark-mode'))

const wifiEnabled = ref(false)
const wifiAvailable = ref(true)
const wifiName = ref('')
const bluetoothEnabled = ref(false)
const bluetoothAvailable = ref(true)
const bluetoothName = ref('')
const hotspotEnabled = ref(false)
const hotspotAvailable = ref(true)
const hdrEnabled = ref(false)
const hdrAvailable = ref(true)
const focusEnabled = ref(false)
const stageManagerEnabled = ref(false)
const projectionEnabled = ref(false)
const brightness = ref(44)
const brightnessAvailable = ref(true)
const volume = ref(42)
const volumeAvailable = ref(true)
const lastVolumeBeforeMute = ref(42)

let brightnessTimer = null
let volumeTimer = null

const closePanel = () => {
  emit('update:modelValue', false)
}

const normalizePercent = (value, fallback = 50) => {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.max(0, Math.min(100, Math.round(num)))
}

const wifiSubLabel = computed(() => {
  if (!wifiAvailable.value) return '不可用'
  if (!wifiEnabled.value) return '关闭'
  return wifiName.value || '打开'
})

const bluetoothSubLabel = computed(() => {
  if (!bluetoothAvailable.value) return '不可用'
  if (!bluetoothEnabled.value) return '关闭'
  return bluetoothName.value || '打开'
})

const brightnessTrackStyle = computed(() => ({
  '--fill': `${brightness.value}%`
}))

const volumeTrackStyle = computed(() => ({
  '--fill': `${volume.value}%`
}))

const normalizeHdrState = (hdrState) => {
  const rawEnabled = Boolean(hdrState?.enabled)
  const source = String(hdrState?.source || '')

  // Windows VideoSettings 某些驱动/系统版本中注册表语义与 UI 表现相反，这里统一为“开=true”。
  if (/VideoSettings/i.test(source)) {
    return !rawEnabled
  }

  return rawEnabled
}

const handleEscapeClose = (event) => {
  if (event?.key === 'Escape') {
    closePanel()
  }
}

const sendCommand = async (command, payload = {}) => {
  try {
    await remoteAPI.sendCommand(command, payload)
    return true
  } catch (error) {
    notifyError('执行失败', error?.response?.data?.error || error?.message || '命令执行失败')
    return false
  }
}

const pulseActionState = (stateRef, duration = 900) => {
  stateRef.value = true
  setTimeout(() => {
    stateRef.value = false
  }, duration)
}

const fetchState = async () => {
  try {
    const response = await remoteAPI.getControlCenterState()
    const state = response?.data?.state || {}

    wifiAvailable.value = Boolean(state?.wifi?.available)
    wifiEnabled.value = Boolean(state?.wifi?.enabled)
    wifiName.value = String(state?.wifi?.name || '')

    bluetoothAvailable.value = Boolean(state?.bluetooth?.available)
    bluetoothEnabled.value = Boolean(state?.bluetooth?.enabled)
    bluetoothName.value = String(state?.bluetooth?.name || '')

    hotspotAvailable.value = Boolean(state?.hotspot?.available)
    hotspotEnabled.value = Boolean(state?.hotspot?.enabled)

    hdrAvailable.value = Boolean(state?.hdr?.available)
    hdrEnabled.value = normalizeHdrState(state?.hdr)

    brightnessAvailable.value = Boolean(state?.brightness?.available)
    brightness.value = normalizePercent(state?.brightness?.value, brightness.value)

    volumeAvailable.value = Boolean(state?.volume?.available)
    volume.value = normalizePercent(state?.volume?.value, volume.value)
    if (volume.value > 0) {
      lastVolumeBeforeMute.value = volume.value
    }
  } catch (error) {
    notifyError('状态读取失败', error?.response?.data?.error || error?.message || '控制中心状态读取失败')
  }
}

const toggleWifi = async () => {
  if (!wifiAvailable.value) return
  const next = !wifiEnabled.value
  const ok = await sendCommand('wifi_set', { enabled: next })
  if (ok) {
    await fetchState()
  }
}

const toggleBluetooth = async () => {
  if (!bluetoothAvailable.value) return
  const next = !bluetoothEnabled.value
  const ok = await sendCommand('bluetooth_set', { enabled: next })
  if (ok) {
    await fetchState()
  }
}

const toggleHotspot = async () => {
  if (!hotspotAvailable.value) return
  const next = !hotspotEnabled.value
  const ok = await sendCommand('hotspot_set', { enabled: next })
  if (ok) {
    await fetchState()
  }
}

const toggleHdr = async () => {
  if (!hdrAvailable.value) return
  const next = !hdrEnabled.value
  const ok = await sendCommand('hdr_set', { enabled: next })
  if (ok) {
    await fetchState()
  }
}

const triggerFocusAssistant = async () => {
  const ok = await sendCommand('focus_assist_open')
  if (ok) {
    pulseActionState(focusEnabled)
  }
}

const triggerStageManager = async () => {
  const ok = await sendCommand('stage_manager_open')
  if (ok) {
    pulseActionState(stageManagerEnabled)
  }
}

const triggerProjection = async () => {
  const ok = await sendCommand('projection_open')
  if (ok) {
    pulseActionState(projectionEnabled)
  }
}

const toggleDisplayTheme = () => {
  toggleTheme()
}

const onBrightnessInput = (event) => {
  brightness.value = normalizePercent(event?.target?.value, brightness.value)
  if (brightnessTimer) {
    clearTimeout(brightnessTimer)
  }
  brightnessTimer = setTimeout(() => {
    void commitBrightness()
  }, 120)
}

const commitBrightness = async () => {
  if (!brightnessAvailable.value) return
  await sendCommand('brightness_set', { value: brightness.value })
}

const onVolumeInput = (event) => {
  volume.value = normalizePercent(event?.target?.value, volume.value)
  if (volume.value > 0) {
    lastVolumeBeforeMute.value = volume.value
  }
  if (volumeTimer) {
    clearTimeout(volumeTimer)
  }
  volumeTimer = setTimeout(() => {
    void commitVolume()
  }, 120)
}

const commitVolume = async () => {
  if (!volumeAvailable.value) return
  await sendCommand('volume_set', { value: volume.value })
}

const toggleMute = async () => {
  if (!volumeAvailable.value) return

  if (volume.value > 0) {
    lastVolumeBeforeMute.value = volume.value
    volume.value = 0
  } else {
    volume.value = normalizePercent(lastVolumeBeforeMute.value, 42)
  }

  await sendCommand('volume_set', { value: volume.value })
}

const sendMediaCommand = async (command) => {
  await sendCommand(command)
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      void fetchState()
      window.addEventListener('keydown', handleEscapeClose)
      return
    }

    window.removeEventListener('keydown', handleEscapeClose)
  }
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEscapeClose)

  if (brightnessTimer) {
    clearTimeout(brightnessTimer)
    brightnessTimer = null
  }
  if (volumeTimer) {
    clearTimeout(volumeTimer)
    volumeTimer = null
  }
})
</script>

<style scoped>
.cc-overlay {
  position: fixed;
  inset: 0;
  z-index: 91;
  background: rgba(8, 12, 18, 0.12);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.control-center-shell {
  position: fixed;
  top: 74px;
  right: 12px;
  z-index: 92;
}

.control-center-shell {
  --bg-1: #0e1218;
  --bg-2: #151c27;
  --panel: rgba(23, 27, 33, 0.82);
  --tile: rgba(255, 255, 255, 0.045);
  --tile-border: rgba(255, 255, 255, 0.12);
  --module-border: rgba(255, 255, 255, 0.16);
  --track: rgba(255, 255, 255, 0.17);
  --track-fill: #e9e9ea;
  --text-main: #f6f6f7;
  --text-soft: rgba(245, 245, 247, 0.66);
  --blue: #2c79ff;
  --icon-idle: rgba(255, 255, 255, 0.13);
}

.control-center-shell.light-mode {
  --bg-1: #cad5e5;
  --bg-2: #e5edf8;
  --panel: rgba(238, 243, 250, 0.8);
  --tile: rgba(255, 255, 255, 0.58);
  --tile-border: rgba(83, 101, 128, 0.25);
  --module-border: rgba(83, 101, 128, 0.32);
  --track: rgba(70, 92, 132, 0.26);
  --track-fill: var(--blue);
  --text-main: #1f2d41;
  --text-soft: rgba(31, 45, 65, 0.62);
  --icon-idle: rgba(66, 84, 112, 0.17);
}

.control-center {
  width: min(360px, calc(100vw - 24px));
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: var(--panel);
  backdrop-filter: blur(22px) saturate(140%);
  -webkit-backdrop-filter: blur(22px) saturate(140%);
  box-shadow:
    0 26px 60px rgba(0, 0, 0, 0.45),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
  padding: 10px;
  display: grid;
  gap: 8px;
  animation: panel-in 680ms cubic-bezier(0.2, 0.9, 0.2, 1);
  color: var(--text-main);
  font-family: "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif;
}

.control-center-shell.light-mode .control-center {
  border-color: rgba(84, 103, 130, 0.36);
  box-shadow:
    0 20px 45px rgba(18, 25, 36, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.55);
}

@keyframes panel-in {
  from {
    opacity: 0;
    transform: translateY(16px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.reveal {
  opacity: 0;
  animation: reveal 500ms ease forwards;
  animation-delay: var(--d, 0ms);
}

@keyframes reveal {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.top-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 7px;
}

.tile,
.module {
  border-radius: 13px;
  border: 1px solid var(--tile-border);
  background: var(--tile);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
}

.connectivity {
  padding: 7px;
  display: grid;
  gap: 3px;
  min-height: 146px;
}

.switch-row {
  display: flex;
  align-items: center;
  width: 100%;
  border: none;
  background: transparent;
  color: inherit;
  text-align: left;
  padding: 5px;
  border-radius: 9px;
  cursor: pointer;
  transition: background 200ms ease, transform 130ms ease, filter 130ms ease;
}

.switch-row:hover {
  background: rgba(255, 255, 255, 0.1);
}

.switch-row:active {
  transform: translateY(1px) scale(0.985);
  filter: brightness(0.96);
}

.switch-row:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.switch-row:disabled:hover {
  background: transparent;
}

.icon-wrap {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--icon-idle);
  color: #f5f5f6;
  margin-right: 8px;
  transition: background 220ms ease;
}

.icon-wrap svg {
  width: 15px;
  height: 15px;
  stroke: #f5f5f6;
  stroke-width: 2;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.control-center-shell.light-mode .icon-wrap svg {
  stroke: #2a3d57;
}

.control-center-shell.light-mode .icon-wrap {
  color: #2a3d57;
}

.switch-row.active .icon-wrap,
.focus-tile.active .icon-wrap,
.mini-tile.active .icon-wrap {
  background: var(--blue);
  color: #f7f8fa;
}

.control-center-shell.light-mode .switch-row.active .icon-wrap svg,
.control-center-shell.light-mode .focus-tile.active .icon-wrap svg,
.control-center-shell.light-mode .mini-tile.active .icon-wrap svg {
  stroke: #f7f8fa;
}

.meta strong {
  display: block;
  font-size: 17px;
  letter-spacing: 0.2px;
  line-height: 1.06;
  font-weight: 640;
}

.meta small {
  display: block;
  margin-top: 0;
  font-size: 12px;
  line-height: 1;
  color: var(--text-soft);
  font-weight: 500;
}

.right-stack {
  display: grid;
  grid-template-rows: 1fr auto;
  gap: 7px;
}

.focus-tile {
  min-height: 78px;
  padding: 9px;
  border: none;
  color: inherit;
  display: flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  transition: background 200ms ease, border-color 200ms ease, transform 130ms ease, filter 130ms ease;
}

.focus-tile.active,
.mini-tile.active {
  background: rgba(255, 255, 255, 0.11);
  border-color: rgba(255, 255, 255, 0.18);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    0 6px 12px rgba(0, 0, 0, 0.2);
}

.focus-tile:active,
.mini-tile:active {
  transform: translateY(1px) scale(0.985);
  filter: brightness(0.96);
}

.focus-tile .label {
  font-size: 16px;
  font-weight: 610;
  line-height: 1.02;
  white-space: nowrap;
}

.focus-tile .icon-wrap {
  width: 32px;
  height: 32px;
  margin: 0;
}

.mini-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
}

.mini-tile {
  border: none;
  color: inherit;
  min-height: 62px;
  padding: 7px 6px;
  cursor: pointer;
  display: grid;
  place-items: center;
  row-gap: 2px;
  transition: background 200ms ease, border-color 200ms ease, transform 130ms ease, filter 130ms ease;
}

.mini-tile .icon-wrap {
  margin: 0;
  width: 29px;
  height: 29px;
}

.mini-tile .mini-label {
  color: #ececee;
  font-size: 13px;
  line-height: 0.96;
  font-weight: 560;
  text-align: center;
  white-space: nowrap;
}

.control-center-shell.light-mode .mini-tile .mini-label {
  color: #50617d;
}

.module {
  padding: 8px 9px 9px;
  border-color: var(--module-border);
}

.module h3 {
  margin: 0 0 7px;
  font-size: 17px;
  line-height: 1;
  letter-spacing: 0.2px;
  font-weight: 650;
}

.display-row {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 6px;
}

.display-side-btn {
  color: #f0f0f1;
}

.display-side-btn.active {
  background: var(--blue);
  color: #f7f8fa;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.24);
}

.hdr-btn {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
}

.slider-shell {
  height: 32px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.035);
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr);
  align-items: center;
  gap: 6px;
  padding: 0 8px 0 6px;
}

.slider-value {
  position: static;
  width: 34px;
  height: 24px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-size: 13px;
  color: rgba(17, 17, 18, 0.68);
  font-weight: 600;
  background: rgba(247, 247, 248, 0.84);
  pointer-events: none;
}

input[type="range"] {
  width: 100%;
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
}

input[type="range"]::-webkit-slider-runnable-track {
  height: 14px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--track-fill) 0 var(--fill, 50%),
    var(--track) var(--fill, 50%) 100%
  );
}

input[type="range"]::-moz-range-track {
  height: 14px;
  border-radius: 999px;
  background: var(--track);
}

input[type="range"]::-moz-range-progress {
  height: 14px;
  border-radius: 999px;
  background: var(--track-fill);
}

input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 22px;
  height: 22px;
  margin-top: -4px;
  border-radius: 50%;
  border: 1px solid rgba(0, 0, 0, 0.12);
  background: #f0f0f1;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.32);
}

input[type="range"]::-moz-range-thumb {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid rgba(0, 0, 0, 0.15);
  background: #f0f0f1;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.32);
}

.control-center-shell.light-mode input[type="range"]::-webkit-slider-thumb {
  background: #ffffff;
  border: 1px solid rgba(44, 121, 255, 0.42);
  box-shadow: 0 2px 8px rgba(44, 121, 255, 0.26);
}

.control-center-shell.light-mode input[type="range"]::-moz-range-thumb {
  background: #ffffff;
  border: 1px solid rgba(44, 121, 255, 0.42);
  box-shadow: 0 2px 8px rgba(44, 121, 255, 0.26);
}

.audio-row {
  display: grid;
  grid-template-columns: auto auto 1fr auto;
  align-items: center;
  gap: 6px;
}

.volume-value {
  width: 34px;
  height: 24px;
  border-radius: 12px;
  background: rgba(247, 247, 248, 0.88);
  color: rgba(17, 17, 18, 0.72);
  font-size: 13px;
  font-weight: 600;
  display: grid;
  place-items: center;
}

.control-center-shell.light-mode .slider-value,
.control-center-shell.light-mode .volume-value {
  background: rgba(249, 250, 252, 0.93);
  color: rgba(31, 45, 65, 0.78);
}

.round-icon {
  width: 31px;
  height: 31px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.16);
  color: #f0f0f1;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 200ms ease, transform 130ms ease, filter 130ms ease;
}

.control-center-shell.light-mode .round-icon {
  background: rgba(74, 93, 121, 0.18);
  color: #1f2d41;
}

.round-icon:active {
  transform: translateY(1px) scale(0.95);
  filter: brightness(0.95);
}

.round-icon:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.round-icon svg {
  width: 16px;
  height: 16px;
  stroke: currentColor;
  stroke-width: 2;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.audio-row input[type="range"]:disabled,
.display-row input[type="range"]:disabled {
  opacity: 0.52;
}

.media {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 8px;
  min-height: 72px;
}

.album {
  width: 44px;
  height: 44px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  overflow: hidden;
  background:
    linear-gradient(140deg, #c1a56d 0%, #2f486a 70%),
    repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.25), rgba(255, 255, 255, 0.25) 2px, transparent 2px, transparent 4px);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.28);
}

.track-title {
  font-size: 15px;
  line-height: 1.03;
  font-weight: 640;
  letter-spacing: 0.15px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.controls {
  display: flex;
  align-items: center;
  gap: 2px;
}

.play-btn {
  width: 30px;
  height: 30px;
  border: none;
  background: transparent;
  color: #fafafa;
  cursor: pointer;
  border-radius: 8px;
  display: grid;
  place-items: center;
  transition: transform 140ms ease, background 180ms ease, filter 130ms ease;
}

.control-center-shell.light-mode .play-btn {
  color: #2e405d;
}

.play-btn:hover {
  background: rgba(255, 255, 255, 0.1);
}

.control-center-shell.light-mode .play-btn:hover {
  background: rgba(32, 48, 71, 0.12);
}

.play-btn:active {
  transform: translateY(1px) scale(0.95);
  filter: brightness(0.95);
}

.play-btn svg {
  width: 18px;
  height: 18px;
  fill: currentColor;
}

.cc-shell-fade-enter-active,
.cc-shell-fade-leave-active {
  transition: opacity 0.2s ease;
}

.cc-shell-fade-enter-from,
.cc-shell-fade-leave-to {
  opacity: 0;
}

@media (max-width: 560px) {
  .control-center-shell {
    right: 8px;
    left: 8px;
  }

  .control-center {
    width: auto;
    padding: 12px;
    gap: 10px;
  }

  .top-grid {
    grid-template-columns: 1fr;
  }

  .right-stack {
    grid-template-rows: auto;
  }

  .mini-tile {
    min-height: 70px;
  }

  .module {
    padding: 10px;
  }
}
</style>
