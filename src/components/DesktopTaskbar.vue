<template>
  <header class="desktop-taskbar">
    <div class="taskbar-left">
      <slot name="left"></slot>
    </div>

    <div class="taskbar-right">
      <div class="clock-block" title="当前时间">
        <span class="clock-time">{{ timeText }}</span>
        <span class="clock-date">{{ dateText }}</span>
      </div>

      <div class="battery-block" :title="batteryTitle">
        <span class="battery-shell" :class="batteryStateClass" aria-hidden="true">
          <span class="battery-fill" :style="batteryFillStyle"></span>
        </span>
        <span class="battery-text">{{ batteryLabel }}</span>
      </div>

      <div ref="networkBlockRef" class="network-wrapper">
        <button
          class="network-block"
          type="button"
          :title="isOnline ? '网络已连接' : '网络不可达'"
          :aria-expanded="showNetworkOverlay"
          aria-haspopup="dialog"
          @click="toggleNetworkOverlay"
        >
          <span class="network-dot" :class="isOnline ? 'online' : 'offline'"></span>
          <span class="network-text">{{ isOnline ? 'Online' : 'Offline' }}</span>
          <span class="network-chevron" aria-hidden="true">{{ showNetworkOverlay ? '▲' : '▼' }}</span>
        </button>

        <transition name="network-overlay">
          <div
            v-if="showNetworkOverlay"
            class="network-overlay"
            role="dialog"
            aria-label="网络详细信息"
          >
            <div class="overlay-header">
              <span class="overlay-title">网络详细信息</span>
              <button
                class="overlay-close"
                type="button"
                @click="showNetworkOverlay = false"
                title="关闭"
              >
                ✕
              </button>
            </div>

            <div class="overlay-row">
              <span class="overlay-label">连接状态</span>
              <strong class="overlay-value" :class="isOnline ? 'ok' : 'warn'">
                {{ isOnline ? '在线' : '离线' }}
              </strong>
            </div>
            <div class="overlay-row">
              <span class="overlay-label">网络类型</span>
              <span class="overlay-value">{{ connectionTypeLabel }}</span>
            </div>
            <div class="overlay-row">
              <span class="overlay-label">网卡接口</span>
              <span class="overlay-value">{{ interfaceNameLabel }}</span>
            </div>
            <div class="overlay-row">
              <span class="overlay-label">IP 地址</span>
              <span class="overlay-value">{{ ipAddressLabel }}</span>
            </div>
            <div class="overlay-row">
              <span class="overlay-label">网络质量</span>
              <span class="overlay-value">{{ networkQualityLabel }}</span>
            </div>
            <div class="overlay-row">
              <span class="overlay-label">估算下行</span>
              <span class="overlay-value">{{ downlinkLabel }}</span>
            </div>
            <div class="overlay-row">
              <span class="overlay-label">估算 RTT</span>
              <span class="overlay-value">{{ rttLabel }}</span>
            </div>
            <div class="overlay-row">
              <span class="overlay-label">探测延迟</span>
              <span class="overlay-value">{{ probeLatencyLabel }}</span>
            </div>
            <div class="overlay-row">
              <span class="overlay-label">省流模式</span>
              <span class="overlay-value">{{ saveDataLabel }}</span>
            </div>

            <div class="overlay-footer">上次检测：{{ lastCheckedAtLabel }}</div>
          </div>
        </transition>
      </div>

      <button
        ref="avatarBtnRef"
        class="avatar-btn"
        type="button"
        @click="handleAvatarClick"
        title="打开通知中心"
      >
        <img v-if="avatarUrl" :src="avatarUrl" alt="User Avatar" class="avatar-img">
        <span v-else class="avatar-fallback">U</span>
      </button>
      <input
        ref="avatarInputRef"
        class="avatar-input"
        type="file"
        accept="image/*"
        @change="handleAvatarChange"
      >
      <button
        class="control-center-btn"
        type="button"
        aria-label="打开控制中心"
        title="打开控制中心"
        @click="emit('open-control-center')"
      >
        <span class="cc-grid-icon" aria-hidden="true">
          <span></span><span></span><span></span><span></span>
        </span>
      </button>
    </div>
  </header>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { serverAPI } from '../api/client.js'

const emit = defineEmits(['open-hub', 'open-control-center'])

const AVATAR_STORAGE_KEY = 'webos_user_avatar'
const PROBE_TIMEOUT_MS = 3000

const now = ref(new Date())
const isOnline = ref(true)
const avatarUrl = ref('')
const avatarInputRef = ref(null)
const avatarBtnRef = ref(null)
const networkBlockRef = ref(null)
const showNetworkOverlay = ref(false)
const connectionTypeLabel = ref('未知')
const interfaceNameLabel = ref('未知')
const ipAddressLabel = ref('未知')
const networkQualityLabel = ref('未知')
const downlinkLabel = ref('未知')
const rttLabel = ref('未知')
const saveDataLabel = ref('未知')
const probeLatencyLabel = ref('--')
const lastCheckedAtLabel = ref('未检测')
const batterySupported = ref(false)
const batteryLevel = ref(null)
const batteryCharging = ref(false)

const handleAvatarUpdated = (event) => {
  const dataUrl = event.detail
  if (typeof dataUrl === 'string' && dataUrl) {
    avatarUrl.value = dataUrl
  }
}

let clockTimer = null
let networkTimer = null
let batteryTimer = null
let batteryManagerRef = null
let batteryLevelListener = null
let batteryChargingListener = null

const timeText = computed(() => {
  const hh = String(now.value.getHours()).padStart(2, '0')
  const mm = String(now.value.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
})

const dateText = computed(() => {
  const month = String(now.value.getMonth() + 1).padStart(2, '0')
  const day = String(now.value.getDate()).padStart(2, '0')
  return `${month}/${day}`
})

const batteryPercent = computed(() => {
  const numeric = Number(batteryLevel.value)
  if (!Number.isFinite(numeric)) return null
  return Math.max(0, Math.min(100, Math.round(numeric)))
})

const batteryLabel = computed(() => {
  if (!batterySupported.value) return '电量 --'
  if (batteryPercent.value === null) return batteryCharging.value ? '⚡ 充电中' : '电量 --'
  return batteryCharging.value ? `⚡ ${batteryPercent.value}%` : `${batteryPercent.value}%`
})

const batteryTitle = computed(() => {
  if (!batterySupported.value) return '当前环境不支持电量读取'
  if (batteryPercent.value === null) return batteryCharging.value ? '正在充电' : '电量未知'
  return batteryCharging.value ? `电量 ${batteryPercent.value}%（充电中）` : `电量 ${batteryPercent.value}%`
})

const batteryStateClass = computed(() => {
  if (!batterySupported.value || batteryPercent.value === null) return 'is-unknown'
  if (batteryCharging.value) return 'is-charging'
  if (batteryPercent.value <= 20) return 'is-low'
  if (batteryPercent.value <= 50) return 'is-medium'
  return 'is-high'
})

const batteryFillStyle = computed(() => ({
  width: `${batteryPercent.value ?? 0}%`
}))

const refreshClock = () => {
  now.value = new Date()
}

const normalizeBatteryPercent = (rawLevel) => {
  const numeric = Number(rawLevel)
  if (!Number.isFinite(numeric)) return null
  return Math.max(0, Math.min(100, Math.round(numeric * 100)))
}

const applyBatteryState = (battery) => {
  if (!battery) {
    batterySupported.value = false
    batteryLevel.value = null
    batteryCharging.value = false
    return
  }

  batterySupported.value = true
  batteryLevel.value = normalizeBatteryPercent(battery.level)
  batteryCharging.value = Boolean(battery.charging)
}

const detachBatteryListeners = () => {
  if (batteryManagerRef && batteryLevelListener) {
    batteryManagerRef.removeEventListener('levelchange', batteryLevelListener)
  }

  if (batteryManagerRef && batteryChargingListener) {
    batteryManagerRef.removeEventListener('chargingchange', batteryChargingListener)
  }

  batteryManagerRef = null
  batteryLevelListener = null
  batteryChargingListener = null
}

const refreshBatteryStatus = async () => {
  if (typeof navigator === 'undefined' || typeof navigator.getBattery !== 'function') {
    batterySupported.value = false
    batteryLevel.value = null
    batteryCharging.value = false
    return
  }

  try {
    if (!batteryManagerRef) {
      batteryManagerRef = await navigator.getBattery()

      batteryLevelListener = () => {
        applyBatteryState(batteryManagerRef)
      }

      batteryChargingListener = () => {
        applyBatteryState(batteryManagerRef)
      }

      batteryManagerRef.addEventListener('levelchange', batteryLevelListener)
      batteryManagerRef.addEventListener('chargingchange', batteryChargingListener)
    }

    applyBatteryState(batteryManagerRef)
  } catch (error) {
    batterySupported.value = false
    batteryLevel.value = null
    batteryCharging.value = false
  }
}

const mapServerInterfaceType = (type) => {
  if (type === 'wifi') return 'Wi-Fi'
  if (type === 'ethernet') return '有线网络'
  if (type === 'cellular') return '蜂窝网络'
  return '未知'
}

const mapEffectiveType = (value) => {
  if (!value) return '未知'
  if (value === 'slow-2g') return 'slow-2g'
  if (value === '2g') return '2g'
  if (value === '3g') return '3g'
  if (value === '4g') return '4g'
  return String(value)
}

const inferDesktopNetworkType = () => {
  const ua = navigator.userAgent || ''
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua)
  return isMobile ? '移动网络' : 'Wi-Fi / 有线'
}

const refreshNetworkDetails = async () => {
  const connection =
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection

  if (!connection) {
    connectionTypeLabel.value = inferDesktopNetworkType()
    networkQualityLabel.value = '浏览器不支持'
    downlinkLabel.value = '未知'
    rttLabel.value = '未知'
    saveDataLabel.value = '未知'
  } else {
    connectionTypeLabel.value = connection.type || inferDesktopNetworkType()
    networkQualityLabel.value = mapEffectiveType(connection.effectiveType)
    downlinkLabel.value = Number.isFinite(connection.downlink)
      ? `${connection.downlink.toFixed(1)} Mbps`
      : '未知'
    rttLabel.value = Number.isFinite(connection.rtt)
      ? `${Math.round(connection.rtt)} ms`
      : '未知'
    saveDataLabel.value = connection.saveData ? '开启' : '关闭'
  }

  try {
    const response = await serverAPI.getInfo()
    const data = response?.data || {}

    interfaceNameLabel.value = data.interfaceName || '未知'
    ipAddressLabel.value = data.ip || '未知'

    if (data.interfaceType && data.interfaceType !== 'unknown') {
      connectionTypeLabel.value = mapServerInterfaceType(data.interfaceType)
    }
  } catch (error) {
    interfaceNameLabel.value = '获取失败'
    ipAddressLabel.value = '获取失败'
  }
}

const updateLastCheckedTime = () => {
  const date = new Date()
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  const ss = String(date.getSeconds()).padStart(2, '0')
  lastCheckedAtLabel.value = `${hh}:${mm}:${ss}`
}

const getProbeUrl = () => {
  const protocol = window.location?.protocol || ''
  if (!/^https?:$/i.test(protocol)) {
    return null
  }

  const origin = window.location?.origin
  if (!origin) {
    return null
  }

  return `${origin}/?network_probe=${Date.now()}`
}

const checkNetworkStatus = async () => {
  const startedAt = Date.now()
  isOnline.value = navigator.onLine

  await refreshNetworkDetails()

  if (!navigator.onLine) {
    probeLatencyLabel.value = '--'
    updateLastCheckedTime()
    return
  }

  const probeUrl = getProbeUrl()
  if (!probeUrl) {
    // Local/file mode cannot perform HTTP probing reliably.
    probeLatencyLabel.value = '本地模式'
    updateLastCheckedTime()
    return
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS)

  try {
    await fetch(probeUrl, {
      method: 'GET',
      mode: 'same-origin',
      cache: 'no-store',
      signal: controller.signal
    })
    probeLatencyLabel.value = `${Date.now() - startedAt}ms`
  } catch (error) {
    // Keep isOnline based on browser state; probe failure only affects latency status.
    probeLatencyLabel.value = error?.name === 'AbortError' ? '超时' : '失败'
  } finally {
    clearTimeout(timeout)
    await refreshNetworkDetails()
    updateLastCheckedTime()
  }
}

const toggleNetworkOverlay = async () => {
  showNetworkOverlay.value = !showNetworkOverlay.value
  if (showNetworkOverlay.value) {
    await checkNetworkStatus()
  }
}

const handleOutsidePointerDown = (event) => {
  if (!showNetworkOverlay.value) return

  const wrapper = networkBlockRef.value
  if (!(wrapper instanceof HTMLElement)) return

  const target = event.target
  if (target instanceof Node && wrapper.contains(target)) return

  showNetworkOverlay.value = false
}

const handleEscapeClose = (event) => {
  if (event.key === 'Escape') {
    showNetworkOverlay.value = false
  }
}

const handleAvatarClick = () => {
  let startX = null
  let startY = null

  if (avatarBtnRef.value) {
    const rect = avatarBtnRef.value.getBoundingClientRect()
    startX = rect.left + rect.width / 2
    startY = rect.top + rect.height / 2
  }

  emit('open-hub', {
    startX,
    startY,
    avatarUrl: avatarUrl.value
  })
}

const handleAvatarChange = (event) => {
  const file = event.target?.files?.[0]
  if (!file) return

  if (!file.type.startsWith('image/')) {
    event.target.value = ''
    return
  }

  const reader = new FileReader()
  reader.onload = () => {
    const result = String(reader.result || '')
    avatarUrl.value = result
    localStorage.setItem(AVATAR_STORAGE_KEY, result)
  }
  reader.readAsDataURL(file)
  event.target.value = ''
}

onMounted(() => {
  const savedAvatar = localStorage.getItem(AVATAR_STORAGE_KEY)
  if (savedAvatar) {
    avatarUrl.value = savedAvatar
  }

  refreshClock()
  clockTimer = setInterval(refreshClock, 1000)

  checkNetworkStatus()
  networkTimer = setInterval(checkNetworkStatus, 30000)

  refreshBatteryStatus()
  batteryTimer = setInterval(refreshBatteryStatus, 60000)

  window.addEventListener('online', checkNetworkStatus)
  window.addEventListener('offline', checkNetworkStatus)
  window.addEventListener('keydown', handleEscapeClose)
  window.addEventListener('webos-avatar-updated', handleAvatarUpdated)
  document.addEventListener('pointerdown', handleOutsidePointerDown, true)
})

onBeforeUnmount(() => {
  if (clockTimer) clearInterval(clockTimer)
  if (networkTimer) clearInterval(networkTimer)
  if (batteryTimer) clearInterval(batteryTimer)

  window.removeEventListener('online', checkNetworkStatus)
  window.removeEventListener('offline', checkNetworkStatus)
  window.removeEventListener('keydown', handleEscapeClose)
  window.removeEventListener('webos-avatar-updated', handleAvatarUpdated)
  document.removeEventListener('pointerdown', handleOutsidePointerDown, true)

  detachBatteryListeners()
})
</script>

<style scoped>
.desktop-taskbar {
  --taskbar-control-height: 36px;
  --taskbar-control-radius: 12px;
  --taskbar-control-padding-x: 11px;
  --taskbar-control-border-color: rgba(255, 255, 255, 0.24);
  --taskbar-control-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0.08));
  --taskbar-control-bg-hover: linear-gradient(180deg, rgba(255, 255, 255, 0.26), rgba(255, 255, 255, 0.13));
  --taskbar-control-text: #eef4ff;
  --taskbar-focus-ring: rgba(130, 188, 255, 0.72);

  position: sticky;
  top: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 64px;
  padding: 10px 14px;
  background: linear-gradient(180deg, rgba(6, 15, 30, 0.76), rgba(8, 18, 35, 0.64));
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
}

.taskbar-left {
  flex: 1;
  min-width: 0;
}

.taskbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.clock-block {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  min-width: 70px;
  min-height: var(--taskbar-control-height);
  padding: 0 var(--taskbar-control-padding-x);
  border-radius: var(--taskbar-control-radius);
  border: 1px solid var(--taskbar-control-border-color);
  background: var(--taskbar-control-bg);
  color: var(--taskbar-control-text);
  box-sizing: border-box;
  line-height: 1.1;
}

.clock-time {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.clock-date {
  font-size: 11px;
  opacity: 0.84;
}

.battery-block {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: var(--taskbar-control-height);
  padding: 0 var(--taskbar-control-padding-x);
  border-radius: var(--taskbar-control-radius);
  border: 1px solid var(--taskbar-control-border-color);
  background: var(--taskbar-control-bg);
  color: var(--taskbar-control-text);
  box-sizing: border-box;
}

.battery-shell {
  position: relative;
  width: 18px;
  height: 10px;
  border-radius: 2px;
  border: 1.4px solid rgba(255, 255, 255, 0.75);
  box-sizing: border-box;
  overflow: hidden;
}

.battery-shell::after {
  content: '';
  position: absolute;
  right: -3px;
  top: 2px;
  width: 2px;
  height: 4px;
  border-radius: 1px;
  background: rgba(255, 255, 255, 0.75);
}

.battery-fill {
  position: absolute;
  left: 1px;
  top: 1px;
  bottom: 1px;
  width: 0;
  border-radius: 1px;
  background: #79efad;
  transition: width 0.2s ease, background-color 0.2s ease;
}

.battery-shell.is-medium .battery-fill {
  background: #8dc4ff;
}

.battery-shell.is-low .battery-fill {
  background: #ff7d7d;
}

.battery-shell.is-charging .battery-fill {
  background: #ffd166;
}

.battery-shell.is-unknown .battery-fill {
  background: rgba(255, 255, 255, 0.35);
}

.battery-text {
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
}

.network-block {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: var(--taskbar-control-height);
  padding: 0 var(--taskbar-control-padding-x);
  border-radius: var(--taskbar-control-radius);
  border: 1px solid var(--taskbar-control-border-color);
  background: var(--taskbar-control-bg);
  color: var(--taskbar-control-text);
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}

.network-wrapper {
  position: relative;
}

.network-chevron {
  font-size: 10px;
  opacity: 0.85;
}

.network-overlay {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  width: 248px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(10, 20, 34, 0.94);
  box-shadow: 0 14px 28px rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(10px);
  color: #eef4ff;
  padding: 10px;
  z-index: 80;
}

.overlay-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.overlay-title {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.2px;
}

.overlay-close {
  width: 20px;
  height: 20px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.08);
  color: #eef4ff;
  cursor: pointer;
  font-size: 11px;
  line-height: 1;
}

.overlay-close:hover {
  background: rgba(255, 255, 255, 0.16);
}

.overlay-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
}

.overlay-label {
  font-size: 12px;
  opacity: 0.82;
}

.overlay-value {
  font-size: 12px;
  font-weight: 600;
  text-align: right;
}

.overlay-value.ok {
  color: #79efad;
}

.overlay-value.warn {
  color: #ffb2b2;
}

.overlay-footer {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 11px;
  opacity: 0.8;
}

.network-overlay-enter-active,
.network-overlay-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.network-overlay-enter-from,
.network-overlay-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}

.network-block:focus-visible {
  outline: 2px solid var(--taskbar-focus-ring);
  outline-offset: 2px;
}

.network-block:active {
  transform: translateY(1px);
}

.network-block:hover {
  background: var(--taskbar-control-bg-hover);
  border-color: rgba(255, 255, 255, 0.34);
}

.network-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.35);
}

.network-dot.online {
  background: #2dd36f;
}

.network-dot.offline {
  background: #ff5b5b;
}

.network-text {
  opacity: 0.9;
}

.avatar-btn {
  width: var(--taskbar-control-height);
  height: var(--taskbar-control-height);
  border: 1px solid var(--taskbar-control-border-color);
  border-radius: var(--taskbar-control-radius);
  background: var(--taskbar-control-bg);
  color: var(--taskbar-control-text);
  padding: 0;
  cursor: pointer;
  display: grid;
  place-items: center;
  overflow: hidden;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.avatar-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 0 0 3px rgba(169, 205, 255, 0.2);
  background: var(--taskbar-control-bg-hover);
  border-color: rgba(255, 255, 255, 0.48);
}

.avatar-btn:active {
  transform: scale(0.97);
}

.avatar-btn:focus-visible,
.control-center-btn:focus-visible {
  outline: 2px solid var(--taskbar-focus-ring);
  outline-offset: 2px;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: inherit;
}

.avatar-fallback {
  font-size: 13px;
  font-weight: 600;
}

.avatar-input {
  display: none;
}

.control-center-btn {
  width: var(--taskbar-control-height);
  height: var(--taskbar-control-height);
  border-radius: var(--taskbar-control-radius);
  border: 1px solid var(--taskbar-control-border-color);
  background: var(--taskbar-control-bg);
  color: var(--taskbar-control-text);
  padding: 0;
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.control-center-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 0 0 3px rgba(169, 205, 255, 0.2);
  background: var(--taskbar-control-bg-hover);
  border-color: rgba(255, 255, 255, 0.48);
}

.control-center-btn:active {
  transform: scale(0.97);
}

.cc-grid-icon {
  width: 16px;
  height: 16px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 3px;
}

.cc-grid-icon span {
  border-radius: 3px;
  border: 1px solid rgba(255, 255, 255, 0.78);
  background: rgba(255, 255, 255, 0.2);
}

@media (max-width: 760px) {
  .desktop-taskbar {
    --taskbar-control-height: 34px;
    --taskbar-control-radius: 11px;

    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding: 8px 10px;
  }

  .taskbar-right {
    justify-content: flex-end;
    flex-wrap: wrap;
  }
}
</style>
