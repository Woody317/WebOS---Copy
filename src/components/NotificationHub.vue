<template>
  <Transition name="hub-fade">
    <div v-if="visible" class="hub-overlay" :class="overlayMotionClass" @click.self="handleBackgroundClick">
      <div class="hub-noise"></div>

      <!-- 右上角关闭按钮 -->
      <button class="hub-close-btn" type="button" @click.stop="handleCloseClick" title="关闭">
        ✕
      </button>

      <header class="hub-topbar" :class="{ 'is-active': panelsVisible }">
        <div class="hub-top-left">
          <button class="hub-gear-btn" type="button" @click.stop="emitSettings" title="打开设置">
            ⚙
          </button>
          <div class="hub-resource-pill">
            <span class="hub-resource-dot"></span>
            <span>{{ dateText }}</span>
          </div>
          <div class="hub-resource-pill">
            <span class="hub-resource-label">消息</span>
            <span class="hub-resource-value">{{ messages.length }}</span>
          </div>
        </div>

        <div v-if="latestMessage" class="hub-news-card">
          <div class="hub-news-tag">BREAKING</div>
          <div class="hub-news-title">{{ latestMessage.title }}</div>
          <div class="hub-news-text">{{ latestMessage.message || '收到一条新的系统消息' }}</div>
        </div>
      </header>

      <!-- 飞行中的头像/圆盘容器 -->
      <div class="hub-center" :class="centerStateClass">
        <div class="hub-center-orbit hub-center-orbit-outer"></div>
        <div class="hub-center-orbit hub-center-orbit-inner"></div>

        <div ref="centerCircleRef" class="hub-center-circle" :style="{ transform: centerTransform }">
          <!-- 头像与圆盘内容的交叉渐变区域：用两个层叠元素控制 -->
          <img
            v-if="avatarUrl"
            :src="avatarUrl"
            alt="Avatar"
            class="hub-center-avatar"
            :class="{ 'is-fading-out': centerPhase === 'to-hub' }"
          />
          <div class="hub-center-map" :class="{ 'is-fading-in': centerPhase === 'to-hub' }"></div>
        </div>
      </div>

      <!-- 左侧消息与设置区域 -->
      <div class="hub-left" :class="{ 'is-active': panelsVisible }">
        <div class="hub-left-header">
          <span class="hub-left-title">消息中心</span>
        </div>
        <div
          ref="messageListRef"
          class="hub-left-list"
          :class="{ 'is-scrolling': isMessageListScrolling }"
          @wheel.prevent="handleMessageListWheel"
        >
          <div
            v-for="entry in renderedOrbitItems"
            :key="entry.item.id"
            class="hub-message-item"
            :class="[`is-${entry.item.type}`, { 'is-closing': !!closingMessageMap[entry.item.id] }]"
            :ref="(el) => setMessageItemRef(entry.item.id, el)"
            :style="getMessageItemStyle(entry.item.id)"
          >
            <div
              class="hub-message-main"
              :ref="(el) => setMessageMainRef(entry.item.id, el)"
              :style="getMessageArcStyle(entry.item.id)"
            >
              <div class="hub-message-top">
                <span class="hub-message-icon">{{ entry.item.icon || '📢' }}</span>
                <span class="hub-message-title">{{ entry.item.title }}</span>
                <div class="hub-message-top-actions">
                  <span class="hub-message-badge">{{ messageTypeLabel(entry.item.type) }}</span>
                  <button class="hub-message-close" type="button" @click.stop="removeMessage(entry.item.id)">
                    ✕
                  </button>
                </div>
              </div>
              <div class="hub-message-meta">{{ entry.item.time }}</div>
              <div v-if="entry.item.message" class="hub-message-text">{{ entry.item.message }}</div>
            </div>
          </div>

          <div v-if="!messages.length" class="hub-empty">
            <p>暂时没有消息</p>
          </div>
        </div>
      </div>

      <!-- 左下用户卡片 + 电源键 -->
      <div class="hub-user" :class="{ 'is-active': panelsVisible }">
        <button class="hub-power-btn" type="button" @click.stop="emitLogout" title="退出登录">
          ⏻
        </button>
        <div class="hub-user-card">
          <div class="hub-user-avatar-wrapper">
            <img
              v-if="avatarUrl"
              :src="avatarUrl"
              alt="User"
              class="hub-user-avatar"
            />
            <div v-else class="hub-user-avatar hub-user-avatar-fallback">U</div>
          </div>
          <div class="hub-user-info">
            <div class="hub-user-name">{{ deviceName }}</div>
            <div class="hub-user-time">{{ timeText }}</div>
            <div class="hub-user-progress">
              <div class="hub-user-progress-bar">
                <div class="hub-user-progress-fill" :style="{ width: minuteProgress + '%' }"></div>
              </div>
            </div>
            <button class="hub-avatar-change-btn" type="button" @click.stop="triggerAvatarUpload">
              更改头像
            </button>
          </div>
        </div>

        <input
          ref="avatarInputRef"
          class="hub-avatar-input"
          type="file"
          accept="image/*"
          @change="handleAvatarChange"
        >
      </div>

      <!-- 右侧占位功能区 -->
      <div class="hub-right" :class="{ 'is-active': panelsVisible }">
        <button
          v-for="slot in rightSlots"
          :key="slot.id"
          type="button"
          class="hub-right-item"
          :aria-label="slot.label"
          @click="handleRightSlotClick(slot)"
        >
          <div class="hub-right-icon">{{ slot.icon }}</div>
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch, nextTick } from 'vue'
import { useTheme } from '../api/theme.js'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  avatarUrl: {
    type: String,
    default: ''
  },
  deviceName: {
    type: String,
    default: 'User'
  },
  animationMode: {
    type: String,
    default: 'on'
  },
  startX: {
    type: Number,
    default: null
  },
  startY: {
    type: Number,
    default: null
  }
})

const emit = defineEmits(['update:modelValue', 'logout', 'open-settings', 'avatar-change'])

const visible = ref(false)
const centerPhase = ref('idle') // 'idle' | 'to-hub' | 'to-avatar'
const panelsVisible = ref(false)
const now = ref(new Date())
let clockTimer = null

const HUB_OPEN_ANIM_DURATION_MS = 650
const ORBIT_BOW_FACTOR = 0.66
const ORBIT_LEFT_OFFSET = -90
const ORBIT_ARC_SPAN_RATIO = 0.88
const ORBIT_TRACK_GAP = 30
const ORBIT_FIXED_OPACITY = 0.92
const ORBIT_VISIBLE_SLOTS = 6
const ORBIT_BUFFER_SLOTS = 1
const ORBIT_STEP_ANIM_MS = 240
const ORBIT_WHEEL_COOLDOWN_MS = 72
const ORBIT_STEP_ANIM_SIMPLE_MS = 140
const ORBIT_WHEEL_COOLDOWN_SIMPLE_MS = 58
const ORBIT_WHEEL_COOLDOWN_OFF_MS = 42
const ORBIT_ITEM_WIDTH_RATIO = 0.76
const ORBIT_SLOT_TOP_PADDING = 24
const ORBIT_SLOT_BOTTOM_PADDING = 28

const centerTransform = ref('translate3d(0, 0, 0) scale(1)')
const centerCircleRef = ref(null)
const messageListRef = ref(null)
const isMessageListScrolling = ref(false)
const orbitStartIndex = ref(0)
const orbitAnchors = ref([])
let orbitAnimTimer = null
let orbitWheelCooldownTimer = null

const messageItemRefs = new Map()
const messageMainRefs = new Map()
const messageArcStyles = ref({})
const messageOrbitStyles = ref({})
let arcAnimationFrame = null
const closingMessageMap = ref({})
const closeMessageTimers = new Map()

const { theme, toggleTheme } = useTheme()

const rightSlots = computed(() => [
  {
    id: 'manual',
    label: theme.value === 'dark' ? '切换到浅色模式' : '切换到深色模式',
    icon: theme.value === 'dark' ? '☀' : '☾'
  },
  { id: 'pass', label: '通行证', icon: '◬' },
  { id: 'region', label: '地区建设', icon: '◪' },
  { id: 'friends', label: '好友', icon: '◩' },
  { id: 'forge', label: '装备加工', icon: '◭' },
  { id: 'team', label: '编队', icon: '◮' },
  { id: 'archive', label: '档案库', icon: '◎' },
  { id: 'road', label: '光荣之路', icon: '◧' }
])

const handleRightSlotClick = (slot) => {
  if (!slot) return
  if (slot.id === 'manual') {
    toggleTheme()
  }
}

const messages = ref([])
let messageId = 0

const centerStateClass = computed(() => {
  if (!visible.value) return ''
  return 'hub-center-active'
})

const effectiveAnimationMode = computed(() => {
  const mode = String(props.animationMode || 'on')
  if (mode === 'off' || mode === 'simple' || mode === 'on') {
    return mode
  }
  return 'on'
})

const isMotionOff = computed(() => effectiveAnimationMode.value === 'off')
const isMotionSimple = computed(() => effectiveAnimationMode.value === 'simple')

const orbitStepDurationMs = computed(() => {
  if (isMotionOff.value) return 0
  if (isMotionSimple.value) return ORBIT_STEP_ANIM_SIMPLE_MS
  return ORBIT_STEP_ANIM_MS
})

const orbitWheelCooldownMs = computed(() => {
  if (isMotionOff.value) return ORBIT_WHEEL_COOLDOWN_OFF_MS
  if (isMotionSimple.value) return ORBIT_WHEEL_COOLDOWN_SIMPLE_MS
  return ORBIT_WHEEL_COOLDOWN_MS
})

const hubOpenDurationMs = computed(() => {
  if (isMotionOff.value) return 0
  if (isMotionSimple.value) return 360
  return HUB_OPEN_ANIM_DURATION_MS
})

const hubCloseDurationMs = computed(() => {
  const open = hubOpenDurationMs.value
  if (open <= 0) return 0
  return Math.round(open / 1.1)
})

const messageCloseDurationMs = computed(() => {
  if (isMotionOff.value) return 0
  if (isMotionSimple.value) return 180
  return 300
})

const overlayMotionClass = computed(() => ({
  'is-motion-off': isMotionOff.value,
  'is-motion-simple': isMotionSimple.value,
  'is-motion-on': effectiveAnimationMode.value === 'on'
}))

const latestMessage = computed(() => messages.value[0] || null)

const maxOrbitStart = computed(() => {
  return Math.max(0, messages.value.length - ORBIT_VISIBLE_SLOTS)
})

const renderedOrbitItems = computed(() => {
  if (!messages.value.length) return []

  const minIndex = Math.max(0, orbitStartIndex.value - ORBIT_BUFFER_SLOTS)
  const maxIndex = Math.min(
    messages.value.length,
    orbitStartIndex.value + ORBIT_VISIBLE_SLOTS + ORBIT_BUFFER_SLOTS
  )

  return messages.value.slice(minIndex, maxIndex).map((item, offset) => ({
    item,
    listIndex: minIndex + offset
  }))
})

const timeText = computed(() => {
  const hh = String(now.value.getHours()).padStart(2, '0')
  const mm = String(now.value.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
})

const dateText = computed(() => {
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][now.value.getDay()]
  const year = now.value.getFullYear()
  const month = now.value.getMonth() + 1
  const day = now.value.getDate()
  return `${weekday} ${year}.${month}.${day}`
})

const minuteProgress = computed(() => {
  const m = now.value.getMinutes()
  return Math.round((m / 60) * 100)
})

const syncClock = () => {
  now.value = new Date()
}

const computeStartTransform = () => {
  if (typeof window === 'undefined') {
    return 'translate3d(0, 0, 0) scale(1)'
  }

  const centerX = window.innerWidth / 2
  const centerY = window.innerHeight / 2

  let sx = props.startX
  let sy = props.startY

  if (sx == null || sy == null) {
    // 退化为右上角大致位置
    sx = window.innerWidth - 60
    sy = 40
  }

  const dx = sx - centerX
  const dy = sy - centerY

  return `translate3d(${dx}px, ${dy}px, 0) scale(0.2)`
}

const AVATAR_STORAGE_KEY = 'webos_user_avatar'

const avatarInputRef = ref(null)

const triggerAvatarUpload = () => {
  avatarInputRef.value?.click()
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
    if (!result) return

    try {
      localStorage.setItem(AVATAR_STORAGE_KEY, result)
    } catch (e) {}

    emit('avatar-change', result)
  }
  reader.readAsDataURL(file)
  event.target.value = ''
}

const handleBackgroundClick = () => {
  emit('update:modelValue', false)
}

const handleCloseClick = () => {
  emit('update:modelValue', false)
}

const emitLogout = () => {
  emit('logout')
}

const emitSettings = () => {
  emit('open-settings')
  emit('update:modelValue', false)
}

const clearClosingState = (id) => {
  if (!closingMessageMap.value[id]) return
  const next = { ...closingMessageMap.value }
  delete next[id]
  closingMessageMap.value = next
}

const clearCloseTimer = (id) => {
  const timer = closeMessageTimers.get(id)
  if (!timer) return
  clearTimeout(timer)
  closeMessageTimers.delete(id)
}

const removeMessageImmediately = (id) => {
  clearCloseTimer(id)
  clearClosingState(id)

  const index = messages.value.findIndex((m) => m.id === id)
  if (index !== -1) {
    messages.value.splice(index, 1)
    if (index < orbitStartIndex.value) {
      orbitStartIndex.value = Math.max(0, orbitStartIndex.value - 1)
    }
  }

  messageItemRefs.delete(id)
  messageMainRefs.delete(id)

  if (messageArcStyles.value[id]) {
    const nextArcStyles = { ...messageArcStyles.value }
    delete nextArcStyles[id]
    messageArcStyles.value = nextArcStyles
  }

  if (messageOrbitStyles.value[id]) {
    const nextOrbitStyles = { ...messageOrbitStyles.value }
    delete nextOrbitStyles[id]
    messageOrbitStyles.value = nextOrbitStyles
  }
}

const removeMessage = (id) => {
  const exists = messages.value.some((m) => m.id === id)
  if (!exists || closingMessageMap.value[id]) return

  closingMessageMap.value = {
    ...closingMessageMap.value,
    [id]: true
  }

  scheduleArcUpdate()

  const timer = setTimeout(() => {
    removeMessageImmediately(id)
    nextTick(() => {
      scheduleArcUpdate()
    })
  }, messageCloseDurationMs.value)

  closeMessageTimers.set(id, timer)
}

const getCenterCircleMetrics = () => {
  if (centerCircleRef.value) {
    const rect = centerCircleRef.value.getBoundingClientRect()
    return {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      radius: rect.width / 2
    }
  }

  const size = Math.min(window.innerWidth, window.innerHeight) * 0.58
  return {
    cx: window.innerWidth / 2,
    cy: window.innerHeight / 2,
    radius: size / 2
  }
}

const buildMessageArcStyle = (rect, center) => {
  const sampleCount = 8
  const points = []
  let maxInset = 0
  const topSafePx = Math.min(34, rect.height * 0.56)
  const bottomBlendPx = Math.min(10, rect.height * 0.2)

  for (let i = 0; i <= sampleCount; i += 1) {
    const t = i / sampleCount
    const localY = rect.height * t
    const y = rect.top + localY
    const dy = y - center.cy

    let inset = 0
    if (Math.abs(dy) < center.radius) {
      const xArc = center.cx - Math.sqrt(Math.max(0, center.radius * center.radius - dy * dy))
      inset = Math.max(0, rect.right - xArc)
    }

    // Header safety area: keep badge/close controls outside the arc cut.
    if (localY < topSafePx) {
      const ratio = localY / Math.max(topSafePx, 1)
      inset *= ratio * ratio
    }

    if (rect.height - localY < bottomBlendPx) {
      const ratio = (rect.height - localY) / Math.max(bottomBlendPx, 1)
      inset *= 0.45 + ratio * 0.55
    }

    inset = Math.min(inset, rect.width * 0.62)
    maxInset = Math.max(maxInset, inset)

    const xPercent = 100 - (inset / rect.width) * 100
    points.push(`${xPercent.toFixed(2)}% ${(t * 100).toFixed(2)}%`)
  }

  const clipPath = `polygon(0% 0%, ${points.join(', ')}, 0% 100%)`
  const dynamicPad = Math.round(Math.min(24, maxInset * 0.22))
  const minControlPad = Math.min(56, rect.width * 0.34)

  return {
    '--msg-clip-path': clipPath,
    '--msg-control-pad': `${Math.max(minControlPad, 12 + dynamicPad)}px`
  }
}

const clampOrbitStartIndex = () => {
  if (orbitStartIndex.value < 0) {
    orbitStartIndex.value = 0
    return
  }

  if (orbitStartIndex.value > maxOrbitStart.value) {
    orbitStartIndex.value = maxOrbitStart.value
  }
}

const computeOrbitAnchors = () => {
  if (typeof window === 'undefined') return
  if (!messageListRef.value) return

  const listRect = messageListRef.value.getBoundingClientRect()
  const center = getCenterCircleMetrics()
  const slotTopPad = Math.min(64, Math.max(ORBIT_SLOT_TOP_PADDING, listRect.height * 0.08))
  const slotBottomPad = Math.min(64, Math.max(ORBIT_SLOT_BOTTOM_PADDING, listRect.height * 0.1))
  const slotSpan = Math.max(1, listRect.height - slotTopPad - slotBottomPad)
  const slotStep = ORBIT_VISIBLE_SLOTS > 1 ? slotSpan / (ORBIT_VISIBLE_SLOTS - 1) : 0
  const slotWidth = listRect.width * ORBIT_ITEM_WIDTH_RATIO
  const baseLeft = listRect.right - slotWidth
  const baseRight = baseLeft + slotWidth
  const trackSafeLeft = listRect.left + 8
  // Guard only against the whole pill being shifted out of the list viewport.
  const minShiftForTrack = trackSafeLeft - baseRight
  // Avoid flattening all slots at a hardcoded value when layout gets wider.
  const maxShiftForTrack = center.cx - ORBIT_TRACK_GAP - baseRight
  const maxArcDy = Math.max(center.radius - 1, 0)
  const nextAnchors = []

  for (let i = 0; i < ORBIT_VISIBLE_SLOTS; i += 1) {
    const slotCenterY = listRect.top + slotTopPad + slotStep * i
    const normalizedSlot = ORBIT_VISIBLE_SLOTS > 1
      ? (i / (ORBIT_VISIBLE_SLOTS - 1)) * 2 - 1
      : 0
    const arcDy = Math.max(
      -maxArcDy,
      Math.min(maxArcDy, normalizedSlot * center.radius * ORBIT_ARC_SPAN_RATIO * ORBIT_BOW_FACTOR)
    )
    const xArc = center.cx - Math.sqrt(Math.max(0, center.radius * center.radius - arcDy * arcDy))

    let shift = xArc - ORBIT_TRACK_GAP - baseRight + ORBIT_LEFT_OFFSET
    shift = Math.max(-220, Math.min(maxShiftForTrack, shift))
    shift = Math.max(minShiftForTrack, shift)

    const depth = 120 - Math.round((Math.abs(arcDy) / Math.max(center.radius, 1)) * 52)

    nextAnchors.push({
      top: slotCenterY - listRect.top,
      shift,
      z: Math.max(60, depth),
      opacity: ORBIT_FIXED_OPACITY
    })
  }

  orbitAnchors.value = nextAnchors
}

const buildOrbitStyleForSlot = (slotIndex) => {
  const anchors = orbitAnchors.value
  if (!anchors.length) return null

  const first = anchors[0]
  const last = anchors[anchors.length - 1]
  const slotStep = anchors.length > 1 ? anchors[1].top - anchors[0].top : 74

  if (slotIndex < 0) {
    const offset = Math.abs(slotIndex)
    return {
      '--msg-slot-top': `${(first.top - slotStep * offset).toFixed(1)}px`,
      '--msg-track-shift': `${(first.shift - 8 * offset).toFixed(1)}px`,
      '--msg-item-opacity': '0',
      '--msg-z': '42',
      'pointer-events': 'none'
    }
  }

  if (slotIndex >= ORBIT_VISIBLE_SLOTS) {
    const offset = slotIndex - ORBIT_VISIBLE_SLOTS + 1
    return {
      '--msg-slot-top': `${(last.top + slotStep * offset).toFixed(1)}px`,
      '--msg-track-shift': `${(last.shift + 6 * offset).toFixed(1)}px`,
      '--msg-item-opacity': '0',
      '--msg-z': '42',
      'pointer-events': 'none'
    }
  }

  const anchor = anchors[slotIndex]
  return {
    '--msg-slot-top': `${anchor.top.toFixed(1)}px`,
    '--msg-track-shift': `${anchor.shift.toFixed(1)}px`,
    '--msg-item-opacity': anchor.opacity.toFixed(3),
    '--msg-z': String(anchor.z),
    'pointer-events': 'auto'
  }
}

const rebuildOrbitStyles = () => {
  const nextOrbitStyles = {}

  renderedOrbitItems.value.forEach(({ item, listIndex }) => {
    const slotIndex = listIndex - orbitStartIndex.value
    const style = buildOrbitStyleForSlot(slotIndex)
    if (style) {
      nextOrbitStyles[item.id] = style
    }
  })

  messageOrbitStyles.value = nextOrbitStyles
}

const updateMessageArcStyles = () => {
  if (typeof window === 'undefined') return
  if (!messageListRef.value) return

  const listEl = messageListRef.value
  const listRect = listEl.getBoundingClientRect()
  const center = getCenterCircleMetrics()
  const nextArcStyles = {}

  messageMainRefs.forEach((el, id) => {
    const rect = el.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    if (rect.bottom < listRect.top - 24 || rect.top > listRect.bottom + 24) return
    nextArcStyles[id] = buildMessageArcStyle(rect, center)
  })

  messageArcStyles.value = nextArcStyles
}

const scheduleArcUpdate = () => {
  if (!visible.value) return

  if (arcAnimationFrame) {
    return
  }

  arcAnimationFrame = requestAnimationFrame(() => {
    arcAnimationFrame = null
    updateMessageArcStyles()
  })
}

const refreshOrbitLayout = () => {
  computeOrbitAnchors()
  rebuildOrbitStyles()
  scheduleArcUpdate()
}

const setMessageMainRef = (id, el) => {
  if (el) {
    messageMainRefs.set(id, el)
  } else {
    messageMainRefs.delete(id)
  }
  scheduleArcUpdate()
}

const setMessageItemRef = (id, el) => {
  if (el) {
    messageItemRefs.set(id, el)
  } else {
    messageItemRefs.delete(id)
  }
  scheduleArcUpdate()
}

const getMessageArcStyle = (id) => {
  return messageArcStyles.value[id] || null
}

const getMessageItemStyle = (id) => {
  return messageOrbitStyles.value[id] || null
}

const stepOrbit = (direction) => {
  const nextIndex = Math.max(0, Math.min(maxOrbitStart.value, orbitStartIndex.value + direction))
  if (nextIndex === orbitStartIndex.value) return false

  const stepDuration = orbitStepDurationMs.value

  if (orbitAnimTimer) {
    clearTimeout(orbitAnimTimer)
    orbitAnimTimer = null
  }

  orbitStartIndex.value = nextIndex
  isMessageListScrolling.value = true
  rebuildOrbitStyles()
  scheduleArcUpdate()

  if (stepDuration <= 0) {
    isMessageListScrolling.value = false
    scheduleArcUpdate()
    return true
  }

  setTimeout(() => {
    scheduleArcUpdate()
  }, Math.round(stepDuration * 0.55))

  orbitAnimTimer = setTimeout(() => {
    isMessageListScrolling.value = false
    orbitAnimTimer = null
    scheduleArcUpdate()
  }, stepDuration)

  return true
}

const handleMessageListWheel = (event) => {
  if (!visible.value) return
  if (Math.abs(event.deltaY) < 8) return
  if (orbitWheelCooldownTimer) return

  const moved = stepOrbit(event.deltaY > 0 ? 1 : -1)
  if (!moved) return

  orbitWheelCooldownTimer = setTimeout(() => {
    orbitWheelCooldownTimer = null
  }, orbitWheelCooldownMs.value)
}

const formatTime = (ts) => {
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

const getMessageIcon = (type) => {
  switch (type) {
    case 'success':
      return '✔'
    case 'error':
      return '✖'
    case 'warning':
      return '⚠'
    case 'info':
    default:
      return 'ℹ'
  }
}

const messageTypeLabel = (type) => {
  switch (type) {
    case 'success':
      return '成功'
    case 'error':
      return '错误'
    case 'warning':
      return '警告'
    case 'info':
    default:
      return '通知'
  }
}

const handleNotificationEvent = (event) => {
  const data = event.detail || {}
  const id = ++messageId
  const createdAt = data.timestamp || Date.now()

  const item = {
    id,
    icon: getMessageIcon(data.type || 'info'),
    title: data.title || '通知',
    message: data.message || '',
    time: formatTime(createdAt),
    type: data.type || 'info'
  }

  messages.value.unshift(item)
  if (orbitStartIndex.value > 0) {
    orbitStartIndex.value = Math.min(orbitStartIndex.value + 1, maxOrbitStart.value)
  }

  if (messages.value.length > 50) {
    const removed = messages.value.pop()
    if (removed) {
      removeMessageImmediately(removed.id)
    }
  }

  nextTick(() => {
    clampOrbitStartIndex()
    refreshOrbitLayout()
  })
}

watch(
  () => messages.value.length,
  () => {
    clampOrbitStartIndex()
    nextTick(() => {
      refreshOrbitLayout()
    })
  }
)

watch(
  orbitStartIndex,
  () => {
    nextTick(() => {
      rebuildOrbitStyles()
      scheduleArcUpdate()
    })
  }
)

const handleViewportResize = () => {
  refreshOrbitLayout()
}

watch(
  () => props.modelValue,
  async (val) => {
    if (val) {
      visible.value = true
      panelsVisible.value = false
      centerPhase.value = 'idle'

      await nextTick()

      centerTransform.value = computeStartTransform()

      // 触发重新渲染，随后开始过渡到中心
      requestAnimationFrame(() => {
        centerPhase.value = 'to-hub'
        centerTransform.value = 'translate3d(0, 0, 0) scale(1)'

        // 圆盘动画结束后展开两侧面板
        setTimeout(() => {
          panelsVisible.value = true
          nextTick(() => {
            refreshOrbitLayout()
            setTimeout(refreshOrbitLayout, 120)
          })
        }, hubOpenDurationMs.value)
      })
    } else {
      // 先收起两侧面板
      panelsVisible.value = false
      isMessageListScrolling.value = false
      if (orbitAnimTimer) {
        clearTimeout(orbitAnimTimer)
        orbitAnimTimer = null
      }
      if (orbitWheelCooldownTimer) {
        clearTimeout(orbitWheelCooldownTimer)
        orbitWheelCooldownTimer = null
      }

      // 圆盘回到头像位置，同时地图淡出、头像淡入
      centerPhase.value = 'to-avatar'
      centerTransform.value = computeStartTransform()

      setTimeout(() => {
        visible.value = false
        centerPhase.value = 'idle'
        centerTransform.value = 'translate3d(0, 0, 0) scale(1)'
        messageArcStyles.value = {}
        messageOrbitStyles.value = {}
      }, hubCloseDurationMs.value)
    }
  }
)

onMounted(() => {
  syncClock()
  clockTimer = setInterval(syncClock, 1000)

  window.addEventListener('notification-display', handleNotificationEvent)
  window.addEventListener('resize', handleViewportResize)
})

onBeforeUnmount(() => {
  if (clockTimer) clearInterval(clockTimer)
  window.removeEventListener('notification-display', handleNotificationEvent)
  window.removeEventListener('resize', handleViewportResize)

  if (orbitAnimTimer) {
    clearTimeout(orbitAnimTimer)
    orbitAnimTimer = null
  }

  if (orbitWheelCooldownTimer) {
    clearTimeout(orbitWheelCooldownTimer)
    orbitWheelCooldownTimer = null
  }

  closeMessageTimers.forEach((timer) => {
    clearTimeout(timer)
  })
  closeMessageTimers.clear()
  messageItemRefs.clear()
  messageMainRefs.clear()
  messageOrbitStyles.value = {}
  messageArcStyles.value = {}

  if (arcAnimationFrame) {
    cancelAnimationFrame(arcAnimationFrame)
    arcAnimationFrame = null
  }
})
</script>

<style scoped>
.hub-overlay {
  --hub-panel: rgba(9, 14, 24, 0.84);
  --hub-panel-strong: rgba(8, 12, 20, 0.95);
  --hub-line: rgba(216, 226, 244, 0.24);
  --hub-soft-line: rgba(216, 226, 244, 0.12);
  --hub-gold: #d4bc69;
  --hub-gold-strong: #f0d87a;
  --hub-cyan: #6ad8ff;
  --hub-text: #eef3fb;
  --hub-muted: rgba(197, 210, 231, 0.74);
  --hub-danger: #ff7a7a;
  --hub-success: #5ed8ab;
  position: fixed;
  inset: 0;
  z-index: 90;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--hub-text);
  font-family: 'Bahnschrift', 'DIN Alternate', 'Noto Sans SC', 'Microsoft YaHei UI', sans-serif;
  background:
    radial-gradient(circle at 20% 10%, rgba(92, 119, 157, 0.28), transparent 36%),
    radial-gradient(circle at 82% 88%, rgba(39, 69, 105, 0.34), transparent 34%),
    linear-gradient(118deg, #05080d 0%, #0b1220 44%, #05070c 100%);
}

.hub-overlay::before,
.hub-overlay::after {
  content: '';
  position: absolute;
  pointer-events: none;
}

.hub-overlay::before {
  inset: -20%;
  background: repeating-linear-gradient(
    118deg,
    rgba(255, 255, 255, 0.03) 0,
    rgba(255, 255, 255, 0.03) 2px,
    transparent 2px,
    transparent 11px
  );
  mix-blend-mode: soft-light;
  opacity: 0.26;
}

.hub-overlay::after {
  inset: 0;
  background: radial-gradient(circle at center, transparent 46%, rgba(0, 0, 0, 0.68) 100%);
}

.hub-noise {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image: radial-gradient(rgba(255, 255, 255, 0.07) 0.55px, transparent 0.55px);
  background-size: 3px 3px;
  opacity: 0.08;
}

.hub-close-btn {
  position: absolute;
  top: 18px;
  right: 24px;
  z-index: 12;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  border: 1px solid var(--hub-line);
  background: rgba(17, 25, 39, 0.88);
  color: var(--hub-text);
  cursor: pointer;
  transition: transform 0.16s ease, border-color 0.16s ease;
}

.hub-close-btn:hover {
  transform: scale(1.06);
  border-color: rgba(255, 255, 255, 0.45);
}

.hub-topbar {
  position: absolute;
  top: 16px;
  left: 50%;
  z-index: 9;
  width: min(68vw, 980px);
  transform: translateX(-50%) translateY(-12px);
  opacity: 0;
  pointer-events: none;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 14px;
  transition: opacity 0.28s ease, transform 0.28s ease;
}

.hub-topbar.is-active {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
  pointer-events: auto;
}

.hub-top-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.hub-gear-btn,
.hub-resource-pill {
  height: 32px;
  border-radius: 999px;
  border: 1px solid var(--hub-line);
  background: rgba(8, 14, 24, 0.86);
  color: var(--hub-text);
  display: inline-flex;
  align-items: center;
}

.hub-gear-btn {
  width: 32px;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.16s ease;
}

.hub-gear-btn:hover {
  transform: rotate(12deg);
}

.hub-resource-pill {
  padding: 0 11px;
  font-size: 12px;
  letter-spacing: 0.08em;
  gap: 8px;
}

.hub-resource-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--hub-success);
  box-shadow: 0 0 8px var(--hub-success);
}

.hub-resource-label {
  color: var(--hub-muted);
}

.hub-resource-value {
  color: #fff;
  font-weight: 700;
}

.hub-news-card {
  min-width: 248px;
  max-width: 320px;
  border-radius: 16px;
  border: 1px solid var(--hub-line);
  background: linear-gradient(146deg, rgba(28, 39, 62, 0.86), rgba(10, 15, 26, 0.88));
  box-shadow: 0 16px 30px rgba(0, 0, 0, 0.48);
  padding: 10px 12px;
}

.hub-news-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(255, 115, 115, 0.5);
  color: #ffd2d2;
  font-size: 10px;
  letter-spacing: 0.12em;
  background: rgba(97, 22, 22, 0.42);
}

.hub-news-title {
  margin-top: 7px;
  font-size: 13px;
  letter-spacing: 0.04em;
  color: #f4f8ff;
}

.hub-news-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--hub-muted);
  line-height: 1.35;
  max-height: 34px;
  overflow: hidden;
}

.hub-center {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 2;
}

.hub-center-orbit {
  position: absolute;
  border-radius: 50%;
}

.hub-center-orbit-outer {
  width: min(84vh, 84vw);
  height: min(84vh, 84vw);
  border: 1px solid rgba(219, 228, 245, 0.18);
  box-shadow: inset 0 0 40px rgba(255, 255, 255, 0.02), 0 0 46px rgba(0, 0, 0, 0.48);
  animation: hub-rotate 40s linear infinite;
}

.hub-center-orbit-outer::before {
  content: '';
  position: absolute;
  inset: -5px;
  border-radius: 50%;
  border-top: 5px solid rgba(255, 255, 255, 0.35);
  border-right: 5px solid transparent;
  border-left: 5px solid transparent;
  transform: rotate(40deg);
}

.hub-center-orbit-outer::after {
  content: '';
  position: absolute;
  inset: 18px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.hub-center-orbit-inner {
  width: min(70vh, 70vw);
  height: min(70vh, 70vw);
  border: 1px dashed rgba(240, 216, 122, 0.38);
  animation: none;
  opacity: 0.62;
}

.hub-overlay.is-motion-simple .hub-center-orbit-outer {
  animation-duration: 72s;
}

.hub-overlay.is-motion-off .hub-center-orbit-outer,
.hub-overlay.is-motion-off .hub-center-orbit-inner,
.hub-overlay.is-motion-off .hub-center-circle::before {
  animation: none !important;
}

.hub-center-circle {
  width: min(58vh, 58vw);
  height: min(58vh, 58vw);
  border-radius: 50%;
  border: 1px solid rgba(227, 236, 252, 0.36);
  box-shadow:
    0 0 0 3px rgba(212, 188, 105, 0.2),
    0 26px 68px rgba(0, 0, 0, 0.72),
    inset 0 0 34px rgba(255, 255, 255, 0.06);
  position: relative;
  overflow: hidden;
  pointer-events: auto;
  background: radial-gradient(circle at 30% 18%, #364155 0%, #141b28 60%, #0b1018 100%);
  transform: translate3d(0, 0, 0) scale(1);
  transition: transform 0.65s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.35s ease;
}

.hub-center-circle::before {
  content: '';
  position: absolute;
  inset: -38%;
  background: conic-gradient(from 0deg, transparent 0 27%, rgba(255, 255, 255, 0.17) 31%, transparent 35%);
  animation: none;
  opacity: 0.28;
}

.hub-center-avatar {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: opacity 0.65s ease-out;
}

.hub-center-avatar.is-fading-out {
  opacity: 0;
}

.hub-center-map {
  position: absolute;
  inset: 0;
  opacity: 0;
  background:
    radial-gradient(circle at 50% 40%, rgba(109, 173, 255, 0.22), transparent 56%),
    linear-gradient(155deg, #141a27 0%, #090d14 100%);
  transition: opacity 0.65s ease-out;
}

.hub-center-map::before {
  content: '';
  position: absolute;
  inset: 0;
  background:
    repeating-radial-gradient(circle at 50% 48%, rgba(255, 255, 255, 0.08) 0 1px, transparent 1px 14px),
    repeating-linear-gradient(132deg, rgba(255, 255, 255, 0.06) 0 1px, transparent 1px 8px);
  opacity: 0.55;
}

.hub-center-map.is-fading-in {
  opacity: 1;
}

.hub-left {
  position: absolute;
  left: 4%;
  top: 17%;
  bottom: 20%;
  width: min(30vw, 420px);
  display: flex;
  flex-direction: column;
  padding: 6px 0 0;
  opacity: 0;
  transform: translateX(-36px);
  transition: opacity 0.26s cubic-bezier(0.22, 0.61, 0.36, 1),
    transform 0.26s cubic-bezier(0.22, 0.61, 0.36, 1);
  z-index: 7;
}

.hub-left.is-active {
  opacity: 1;
  transform: translateX(0);
}

.hub-left-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  margin-bottom: 9px;
  padding-left: 6px;
}

.hub-left-title {
  font-size: 14px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: rgba(238, 246, 255, 0.86);
}

.hub-left-list {
  flex: 1;
  position: relative;
  overflow-x: hidden;
  overflow-y: hidden;
  padding-right: 0;
  contain: layout paint;
}

.hub-left-list::-webkit-scrollbar {
  width: 0;
  height: 0;
}

.hub-message-item {
  --msg-slot-top: 0px;
  --msg-track-shift: 0px;
  --msg-item-opacity: 1;
  --msg-z: 1;
  display: block;
  position: absolute;
  right: 0;
  top: var(--msg-slot-top, 0px);
  width: 76%;
  opacity: var(--msg-item-opacity, 1);
  overflow: hidden;
  z-index: var(--msg-z);
  contain: layout paint;
  transform-origin: right center;
  transform: translate3d(var(--msg-track-shift, 0px), -50%, 0);
  transition:
    opacity 0.22s ease,
    transform 0.24s cubic-bezier(0.2, 0.85, 0.32, 1),
    top 0.24s cubic-bezier(0.2, 0.85, 0.32, 1),
    filter 0.22s ease;
}

.hub-message-item.is-closing {
  opacity: 0;
  transform: translate3d(calc(var(--msg-track-shift, 0px) - 14px), -50%, 0) scale(0.96);
  filter: blur(5px);
  pointer-events: none;
}

.hub-message-main {
  --msg-border-color: rgba(214, 227, 247, 0.38);
  width: 100%;
  position: relative;
  padding: var(--msg-pad-y, 11px) var(--msg-control-pad, 58px) var(--msg-pad-y, 11px) 14px;
  border-radius: 999px;
  background: transparent;
  isolation: isolate;
}

.hub-message-main::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 999px;
  border: 1px solid var(--msg-border-color);
  clip-path: var(--msg-clip-path, polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%));
  background: linear-gradient(156deg, rgba(14, 23, 36, 0.22), rgba(8, 14, 24, 0.14));
  backdrop-filter: blur(2.8px) saturate(114%);
  -webkit-backdrop-filter: blur(2.8px) saturate(114%);
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.035),
    0 4px 14px rgba(0, 0, 0, 0.2);
  pointer-events: none;
  z-index: 0;
}

.hub-overlay.is-motion-simple .hub-message-main::before {
  backdrop-filter: blur(1.4px) saturate(108%);
  -webkit-backdrop-filter: blur(1.4px) saturate(108%);
}

.hub-overlay.is-motion-off .hub-message-main::before {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.hub-message-item:nth-child(n + 5) .hub-message-main::before {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  background: linear-gradient(156deg, rgba(14, 23, 36, 0.24), rgba(8, 14, 24, 0.16));
}

.hub-left-list.is-scrolling .hub-message-item {
  transition:
    opacity 0.14s linear,
    transform 0.22s cubic-bezier(0.2, 0.85, 0.32, 1),
    top 0.22s cubic-bezier(0.2, 0.85, 0.32, 1),
    filter 0.18s ease;
}

.hub-left-list.is-scrolling .hub-message-main::before {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  background: linear-gradient(156deg, rgba(14, 23, 36, 0.3), rgba(8, 14, 24, 0.2));
}

.hub-overlay.is-motion-off .hub-message-item,
.hub-overlay.is-motion-off .hub-left,
.hub-overlay.is-motion-off .hub-right,
.hub-overlay.is-motion-off .hub-user,
.hub-overlay.is-motion-off .hub-topbar,
.hub-overlay.is-motion-off .hub-center-circle,
.hub-overlay.is-motion-off .hub-center-avatar,
.hub-overlay.is-motion-off .hub-center-map,
.hub-overlay.is-motion-off .hub-close-btn,
.hub-overlay.is-motion-off .hub-gear-btn,
.hub-overlay.is-motion-off .hub-right-item,
.hub-overlay.is-motion-off .hub-message-close,
.hub-overlay.is-motion-off .hub-resource-pill,
.hub-overlay.is-motion-off.hub-fade-enter-active,
.hub-overlay.is-motion-off.hub-fade-leave-active {
  transition: none !important;
}

.hub-overlay.is-motion-off .hub-message-item.is-closing {
  transform: translate3d(calc(var(--msg-track-shift, 0px) - 14px), -50%, 0);
  filter: none;
}

.hub-message-main::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 999px;
  clip-path: var(--msg-clip-path, polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  pointer-events: none;
  z-index: 0;
}

.hub-message-main > * {
  position: relative;
  z-index: 1;
}

.hub-message-item.is-info .hub-message-main {
  --msg-border-color: rgba(109, 199, 255, 0.56);
}

.hub-message-item.is-success .hub-message-main {
  --msg-border-color: rgba(94, 216, 171, 0.58);
}

.hub-message-item.is-warning .hub-message-main {
  --msg-border-color: rgba(255, 199, 104, 0.62);
}

.hub-message-item.is-error .hub-message-main {
  --msg-border-color: rgba(255, 122, 122, 0.6);
}

.hub-message-top {
  display: flex;
  align-items: center;
  gap: 7px;
}

.hub-message-top-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 6px;
  flex-shrink: 0;
}

.hub-message-icon {
  width: 17px;
  text-align: center;
  color: rgba(230, 238, 252, 0.95);
}

.hub-message-title {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  letter-spacing: 0.03em;
  color: #f5f8ff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hub-message-badge {
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid rgba(192, 208, 230, 0.35);
  background: rgba(12, 18, 30, 0.9);
  font-size: 10px;
  color: rgba(221, 231, 247, 0.88);
}

.hub-message-item.is-success .hub-message-badge {
  border-color: rgba(94, 216, 171, 0.55);
  color: #c7f4e1;
}

.hub-message-item.is-error .hub-message-badge {
  border-color: rgba(255, 122, 122, 0.56);
  color: #ffd1d1;
}

.hub-message-item.is-warning .hub-message-badge {
  border-color: rgba(255, 199, 104, 0.6);
  color: #ffe6b9;
}

.hub-message-meta {
  margin-top: 4px;
  font-size: 11px;
  color: var(--hub-muted);
}

.hub-message-text {
  margin-top: 3px;
  font-size: 12px;
  color: rgba(224, 232, 244, 0.95);
  line-height: 1.34;
}

.hub-message-close {
  width: 18px;
  height: 18px;
  border: 1px solid rgba(212, 223, 238, 0.25);
  border-radius: 50%;
  background: rgba(12, 20, 32, 0.45);
  color: rgba(214, 223, 236, 0.85);
  cursor: pointer;
  padding: 0;
  transition: transform 0.2s ease, background-color 0.2s ease, border-color 0.2s ease;
}

.hub-message-close:hover {
  transform: scale(1.08) rotate(84deg);
  background: rgba(41, 58, 83, 0.62);
  border-color: rgba(230, 238, 250, 0.46);
}

.hub-message-close:active {
  transform: scale(0.9);
}

.hub-empty {
  margin-top: 30px;
  text-align: center;
  color: rgba(174, 189, 211, 0.88);
  font-size: 13px;
}

.hub-user {
  position: absolute;
  left: 4%;
  bottom: 5%;
  display: flex;
  align-items: center;
  gap: 10px;
  opacity: 0;
  transform: translateY(20px);
  transition: opacity 0.26s cubic-bezier(0.22, 0.61, 0.36, 1) 0.08s,
    transform 0.26s cubic-bezier(0.22, 0.61, 0.36, 1) 0.08s;
  z-index: 8;
}

.hub-user.is-active {
  opacity: 1;
  transform: translateY(0);
}

.hub-power-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(255, 122, 122, 0.65);
  background: radial-gradient(circle at 30% 24%, #ffb8b8, #7f1d1d);
  color: #fff;
  font-size: 18px;
  cursor: pointer;
  box-shadow: 0 0 14px rgba(255, 122, 122, 0.5);
}

.hub-user-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 13px;
  border-radius: 16px;
  background: linear-gradient(145deg, rgba(8, 15, 25, 0.95), rgba(14, 23, 37, 0.96));
  border: 1px solid var(--hub-line);
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.45);
}

.hub-user-avatar-wrapper {
  width: 50px;
  height: 50px;
  border-radius: 13px;
  overflow: hidden;
  border: 1px solid rgba(214, 224, 241, 0.3);
}

.hub-user-avatar {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hub-user-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: rgba(148, 163, 184, 0.35);
  font-weight: 600;
}

.hub-user-info {
  min-width: 190px;
}

.hub-user-name {
  font-size: 14px;
  color: #eef3fb;
}

.hub-user-time {
  margin-top: 2px;
  font-size: 16px;
  letter-spacing: 0.08em;
  color: rgba(231, 237, 246, 0.96);
}

.hub-user-progress {
  margin-top: 6px;
}

.hub-user-progress-bar {
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: rgba(53, 64, 82, 0.88);
  overflow: hidden;
}

.hub-user-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--hub-gold-strong), #f18d2a);
}

.hub-avatar-change-btn {
  margin-top: 8px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(215, 224, 241, 0.35);
  background: rgba(16, 25, 38, 0.86);
  color: rgba(229, 236, 248, 0.92);
  font-size: 12px;
  cursor: pointer;
}

.hub-avatar-input {
  display: none;
}

.hub-right {
  position: absolute;
  right: 4%;
  top: 18%;
  bottom: 20%;
  width: min(27vw, 390px);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  gap: 12px;
  opacity: 0;
  transform: translateX(36px);
  transition: opacity 0.26s cubic-bezier(0.22, 0.61, 0.36, 1) 0.12s,
    transform 0.26s cubic-bezier(0.22, 0.61, 0.36, 1) 0.12s;
  z-index: 7;
}

.hub-right.is-active {
  opacity: 1;
  transform: translateX(0);
}

.hub-right-item {
  min-height: 88px;
  border-radius: 15px;
  border: 1px solid rgba(215, 224, 240, 0.45);
  background: linear-gradient(150deg, rgba(245, 248, 254, 0.95), rgba(214, 223, 238, 0.86));
  color: #1c2634;
  box-shadow: 0 15px 24px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.64);
  clip-path: polygon(7% 0, 100% 0, 93% 100%, 0 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.18s ease;
}

.hub-right-item:nth-child(odd) {
  clip-path: polygon(0 0, 93% 0, 100% 100%, 7% 100%);
}

.hub-right-item:hover {
  transform: translateY(-3px) scale(1.01);
  box-shadow: 0 20px 28px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.72);
}

.hub-right-icon {
  font-size: 19px;
  line-height: 1;
}

.hub-right-label {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.05em;
}

.hub-right-sub {
  font-size: 10px;
  letter-spacing: 0.12em;
  color: rgba(26, 37, 52, 0.72);
}

@keyframes hub-rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes hub-rotate-reverse {
  from {
    transform: rotate(360deg);
  }
  to {
    transform: rotate(0deg);
  }
}

/* 整体淡入淡出 */
.hub-fade-enter-active,
.hub-fade-leave-active {
  transition: opacity 0.22s ease-out;
}

.hub-fade-enter-from,
.hub-fade-leave-to {
  opacity: 0;
}

@media (max-width: 1280px) {
  .hub-left {
    width: min(33vw, 400px);
  }

  .hub-right {
    width: min(30vw, 360px);
  }
}

@media (max-width: 1024px) {
  .hub-topbar {
    width: 92vw;
  }

  .hub-news-card {
    max-width: 250px;
  }

  .hub-left {
    left: 2.5%;
    width: min(39vw, 340px);
    top: 19%;
  }

  .hub-right {
    right: 2.5%;
    width: min(39vw, 330px);
    top: 19%;
  }

  .hub-center-circle {
    width: min(60vw, 60vh);
    height: min(60vw, 60vh);
  }
}

@media (max-width: 820px) {
  .hub-topbar {
    top: 12px;
  }

  .hub-news-card {
    display: none;
  }

  .hub-left {
    left: 3%;
    right: 3%;
    width: auto;
    top: auto;
    bottom: 23%;
    max-height: 34vh;
    transform: translateY(24px);
  }

  .hub-left.is-active {
    transform: translateY(0);
  }

  .hub-right {
    display: none;
  }

  .hub-user {
    left: 3%;
    right: 3%;
  }

  .hub-user-card {
    flex: 1;
    min-width: 0;
  }

  .hub-center-orbit-outer {
    width: min(96vw, 96vw);
    height: min(96vw, 96vw);
  }

  .hub-center-orbit-inner {
    width: min(78vw, 78vw);
    height: min(78vw, 78vw);
  }

  .hub-center-circle {
    width: min(66vw, 66vw);
    height: min(66vw, 66vw);
  }
}

@media (max-width: 560px) {
  .hub-close-btn {
    top: 10px;
    right: 10px;
  }

  .hub-resource-pill {
    padding: 0 9px;
    font-size: 11px;
  }

  .hub-left {
    bottom: 27%;
    max-height: 30vh;
    padding: 10px;
  }

  .hub-user {
    bottom: 4%;
  }

  .hub-user-name {
    font-size: 13px;
  }

  .hub-user-time {
    font-size: 15px;
  }

  .hub-avatar-change-btn {
    font-size: 11px;
    padding: 4px 8px;
  }

  .hub-message-title {
    font-size: 12px;
  }

  .hub-message-text {
    font-size: 11px;
  }
}
</style>
