<template>
  <section class="system-console" :class="[{ 'system-console-remote': !isElectronEnv }, `animation-${animationMode}`]">
    <header class="sc-header">
      <div class="sc-header-main">
        <span class="sc-eyebrow">SYSTEM</span>
        <h2>Control Center</h2>
        <p class="sc-subtitle">
          {{ isElectronEnv ? '查看主机信息并执行本机动作' : 'iOS 风格遥控中心，支持媒体、亮度和音量实时控制（电源命令二级确认）' }}
        </p>
      </div>
      <div class="sc-header-actions">
        <span v-if="!isElectronEnv" class="sc-mode-chip">REMOTE</span>
        <button class="sc-refresh" type="button" @click="loadInfo" :disabled="loading">
          {{ loading ? '刷新中...' : '刷新信息' }}
        </button>
      </div>
    </header>

    <p v-if="error" class="sc-error">{{ error }}</p>

    <div v-if="isElectronEnv" class="sc-body">
      <article class="sc-card sc-card-main">
        <h3>主机概览</h3>
        <div class="sc-grid">
          <div class="sc-item">
            <span class="sc-label">设备名</span>
            <span class="sc-value">{{ hostNameLabel }}</span>
          </div>
          <div class="sc-item">
            <span class="sc-label">系统</span>
            <span class="sc-value">{{ platformLabel }}</span>
          </div>
          <div class="sc-item">
            <span class="sc-label">CPU</span>
            <span class="sc-value">{{ cpuSummary }}</span>
          </div>
          <div class="sc-item">
            <span class="sc-label">内存</span>
            <span class="sc-value">{{ memorySummary }}</span>
          </div>
        </div>
      </article>

      <article class="sc-card sc-card-actions">
        <h3>系统动作</h3>
        <div class="sc-actions">
          <button type="button" class="sc-action" @click="runAction('open-shared-folder')">
            <span class="sc-action-title">打开共享目录</span>
            <span class="sc-action-desc">当前 WebOS 共享文件夹所在位置</span>
          </button>
          <button type="button" class="sc-action" @click="runAction('open-downloads')">
            <span class="sc-action-title">打开下载文件夹</span>
            <span class="sc-action-desc">系统默认下载目录</span>
          </button>
          <button type="button" class="sc-action" @click="runAction('open-documents')">
            <span class="sc-action-title">打开文档文件夹</span>
            <span class="sc-action-desc">系统文档目录</span>
          </button>
          <button type="button" class="sc-action" @click="runAction('open-notepad')">
            <span class="sc-action-title">启动记事本</span>
            <span class="sc-action-desc">在 Windows 上快速打开 notepad.exe</span>
          </button>
        </div>
        <p class="sc-hint">所有操作都通过 Electron 主进程白名单执行，不会运行未知程序。</p>
      </article>
    </div>

    <div v-else class="cc-shell">
      <div v-if="!isRemoteController" class="cc-warning">
        当前处于主机视角，已禁用远程执行。请使用手机通过局域网地址访问后再操作。
      </div>

      <div class="cc-ios-grid">
        <article class="cc-panel cc-panel-media">
          <div class="cc-tile-header">
            <h3>Not Playing</h3>
            <span class="cc-tile-badge">MEDIA</span>
          </div>
          <p class="cc-media-subtitle">Remote Media Controls</p>
          <div class="cc-media-row">
            <button
              v-for="command in visibleMediaCommands"
              :key="command.key"
              type="button"
              class="cc-media-btn"
              :title="command.label"
              :disabled="!isRemoteController || isRemoteBusy"
              @click="executeRemoteCommand(command)"
            >
              <span class="cc-media-icon">{{ command.icon }}</span>
            </button>
          </div>
          <p class="cc-media-foot">Host: {{ hostNameLabel }}</p>
        </article>

        <article class="cc-panel cc-panel-focus">
          <span class="cc-focus-icon">🌙</span>
          <div class="cc-focus-copy">
            <strong>Remote Focus</strong>
            <span>{{ hostNameLabel }}</span>
          </div>
        </article>

        <article class="cc-panel cc-panel-sliders">
          <div class="cc-pillars-wrap">
            <div class="cc-pillar-col">
              <div class="cc-pillar-shell" :class="{ 'is-feedback': brightnessFeedbackVisible }">
                <input
                  class="cc-slider cc-slider-vertical"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  :value="brightnessLevel"
                  :style="brightnessSliderStyle"
                  :disabled="!supportsBrightness || !isRemoteController"
                  @input="onBrightnessInput"
                  @change="commitBrightness"
                >
                <span class="cc-pillar-icon">☀️</span>
              </div>
              <span class="cc-pillar-label">亮度 {{ brightnessLevel }}%</span>
            </div>

            <div class="cc-pillar-col">
              <div class="cc-pillar-shell" :class="{ 'is-feedback': volumeFeedbackVisible }">
                <input
                  class="cc-slider cc-slider-vertical"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  :value="volumeLevel"
                  :style="volumeSliderStyle"
                  :disabled="!supportsVolume || !isRemoteController"
                  @input="onVolumeInput"
                  @change="commitVolume"
                >
                <span class="cc-pillar-icon">🔊</span>
              </div>
              <span class="cc-pillar-label">音量 {{ volumeLevel }}%</span>
            </div>
          </div>

          <p v-if="!supportsBrightness || !supportsVolume" class="cc-slider-note">
            {{ !supportsBrightness ? '当前主机可能不支持亮度调节。' : '' }}
            {{ !supportsVolume ? '当前主机未开启音量远程调节能力。' : '' }}
          </p>
        </article>

        <article class="cc-panel cc-panel-safety">
          <h3>Safety</h3>
          <button
            type="button"
            class="cc-power-entry"
            :disabled="!isRemoteController || isRemoteBusy || !visiblePowerCommands.length"
            @click="openPowerMenu"
          >
            <span class="cc-power-entry-icon">⚡</span>
            <span>进入电源控制菜单</span>
          </button>
          <p class="cc-status-hint">二级菜单 + 二次确认，防止误触。</p>
        </article>

        <article class="cc-panel cc-panel-status">
          <div class="cc-status-strip">
            <span>主机地址</span>
            <strong>{{ hostIpLabel }}</strong>
          </div>
          <div class="cc-status-strip">
            <span>运行系统</span>
            <strong>{{ platformLabel }}</strong>
          </div>
          <div class="cc-status-strip">
            <span>可用命令</span>
            <strong>{{ availableCommandsCount }} 项</strong>
          </div>
          <div class="cc-status-strip">
            <span>最近操作</span>
            <strong>{{ remoteStatusLabel }}</strong>
          </div>
        </article>
      </div>

      <div v-if="showPowerMenu" class="cc-modal">
        <div class="cc-modal-backdrop" @click="closePowerMenu"></div>
        <div class="cc-modal-card">
          <div class="cc-modal-header">
            <h4>电源控制菜单</h4>
            <button type="button" class="cc-modal-close" :disabled="isRemoteBusy" @click="closePowerMenu">✕</button>
          </div>
          <p class="cc-modal-tip">请选择电源命令，下一步会再次确认。</p>
          <div class="cc-power-grid">
            <button
              v-for="command in visiblePowerCommands"
              :key="command.key"
              type="button"
              class="cc-power-btn"
              :disabled="isRemoteBusy"
              @click="requestPowerCommand(command)"
            >
              <span>{{ command.icon }}</span>
              <span>{{ command.label }}</span>
            </button>
          </div>
        </div>
      </div>

      <div v-if="showPowerConfirm && pendingPowerCommand" class="cc-modal">
        <div class="cc-modal-backdrop" @click="cancelPowerConfirm"></div>
        <div class="cc-modal-card cc-modal-card-confirm">
          <h4>确认执行电源命令</h4>
          <p class="cc-modal-tip cc-modal-tip-strong">
            {{ pendingPowerCommand.icon }} {{ pendingPowerCommand.label }}
          </p>
          <p class="cc-modal-tip">此命令将立即在主机执行，且不可撤销。</p>
          <div class="cc-confirm-actions">
            <button type="button" class="cc-confirm-btn cc-confirm-cancel" :disabled="isRemoteBusy" @click="cancelPowerConfirm">
              取消
            </button>
            <button type="button" class="cc-confirm-btn cc-confirm-run" :disabled="isRemoteBusy" @click="confirmPowerCommand">
              {{ isRemoteBusy ? '执行中...' : '确认执行' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { serverAPI, remoteAPI } from '../api/client.js'
import { notifySuccess, notifyError, notifyWarning } from '../api/notification.js'
import { useAnimationMode } from '../api/animation.js'

const SLIDER_STATE_STORAGE_KEY = 'webos_control_center_slider_state_v1'
const LIVE_SLIDER_INTERVAL_MS = 80

export default {
  name: 'SystemConsole',
  setup() {
    const loading = ref(false)
    const info = ref(null)
    const error = ref('')

    const capabilitiesLoaded = ref(false)
    const supportedRemoteCommands = ref([])
    const executingRemoteCommand = ref('')
    const remoteStatusMessage = ref('')
    const brightnessFeedbackVisible = ref(false)
    const volumeFeedbackVisible = ref(false)
    const showPowerMenu = ref(false)
    const showPowerConfirm = ref(false)
    const pendingPowerCommand = ref(null)

    const brightnessLevel = ref(65)
    const volumeLevel = ref(45)

    const {
      animationMode,
      isAnimationOff,
      isAnimationSimple,
      isAnimationOn
    } = useAnimationMode()

    const sliderSyncState = {
      brightness: {
        timer: null,
        pendingValue: null,
        inFlight: false,
        lastSentValue: null,
        lastStreamAt: 0
      },
      volume: {
        timer: null,
        pendingValue: null,
        inFlight: false,
        lastSentValue: null,
        lastStreamAt: 0
      }
    }
    let brightnessFeedbackTimer = null
    let volumeFeedbackTimer = null

    const isElectronEnv = typeof window !== 'undefined' && Boolean(window.electron)

    const powerCommands = [
      { key: 'shutdown', label: '关机', icon: '⏻' },
      { key: 'restart', label: '重启', icon: '🔄' },
      { key: 'sleep', label: '睡眠', icon: '🌙' },
      { key: 'hibernate', label: '休眠', icon: '💤' }
    ]

    const mediaCommands = [
      { key: 'media_prev', label: '上一首', icon: '⏮️' },
      { key: 'media_play_pause', label: '暂停/播放', icon: '⏯️' },
      { key: 'media_next', label: '下一首', icon: '⏭️' }
    ]

    const normalizeHost = (host) => String(host || '').trim().toLowerCase()

    const isInvalidOrLoopbackHost = (host) => {
      const normalized = normalizeHost(host)
      return !normalized || normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1' || normalized === '0.0.0.0'
    }

    const normalizePercentValue = (value) => {
      const numeric = Number(value)
      if (!Number.isFinite(numeric)) return 0
      return Math.max(0, Math.min(100, Math.round(numeric)))
    }

    const supportSet = computed(() => new Set(supportedRemoteCommands.value))
    const isRemoteController = computed(() => !isInvalidOrLoopbackHost(window.location.hostname))
    const isRemoteBusy = computed(() => Boolean(executingRemoteCommand.value))

    const commandIsSupported = (commandKey) => {
      if (!capabilitiesLoaded.value) return true
      return supportSet.value.has(commandKey)
    }

    const supportsBrightness = computed(() => commandIsSupported('brightness_set'))
    const supportsVolume = computed(() => commandIsSupported('volume_set'))

    const visiblePowerCommands = computed(() => {
      if (!capabilitiesLoaded.value) return powerCommands
      return powerCommands.filter((command) => supportSet.value.has(command.key))
    })

    const visibleMediaCommands = computed(() => {
      if (!capabilitiesLoaded.value) return mediaCommands
      return mediaCommands.filter((command) => supportSet.value.has(command.key))
    })

    const availableCommandsCount = computed(() => {
      if (!capabilitiesLoaded.value) {
        return powerCommands.length + mediaCommands.length + 2
      }
      return supportedRemoteCommands.value.length
    })

    const brightnessSliderStyle = computed(() => ({
      '--fill': `${brightnessLevel.value}%`
    }))

    const volumeSliderStyle = computed(() => ({
      '--fill': `${volumeLevel.value}%`
    }))

    const calculateBubbleLeft = (value) => {
      const normalized = normalizePercentValue(value)
      const offset = Math.round(11 - normalized * 0.22)
      return `calc(${normalized}% + ${offset}px)`
    }

    const brightnessBubbleStyle = computed(() => ({
      left: calculateBubbleLeft(brightnessLevel.value)
    }))

    const volumeBubbleStyle = computed(() => ({
      left: calculateBubbleLeft(volumeLevel.value)
    }))

    const hostNameLabel = computed(() => String(info.value?.hostname || 'WebOS Host'))
    const hostIpLabel = computed(() => String(info.value?.ip || '-'))

    const platformLabel = computed(() => {
      const platform = String(info.value?.platform || '').trim()
      const release = String(info.value?.release || '').trim()
      const arch = String(info.value?.arch || '').trim()
      const systemText = [platform, release].filter(Boolean).join(' ').trim()

      if (!systemText && !arch) return '-'
      if (!arch) return systemText
      if (!systemText) return arch
      return `${systemText} (${arch})`
    })

    const cpuSummary = computed(() => {
      const model = String(info.value?.cpuModel || '').trim()
      const count = Number(info.value?.cpuCount || 0)
      if (!model) return '不可用'
      if (count > 0) return `${model} ×${count}`
      return model
    })

    const memorySummary = computed(() => {
      if (!Number.isFinite(info.value?.totalMem) || !Number.isFinite(info.value?.usedMem)) {
        return '不可用'
      }

      const gb = (bytes) => (bytes / 1024 / 1024 / 1024).toFixed(1)
      return `${gb(info.value.usedMem)} / ${gb(info.value.totalMem)} GB`
    })

    const remoteStatusLabel = computed(() => {
      return remoteStatusMessage.value || '等待操作'
    })

    const saveSliderState = () => {
      try {
        localStorage.setItem(
          SLIDER_STATE_STORAGE_KEY,
          JSON.stringify({
            brightness: brightnessLevel.value,
            volume: volumeLevel.value
          })
        )
      } catch (storageError) {
        console.warn('保存滑动条状态失败:', storageError)
      }
    }

    const loadSliderState = () => {
      try {
        const raw = localStorage.getItem(SLIDER_STATE_STORAGE_KEY)
        if (!raw) return

        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object') return

        if (Object.prototype.hasOwnProperty.call(parsed, 'brightness')) {
          brightnessLevel.value = normalizePercentValue(parsed.brightness)
        }

        if (Object.prototype.hasOwnProperty.call(parsed, 'volume')) {
          volumeLevel.value = normalizePercentValue(parsed.volume)
        }
      } catch (storageError) {
        console.warn('读取滑动条状态失败:', storageError)
      }
    }

    const loadInfo = async () => {
      loading.value = true
      error.value = ''

      try {
        if (isElectronEnv) {
          if (!window.electron || typeof window.electron.getSystemInfo !== 'function') {
            throw new Error('当前环境不支持系统信息接口')
          }

          const data = await window.electron.getSystemInfo()
          info.value = data
          return
        }

        const response = await serverAPI.getInfo()
        const payload = response?.data || {}

        info.value = {
          hostname: payload.hostname || 'WebOS Host',
          platform: payload.platform || 'unknown',
          release: payload.release || '',
          arch: payload.arch || '',
          cpuModel: '',
          cpuCount: '',
          totalMem: null,
          usedMem: null,
          ip: payload.ip || ''
        }
      } catch (loadError) {
        error.value = loadError?.message || '读取系统信息失败'
        console.error('读取系统信息失败:', loadError)
      } finally {
        loading.value = false
      }
    }

    const loadRemoteCapabilities = async () => {
      if (isElectronEnv) return

      try {
        const response = await remoteAPI.getCapabilities()
        const commands = Array.isArray(response?.data?.commands) ? response.data.commands : []

        supportedRemoteCommands.value = commands
          .filter((command) => command && command.supported)
          .map((command) => command.key)

        capabilitiesLoaded.value = true
      } catch (capError) {
        capabilitiesLoaded.value = false
        console.warn('获取远程能力失败:', capError)
      }
    }

    const getRemoteErrorMessage = (errorObj) => {
      if (errorObj?.response?.data?.error) return String(errorObj.response.data.error)
      if (errorObj?.message) return String(errorObj.message)
      return '命令执行失败'
    }

    const executeRemotePayload = async ({ key, label, value = null, options = {} }) => {
      const {
        silentSuccess = false,
        silentError = false,
        allowWhenBusy = false,
        trackBusyState = true
      } = options

      if (!isRemoteController.value) {
        if (!silentError) {
          notifyWarning('当前不可遥控', '请在手机上通过局域网 IP 地址访问后再执行命令')
        }
        return false
      }

      if (!allowWhenBusy && isRemoteBusy.value) return false

      if (trackBusyState) {
        executingRemoteCommand.value = key
      }

      try {
        const normalizedValue = value === null ? null : normalizePercentValue(value)
        const payload = normalizedValue === null ? {} : { value: normalizedValue }

        const response = await remoteAPI.sendCommand(key, payload)
        const finalValue = normalizedValue === null
          ? null
          : normalizePercentValue(response?.data?.value ?? normalizedValue)
        const valueSuffix = finalValue === null ? '' : ` ${finalValue}%`

        if (!silentSuccess) {
          notifySuccess('命令已发送', `${label}${valueSuffix} 指令已发送到主机`)
        }
        remoteStatusMessage.value = `${new Date().toLocaleTimeString()} · ${label}${valueSuffix}`
        return true
      } catch (execError) {
        const message = getRemoteErrorMessage(execError)
        if (!silentError) {
          notifyError('执行失败', message)
        }
        remoteStatusMessage.value = `${new Date().toLocaleTimeString()} · ${label} 执行失败：${message}`
        return false
      } finally {
        if (trackBusyState) {
          executingRemoteCommand.value = ''
        }
      }
    }

    const executeRemoteCommand = async (command) => {
      if (!command?.key) return false
      return executeRemotePayload({
        key: command.key,
        label: command.label
      })
    }

    const clearLiveTimers = () => {
      const brightnessState = sliderSyncState.brightness
      const volumeState = sliderSyncState.volume

      if (brightnessState.timer) {
        clearTimeout(brightnessState.timer)
        brightnessState.timer = null
      }

      if (volumeState.timer) {
        clearTimeout(volumeState.timer)
        volumeState.timer = null
      }
    }

    const getSliderState = (kind) => sliderSyncState[kind] || null

    const getSliderConfig = (kind) => {
      if (kind === 'brightness') {
        return {
          key: 'brightness_set',
          label: '亮度',
          supported: supportsBrightness.value,
          currentValue: normalizePercentValue(brightnessLevel.value)
        }
      }

      if (kind === 'volume') {
        return {
          key: 'volume_set',
          label: '音量',
          supported: supportsVolume.value,
          currentValue: normalizePercentValue(volumeLevel.value)
        }
      }

      return null
    }

    const queueLiveSliderCommit = (kind, { force = false } = {}) => {
      const state = getSliderState(kind)
      const config = getSliderConfig(kind)
      if (!state || !config || !config.supported || !isRemoteController.value) return

      state.pendingValue = config.currentValue

      const now = Date.now()
      const elapsed = now - state.lastStreamAt

      const streamNow = force || elapsed >= LIVE_SLIDER_INTERVAL_MS
      if (streamNow) {
        if (state.timer) {
          clearTimeout(state.timer)
          state.timer = null
        }

        state.lastStreamAt = now
        void flushSliderQueue(kind)
        return
      }

      const waitMs = Math.max(20, LIVE_SLIDER_INTERVAL_MS - elapsed)

      if (state.timer) {
        clearTimeout(state.timer)
      }

      state.timer = setTimeout(() => {
        state.timer = null
        state.lastStreamAt = Date.now()
        void flushSliderQueue(kind)
      }, waitMs)
    }

    const flushSliderQueue = async (kind) => {
      const state = getSliderState(kind)
      if (!state || state.inFlight) return

      const initialConfig = getSliderConfig(kind)
      if (!initialConfig || !initialConfig.supported || !isRemoteController.value) return

      state.inFlight = true

      try {
        while (state.pendingValue !== null) {
          const targetValue = normalizePercentValue(state.pendingValue)
          state.pendingValue = null

          if (state.lastSentValue !== null && targetValue === state.lastSentValue) {
            continue
          }

          const currentConfig = getSliderConfig(kind)
          if (!currentConfig || !currentConfig.supported || !isRemoteController.value) {
            break
          }

          const success = await executeRemotePayload({
            key: currentConfig.key,
            label: currentConfig.label,
            value: targetValue,
            options: {
              silentSuccess: true,
              silentError: true,
              allowWhenBusy: true,
              trackBusyState: false
            }
          })

          if (!success) {
            // 失败时保留最新目标值，避免用户最后一次拖动丢失。
            state.pendingValue = getSliderConfig(kind)?.currentValue ?? targetValue
            if (!state.timer) {
              state.timer = setTimeout(() => {
                state.timer = null
                state.lastStreamAt = Date.now()
                void flushSliderQueue(kind)
              }, LIVE_SLIDER_INTERVAL_MS)
            }
            break
          }

          state.lastSentValue = targetValue
          saveSliderState()
        }
      } finally {
        state.inFlight = false
      }

      if (state.pendingValue !== null && !state.inFlight && !state.timer) {
        state.timer = setTimeout(() => {
          state.timer = null
          state.lastStreamAt = Date.now()
          void flushSliderQueue(kind)
        }, LIVE_SLIDER_INTERVAL_MS)
      }
    }

    const clearFeedbackTimers = () => {
      if (brightnessFeedbackTimer) {
        clearTimeout(brightnessFeedbackTimer)
        brightnessFeedbackTimer = null
      }

      if (volumeFeedbackTimer) {
        clearTimeout(volumeFeedbackTimer)
        volumeFeedbackTimer = null
      }
    }

    const triggerSliderFeedback = (kind) => {
      if (isAnimationOff.value) return

      const duration = isAnimationOn.value ? 650 : isAnimationSimple.value ? 420 : 360

      if (kind === 'brightness') {
        brightnessFeedbackVisible.value = false
        if (brightnessFeedbackTimer) {
          clearTimeout(brightnessFeedbackTimer)
        }

        requestAnimationFrame(() => {
          brightnessFeedbackVisible.value = true
          brightnessFeedbackTimer = setTimeout(() => {
            brightnessFeedbackVisible.value = false
            brightnessFeedbackTimer = null
          }, duration)
        })
        return
      }

      volumeFeedbackVisible.value = false
      if (volumeFeedbackTimer) {
        clearTimeout(volumeFeedbackTimer)
      }

      requestAnimationFrame(() => {
        volumeFeedbackVisible.value = true
        volumeFeedbackTimer = setTimeout(() => {
          volumeFeedbackVisible.value = false
          volumeFeedbackTimer = null
        }, duration)
      })
    }

    const onBrightnessInput = (event) => {
      brightnessLevel.value = normalizePercentValue(event?.target?.value)
      triggerSliderFeedback('brightness')
      queueLiveSliderCommit('brightness')
    }

    const onVolumeInput = (event) => {
      volumeLevel.value = normalizePercentValue(event?.target?.value)
      triggerSliderFeedback('volume')
      queueLiveSliderCommit('volume')
    }

    const commitBrightness = async () => {
      if (!supportsBrightness.value) {
        notifyWarning('当前不可用', '当前主机不支持亮度调节')
        return
      }

      queueLiveSliderCommit('brightness', { force: true })
    }

    const commitVolume = async () => {
      if (!supportsVolume.value) {
        notifyWarning('当前不可用', '当前主机不支持音量调节')
        return
      }

      queueLiveSliderCommit('volume', { force: true })
    }

    const openPowerMenu = () => {
      if (!isRemoteController.value) {
        notifyWarning('当前不可遥控', '请在手机上通过局域网 IP 地址访问后再执行命令')
        return
      }

      showPowerMenu.value = true
    }

    const closePowerMenu = () => {
      if (isRemoteBusy.value) return
      showPowerMenu.value = false
    }

    const requestPowerCommand = (command) => {
      if (!command?.key) return
      pendingPowerCommand.value = command
      showPowerConfirm.value = true
    }

    const cancelPowerConfirm = () => {
      if (isRemoteBusy.value) return
      showPowerConfirm.value = false
      pendingPowerCommand.value = null
    }

    const confirmPowerCommand = async () => {
      if (!pendingPowerCommand.value) return

      const command = pendingPowerCommand.value
      const success = await executeRemoteCommand(command)
      if (!success) return

      showPowerConfirm.value = false
      pendingPowerCommand.value = null
      showPowerMenu.value = false
    }

    const runAction = async (key) => {
      if (!window.electron || typeof window.electron.launchSystemAction !== 'function') {
        notifyWarning('当前不可用', '请在桌面应用中执行本机系统动作')
        return
      }

      try {
        await window.electron.launchSystemAction(key)
        notifySuccess('操作已执行', '系统动作已发送')
      } catch (actionError) {
        notifyError('执行失败', '系统动作执行失败')
        console.error('执行系统动作失败:', key, actionError)
      }
    }

    onMounted(() => {
      loadSliderState()
      loadInfo()
      loadRemoteCapabilities()
    })

    onBeforeUnmount(() => {
      clearLiveTimers()
      clearFeedbackTimers()
    })

    return {
      loading,
      error,
      isElectronEnv,
      animationMode,
      isAnimationSimple,
      isRemoteController,
      isRemoteBusy,
      visiblePowerCommands,
      visibleMediaCommands,
      supportsBrightness,
      supportsVolume,
      availableCommandsCount,
      brightnessFeedbackVisible,
      volumeFeedbackVisible,
      showPowerMenu,
      showPowerConfirm,
      pendingPowerCommand,
      brightnessLevel,
      volumeLevel,
      brightnessSliderStyle,
      volumeSliderStyle,
      brightnessBubbleStyle,
      volumeBubbleStyle,
      hostNameLabel,
      hostIpLabel,
      platformLabel,
      cpuSummary,
      memorySummary,
      remoteStatusLabel,
      loadInfo,
      executeRemoteCommand,
      onBrightnessInput,
      onVolumeInput,
      commitBrightness,
      commitVolume,
      openPowerMenu,
      closePowerMenu,
      requestPowerCommand,
      cancelPowerConfirm,
      confirmPowerCommand,
      runAction
    }
  }
}
</script>

<style scoped>
.system-console {
  --cc-text-primary: #f8fafc;
  --cc-text-secondary: rgba(226, 232, 240, 0.84);
  --cc-text-tertiary: rgba(191, 219, 254, 0.72);
  --cc-panel-border: rgba(255, 255, 255, 0.2);
  --cc-panel-bg: linear-gradient(165deg, rgba(255, 255, 255, 0.24), rgba(255, 255, 255, 0.08));
  --cc-panel-shadow: 0 14px 28px rgba(2, 6, 23, 0.35);

  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
  font-family: 'SF Pro Rounded', 'SF Pro Text', 'PingFang SC', 'Segoe UI', sans-serif;
  color: var(--cc-text-primary);
}

.system-console-remote {
  position: relative;
  overflow: hidden;
  border-radius: 24px;
  padding: 16px;
  background:
    radial-gradient(circle at 8% -8%, rgba(99, 102, 241, 0.48), transparent 40%),
    radial-gradient(circle at 100% 10%, rgba(56, 189, 248, 0.35), transparent 42%),
    radial-gradient(circle at 50% 130%, rgba(45, 212, 191, 0.22), transparent 48%),
    linear-gradient(160deg, #050a17 0%, #0f172a 56%, #070d1d 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 18px 40px rgba(2, 6, 23, 0.42);
}

.system-console-remote::before,
.system-console-remote::after {
  content: '';
  position: absolute;
  pointer-events: none;
}

.system-console-remote::before {
  inset: 0;
  background:
    radial-gradient(circle at 20% 16%, rgba(255, 255, 255, 0.16), transparent 28%),
    radial-gradient(circle at 72% 84%, rgba(255, 255, 255, 0.09), transparent 40%);
  mix-blend-mode: screen;
  opacity: 0.3;
}

.system-console-remote::after {
  inset: -35% 0 35%;
  background: linear-gradient(125deg, rgba(255, 255, 255, 0.12), transparent 55%);
  transform: rotate(-5deg);
  opacity: 0.3;
}

.system-console-remote > * {
  position: relative;
  z-index: 1;
}

.sc-header {
  border-radius: 20px;
  border: 1px solid var(--cc-panel-border);
  padding: 12px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: var(--cc-panel-bg);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(20px) saturate(132%);
}

.sc-header-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sc-eyebrow {
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--cc-text-tertiary);
}

.sc-header-main h2 {
  margin: 0;
  font-size: 24px;
  line-height: 1;
  font-weight: 650;
}

.sc-subtitle {
  margin: 0;
  font-size: 12px;
  color: var(--cc-text-secondary);
}

.sc-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sc-mode-chip {
  border-radius: 999px;
  min-height: 30px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  letter-spacing: 0.1em;
  border: 1px solid rgba(148, 163, 184, 0.56);
  background: linear-gradient(160deg, rgba(56, 189, 248, 0.34), rgba(99, 102, 241, 0.24));
  color: #f0f9ff;
}

.sc-refresh {
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.42);
  background: linear-gradient(160deg, rgba(15, 23, 42, 0.9), rgba(30, 41, 59, 0.78));
  color: #e2e8f0;
  min-height: 32px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.sc-refresh:disabled {
  opacity: 0.56;
  cursor: not-allowed;
}

.sc-error {
  margin: 0;
  border-radius: 12px;
  border: 1px solid rgba(248, 113, 113, 0.52);
  background: rgba(127, 29, 29, 0.38);
  color: #fecaca;
  padding: 10px 12px;
  font-size: 12px;
}

.sc-body {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 12px;
  min-height: 0;
}

.sc-card {
  border-radius: 20px;
  border: 1px solid var(--cc-panel-border);
  padding: 14px;
  background: var(--cc-panel-bg);
  box-shadow: var(--cc-panel-shadow), inset 0 1px 0 rgba(255, 255, 255, 0.2);
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.sc-card h3 {
  margin: 0;
  font-size: 15px;
  color: var(--cc-text-secondary);
  font-weight: 600;
}

.sc-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.sc-item {
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  background: rgba(15, 23, 42, 0.4);
}

.sc-label {
  font-size: 11px;
  color: var(--cc-text-tertiary);
}

.sc-value {
  font-size: 13px;
}

.sc-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sc-action {
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(15, 23, 42, 0.46);
  color: var(--cc-text-primary);
  padding: 11px;
  text-align: left;
  cursor: pointer;
}

.sc-action-title {
  display: block;
  font-size: 13px;
  font-weight: 600;
}

.sc-action-desc {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--cc-text-tertiary);
}

.sc-hint {
  margin: 0;
  font-size: 11px;
  color: var(--cc-text-tertiary);
}

.cc-shell {
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cc-warning {
  border-radius: 16px;
  border: 1px solid rgba(245, 158, 11, 0.5);
  background: linear-gradient(160deg, rgba(120, 53, 15, 0.46), rgba(146, 64, 14, 0.34));
  color: #fde68a;
  padding: 10px 12px;
  font-size: 12px;
}

.cc-ios-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.86fr);
  grid-template-areas:
    'media focus'
    'media sliders'
    'safety sliders'
    'status status';
  gap: 12px;
}

.cc-panel {
  border-radius: 22px;
  border: 1px solid var(--cc-panel-border);
  background: var(--cc-panel-bg);
  box-shadow: var(--cc-panel-shadow), inset 0 1px 0 rgba(255, 255, 255, 0.24);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  backdrop-filter: blur(20px) saturate(135%);
}

.cc-panel h3 {
  margin: 0;
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--cc-text-secondary);
}

.cc-panel-media {
  grid-area: media;
  min-height: 220px;
}

.cc-panel-focus {
  grid-area: focus;
  min-height: 86px;
  border-radius: 999px;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}

.cc-panel-sliders {
  grid-area: sliders;
  min-height: 300px;
}

.cc-panel-safety {
  grid-area: safety;
  min-height: 104px;
}

.cc-panel-status {
  grid-area: status;
  border-radius: 24px;
}

.cc-tile-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cc-tile-header h3 {
  margin: 0;
  font-size: 34px;
  line-height: 1;
  letter-spacing: 0;
  text-transform: none;
  font-weight: 660;
  color: #f8fafc;
}

.cc-tile-badge {
  border-radius: 999px;
  min-height: 26px;
  padding: 0 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  letter-spacing: 0.12em;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(15, 23, 42, 0.34);
}

.cc-media-subtitle {
  margin: -2px 0 0;
  font-size: 12px;
  color: var(--cc-text-tertiary);
}

.cc-media-foot {
  margin: auto 0 0;
  font-size: 11px;
  color: var(--cc-text-tertiary);
}

.cc-focus-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  background: rgba(59, 130, 246, 0.24);
  border: 1px solid rgba(255, 255, 255, 0.24);
}

.cc-focus-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.cc-focus-copy strong {
  font-size: 16px;
  line-height: 1.12;
}

.cc-focus-copy span {
  font-size: 12px;
  color: var(--cc-text-tertiary);
}

.cc-pillars-wrap {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  flex: 1;
}

.cc-pillar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.cc-pillar-shell {
  width: 100%;
  min-height: 226px;
  border-radius: 32px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: linear-gradient(180deg, rgba(248, 250, 252, 0.2), rgba(148, 163, 184, 0.14));
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cc-pillar-shell.is-feedback {
  box-shadow: 0 0 0 2px rgba(191, 219, 254, 0.45);
}

.cc-pillar-icon {
  position: absolute;
  bottom: 14px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 20px;
  pointer-events: none;
}

.cc-pillar-label {
  font-size: 12px;
  color: var(--cc-text-secondary);
  font-weight: 600;
}

.cc-slider-track {
  position: relative;
  padding-top: 0;
}

.cc-slider {
  --fill: 50%;
  width: 168px;
  height: 34px;
  border-radius: 999px;
  background: linear-gradient(
    90deg,
    rgba(248, 250, 252, 0.95) 0%,
    rgba(241, 245, 249, 0.95) var(--fill),
    rgba(148, 163, 184, 0.35) var(--fill),
    rgba(148, 163, 184, 0.35) 100%
  );
  appearance: none;
  -webkit-appearance: none;
  outline: none;
}

.cc-slider-vertical {
  transform: rotate(-90deg);
  transform-origin: center;
}

.cc-slider-bubble {
  position: absolute;
  top: 0;
  transform: translate(-50%, 8px) scale(0.86);
  opacity: 0;
  min-width: 56px;
  text-align: center;
  border-radius: 999px;
  padding: 4px 10px;
  background: rgba(15, 23, 42, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.36);
  color: #f8fafc;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
  pointer-events: none;
}

.cc-slider-bubble.is-visible {
  opacity: 1;
  transform: translate(-50%, 0) scale(1);
}

.cc-slider-track.is-feedback .cc-slider {
  box-shadow: 0 0 0 2px rgba(191, 219, 254, 0.45);
}

.cc-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid rgba(15, 23, 42, 0.18);
  background: radial-gradient(circle at 30% 28%, #ffffff, #dbeafe 72%);
  box-shadow: 0 5px 14px rgba(15, 23, 42, 0.35);
}

.cc-slider::-moz-range-thumb {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid rgba(15, 23, 42, 0.18);
  background: radial-gradient(circle at 30% 28%, #ffffff, #dbeafe 72%);
  box-shadow: 0 5px 14px rgba(15, 23, 42, 0.35);
}

.cc-slider:disabled {
  opacity: 0.56;
  cursor: not-allowed;
}

.cc-slider-note {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--cc-text-tertiary);
}

.cc-media-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 68px));
  justify-content: center;
  gap: 10px;
  margin-top: auto;
}

.cc-media-btn {
  border: none;
  border-radius: 50%;
  width: 68px;
  height: 68px;
  background: radial-gradient(circle at 24% 16%, rgba(255, 255, 255, 0.3), transparent 65%),
    linear-gradient(165deg, rgba(59, 130, 246, 0.92), rgba(37, 99, 235, 0.85));
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
}

.cc-media-icon {
  font-size: 28px;
  line-height: 1;
}

.cc-media-label {
  display: none;
}

.cc-power-entry {
  border: none;
  border-radius: 999px;
  min-height: 54px;
  background: radial-gradient(circle at 20% 16%, rgba(255, 255, 255, 0.25), transparent 62%),
    linear-gradient(160deg, rgba(251, 146, 60, 0.92), rgba(194, 65, 12, 0.88));
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.24);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24);
}

.cc-power-entry-icon {
  font-size: 17px;
}

.cc-power-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.cc-power-btn {
  border: none;
  border-radius: 14px;
  min-height: 46px;
  background: linear-gradient(160deg, rgba(248, 113, 113, 0.94), rgba(220, 38, 38, 0.9));
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.cc-media-btn:disabled,
.cc-power-entry:disabled,
.cc-power-btn:disabled {
  opacity: 0.58;
  cursor: not-allowed;
}

.cc-modal {
  position: fixed;
  inset: 0;
  z-index: 100110;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 22px;
}

.cc-modal-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(2, 6, 23, 0.62);
  backdrop-filter: blur(7px);
}

.cc-modal-card {
  position: relative;
  z-index: 1;
  width: min(460px, calc(100vw - 32px));
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: linear-gradient(165deg, rgba(15, 23, 42, 0.95), rgba(30, 41, 59, 0.86));
  box-shadow: 0 24px 46px rgba(2, 6, 23, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.2);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cc-modal-card-confirm {
  width: min(400px, calc(100vw - 32px));
}

.cc-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.cc-modal-header h4,
.cc-modal-card h4 {
  margin: 0;
  font-size: 18px;
}

.cc-modal-close {
  border: none;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.9);
  color: #e2e8f0;
  width: 32px;
  height: 32px;
  cursor: pointer;
}

.cc-modal-tip {
  margin: 0;
  font-size: 12px;
  color: var(--cc-text-secondary);
}

.cc-modal-tip-strong {
  font-size: 18px;
  font-weight: 700;
  color: var(--cc-text-primary);
}

.cc-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.cc-confirm-btn {
  border: none;
  border-radius: 12px;
  min-width: 96px;
  min-height: 38px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.cc-confirm-cancel {
  background: rgba(51, 65, 85, 0.92);
  color: #f1f5f9;
}

.cc-confirm-run {
  background: linear-gradient(160deg, rgba(248, 113, 113, 0.95), rgba(220, 38, 38, 0.92));
  color: #fff;
}

.cc-confirm-btn:disabled,
.cc-modal-close:disabled {
  opacity: 0.58;
  cursor: not-allowed;
}

.cc-status-strip {
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(15, 23, 42, 0.36);
  padding: 10px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}

.cc-status-strip + .cc-status-strip {
  margin-top: 6px;
}

.cc-status-strip span {
  color: var(--cc-text-tertiary);
}

.cc-status-strip strong {
  color: var(--cc-text-primary);
  font-weight: 650;
}

.cc-status-hint {
  margin: 0;
  font-size: 11px;
  color: var(--cc-text-tertiary);
  line-height: 1.6;
}

.animation-simple .cc-slider,
.animation-simple .cc-slider-track,
.animation-simple .cc-slider-bubble,
.animation-simple .cc-pillar-shell,
.animation-simple .cc-panel,
.animation-simple .cc-media-btn,
.animation-simple .cc-power-entry,
.animation-simple .cc-power-btn,
.animation-simple .cc-modal-card {
  transition: all 0.16s ease;
}

.animation-simple .cc-slider-bubble {
  transition: left 0.08s linear, opacity 0.14s ease, transform 0.14s ease;
}

.animation-on .cc-panel,
.animation-on .cc-media-btn,
.animation-on .cc-power-entry,
.animation-on .cc-power-btn,
.animation-on .cc-modal-card,
.animation-on .cc-slider,
.animation-on .cc-slider-track,
.animation-on .cc-slider-bubble,
.animation-on .cc-pillar-shell {
  transition: all 0.24s cubic-bezier(0.22, 0.61, 0.36, 1);
}

.animation-on .cc-panel {
  animation: ccPanelRise 0.36s cubic-bezier(0.22, 0.61, 0.36, 1) both;
}

.animation-on .cc-pillar-shell.is-feedback {
  animation: ccSliderPulse 0.38s ease;
}

.animation-on .cc-media-btn:hover,
.animation-on .cc-power-entry:hover,
.animation-on .cc-power-btn:hover,
.animation-on .sc-refresh:hover {
  transform: translateY(-1px);
}

.animation-off .cc-slider,
.animation-off .cc-slider-track,
.animation-off .cc-slider-bubble,
.animation-off .cc-panel,
.animation-off .cc-media-btn,
.animation-off .cc-power-entry,
.animation-off .cc-power-btn,
.animation-off .cc-pillar-shell,
.animation-off .cc-modal-card,
.animation-off .cc-confirm-btn,
.animation-off .sc-refresh {
  transition: none !important;
  animation: none !important;
}

.animation-off .cc-slider-bubble {
  opacity: 0 !important;
  transform: translate(-50%, 8px) scale(0.85) !important;
}

@keyframes ccSliderPulse {
  0% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(147, 197, 253, 0.32);
  }
  50% {
    transform: scale(1.014);
    box-shadow: 0 0 0 4px rgba(147, 197, 253, 0.28);
  }
  100% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(147, 197, 253, 0.2);
  }
}

@keyframes ccPanelRise {
  0% {
    opacity: 0;
    transform: translateY(10px) scale(0.986);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

:global(html[data-theme='light']) .system-console {
  --cc-text-primary: #0f172a;
  --cc-text-secondary: rgba(15, 23, 42, 0.82);
  --cc-text-tertiary: rgba(30, 41, 59, 0.64);
  --cc-panel-border: rgba(148, 163, 184, 0.35);
  --cc-panel-bg: linear-gradient(165deg, rgba(255, 255, 255, 0.84), rgba(255, 255, 255, 0.62));
  --cc-panel-shadow: 0 14px 26px rgba(148, 163, 184, 0.25);
}

:global(html[data-theme='light']) .system-console-remote {
  background:
    radial-gradient(circle at 8% -8%, rgba(99, 102, 241, 0.2), transparent 40%),
    radial-gradient(circle at 100% 8%, rgba(56, 189, 248, 0.18), transparent 44%),
    radial-gradient(circle at 50% 130%, rgba(45, 212, 191, 0.14), transparent 50%),
    linear-gradient(160deg, #dbeafe 0%, #e2e8f0 55%, #f1f5f9 100%);
}

:global(html[data-theme='light']) .cc-status-strip,
:global(html[data-theme='light']) .sc-item,
:global(html[data-theme='light']) .sc-action {
  background: rgba(255, 255, 255, 0.5);
}

:global(html[data-theme='light']) .cc-pillar-shell {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.95), rgba(203, 213, 225, 0.42));
}

:global(html[data-theme='light']) .cc-slider-bubble {
  background: rgba(248, 250, 252, 0.98);
  color: #0f172a;
  border-color: rgba(148, 163, 184, 0.44);
}

@media (max-width: 980px) {
  .sc-body,
  .cc-ios-grid {
    grid-template-columns: 1fr;
  }

  .cc-ios-grid {
    grid-template-areas:
      'focus'
      'media'
      'sliders'
      'safety'
      'status';
  }
}

@media (max-width: 640px) {
  .system-console-remote {
    border-radius: 16px;
    padding: 12px;
  }

  .sc-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .sc-header-actions {
    width: 100%;
    justify-content: space-between;
  }

  .cc-media-row {
    grid-template-columns: repeat(3, minmax(0, 64px));
  }

  .cc-power-grid {
    grid-template-columns: 1fr;
  }

  .cc-pillars-wrap {
    grid-template-columns: 1fr 1fr;
  }

  .cc-confirm-actions {
    flex-direction: column;
  }
}
</style>
