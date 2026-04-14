<template>
  <Transition name="nc-fade">
    <div
      v-if="modelValue"
      class="nc-overlay"
      :class="motionClass"
      @click.self="closeHub"
    >
      <aside class="notification-center" role="dialog" aria-label="通知中心">
        <header class="nc-header">
          <button
            class="nc-corner-close"
            type="button"
            aria-label="关闭消息中心"
            title="关闭"
            @click="closeHub"
          >
            ✕
          </button>
          <p class="nc-day">{{ weekDayText }}</p>
          <p class="nc-date">{{ dateText }}</p>
        </header>

        <div class="nc-toolbar">
          <span class="toolbar-left">未读 {{ unreadCount }} / {{ notifications.length }}</span>
          <div class="toolbar-actions">
            <button
              class="mini-btn"
              type="button"
              :disabled="unreadCount === 0"
              @click="markAllRead"
            >
              全部已读
            </button>
            <button
              class="mini-btn"
              type="button"
              :disabled="notifications.length === 0"
              @click="clearAll"
            >
              清空
            </button>
            <button class="mini-btn mini-btn-close" type="button" @click="closeHub">
              关闭
            </button>
          </div>
        </div>

        <section class="nc-list" aria-live="polite">
          <TransitionGroup name="notice-list" tag="div" class="nc-list-inner">
            <article
              v-for="(notice, index) in notifications"
              :key="notice.id"
              class="notice"
              :class="[notice.read ? 'read' : 'unread', `type-${notice.type}`]"
              :style="{ '--i': index }"
              @click="markRead(notice.id)"
            >
              <span class="app-icon" :class="iconClass(notice.type)">{{ iconText(notice) }}</span>
              <div class="notice-main">
                <div class="notice-top">
                  <p class="notice-app">{{ appName(notice) }}</p>
                  <time class="notice-time">{{ formatRelativeTime(notice.timestamp) }}</time>
                </div>
                <p class="notice-title">{{ notice.title }}</p>
                <p v-if="notice.message" class="notice-text">{{ notice.message }}</p>
              </div>
              <span class="dot-unread" aria-hidden="true"></span>
            </article>
          </TransitionGroup>

          <div v-if="!notifications.length" class="empty show">暂无通知</div>
        </section>
      </aside>
    </div>
  </Transition>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  // Keep compatibility with App bindings.
  avatarUrl: {
    type: String,
    default: ''
  },
  deviceName: {
    type: String,
    default: ''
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

const notifications = ref([])
const now = ref(new Date())
let noticeId = 0
let clockTimer = null

const MAX_NOTICES = 80
const weekLabels = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

const syncClock = () => {
  now.value = new Date()
}

const effectiveAnimationMode = computed(() => {
  const mode = String(props.animationMode || 'on')
  if (mode === 'off' || mode === 'simple' || mode === 'on') {
    return mode
  }
  return 'on'
})

const motionClass = computed(() => ({
  'is-motion-off': effectiveAnimationMode.value === 'off',
  'is-motion-simple': effectiveAnimationMode.value === 'simple',
  'is-motion-on': effectiveAnimationMode.value === 'on'
}))

const unreadCount = computed(() => notifications.value.filter((item) => !item.read).length)

const weekDayText = computed(() => weekLabels[now.value.getDay()])

const dateText = computed(() => {
  return `${now.value.getMonth() + 1}月${now.value.getDate()}日`
})

const closeHub = () => {
  emit('update:modelValue', false)
}

const normalizeType = (value) => {
  const type = String(value || 'info')
  if (type === 'success' || type === 'error' || type === 'warning' || type === 'info') {
    return type
  }
  return 'info'
}

const normalizeText = (value, fallback = '') => {
  const text = value == null ? '' : String(value)
  return text || fallback
}

const toNotice = (payload) => {
  noticeId += 1
  const timestamp = Number.isFinite(payload?.timestamp) ? Number(payload.timestamp) : Date.now()

  return {
    id: noticeId,
    title: normalizeText(payload?.title, '通知'),
    message: normalizeText(payload?.message, ''),
    type: normalizeType(payload?.type),
    timestamp,
    read: false
  }
}

const handleNotificationDisplay = (event) => {
  const item = toNotice(event?.detail || {})
  notifications.value = [item, ...notifications.value].slice(0, MAX_NOTICES)
}

const markRead = (id) => {
  const target = notifications.value.find((item) => item.id === id)
  if (target) {
    target.read = true
  }
}

const markAllRead = () => {
  notifications.value.forEach((item) => {
    item.read = true
  })
}

const clearAll = () => {
  notifications.value = []
}

const handleEscape = (event) => {
  if (event.key !== 'Escape') return
  if (!props.modelValue) return
  closeHub()
}

const formatRelativeTime = (timestamp) => {
  const diff = Math.max(0, Date.now() - Number(timestamp || Date.now()))
  if (diff < 60 * 1000) return '刚刚'

  const minutes = Math.floor(diff / (60 * 1000))
  if (minutes < 60) return `${minutes} 分钟前`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时前`

  const days = Math.floor(hours / 24)
  return `${days} 天前`
}

const iconClass = (type) => {
  if (type === 'success') return 'tasks'
  if (type === 'error') return 'calendar'
  if (type === 'warning') return 'system'
  return 'mail'
}

const iconText = (notice) => {
  if (notice.type === 'success') return '成'
  if (notice.type === 'error') return '错'
  if (notice.type === 'warning') return '警'

  const first = Array.from(String(notice.title || '').trim())[0]
  return first || '通'
}

const appName = (notice) => {
  const title = String(notice.title || '')

  if (/任务|提醒|日历/.test(title)) return '提醒事项'
  if (/文件|上传|保存|删除|下载/.test(title)) return '文件管理'
  if (/设备/.test(title)) return '设备管理'
  if (/系统|控制台/.test(title)) return '系统状态'

  if (notice.type === 'success') return '系统状态'
  if (notice.type === 'error') return '系统警报'
  if (notice.type === 'warning') return '系统提醒'
  return '通知中心'
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) syncClock()
  }
)

onMounted(() => {
  syncClock()
  clockTimer = setInterval(syncClock, 60 * 1000)
  window.addEventListener('notification-display', handleNotificationDisplay)
  window.addEventListener('keydown', handleEscape)
})

onBeforeUnmount(() => {
  if (clockTimer) {
    clearInterval(clockTimer)
    clockTimer = null
  }
  window.removeEventListener('notification-display', handleNotificationDisplay)
  window.removeEventListener('keydown', handleEscape)
})
</script>

<style scoped>
.nc-overlay {
  --bg-1: #1b2431;
  --bg-2: #111827;
  --glass: rgba(26, 31, 39, 0.72);
  --line: rgba(255, 255, 255, 0.16);
  --line-soft: rgba(255, 255, 255, 0.1);
  --text-main: #eff4ff;
  --text-soft: rgba(235, 243, 255, 0.68);
  --badge: #ff5d6f;
  --overlay-blur: calc(100px * 0.18);
  --overlay-duration: 320ms;
  --panel-duration: 460ms;
  --notice-duration: 320ms;
  position: fixed;
  inset: 0;
  z-index: 90;
  padding: 12px;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  background: rgba(1, 6, 16, 0.24);
  backdrop-filter: blur(var(--overlay-blur)) saturate(120%);
  -webkit-backdrop-filter: blur(var(--overlay-blur)) saturate(120%);
}

.nc-overlay.is-motion-simple {
  --overlay-duration: 220ms;
  --panel-duration: 300ms;
  --notice-duration: 220ms;
}

.nc-overlay.is-motion-off {
  --overlay-duration: 1ms;
  --panel-duration: 1ms;
  --notice-duration: 1ms;
}

.notification-center {
  width: min(408px, calc(100vw - 24px));
  height: calc(100vh - 24px);
  position: relative;
  isolation: isolate;
  border-radius: 28px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background:
    linear-gradient(138deg, rgba(255, 255, 255, 0.24), rgba(255, 255, 255, 0.08) 32%, rgba(255, 255, 255, 0.03) 100%),
    radial-gradient(90vmax 60vmax at 8% 12%, rgba(90, 122, 176, 0.26), transparent 66%),
    radial-gradient(70vmax 44vmax at 92% 84%, rgba(39, 81, 133, 0.24), transparent 68%),
    linear-gradient(158deg, rgba(27, 36, 49, 0.68), rgba(17, 24, 39, 0.62)),
    var(--glass);
  backdrop-filter: blur(36px) saturate(165%);
  -webkit-backdrop-filter: blur(36px) saturate(165%);
  box-shadow:
    0 25px 56px rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(255, 255, 255, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.24),
    inset 0 -1px 0 rgba(255, 255, 255, 0.06);
  transition:
    transform var(--panel-duration) cubic-bezier(0.2, 0.95, 0.2, 1),
    opacity var(--overlay-duration) ease;
  display: grid;
  grid-template-rows: auto auto 1fr;
  overflow: hidden;
}

.notification-center::before,
.notification-center::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
}

.notification-center::before {
  background: linear-gradient(
    120deg,
    rgba(255, 255, 255, 0.34) 0%,
    rgba(255, 255, 255, 0.15) 22%,
    rgba(255, 255, 255, 0.04) 46%,
    rgba(255, 255, 255, 0) 70%
  );
  opacity: 0.72;
  mix-blend-mode: screen;
}

.notification-center::after {
  background:
    radial-gradient(circle at 88% 10%, rgba(255, 255, 255, 0.18), transparent 38%),
    radial-gradient(circle at 20% 100%, rgba(191, 219, 254, 0.16), transparent 52%);
  opacity: 0.58;
}

.notification-center > * {
  position: relative;
  z-index: 1;
}

.nc-fade-enter-active,
.nc-fade-leave-active {
  transition: opacity var(--overlay-duration) ease;
}

.nc-fade-enter-from,
.nc-fade-leave-to {
  opacity: 0;
}

.nc-fade-enter-from .notification-center,
.nc-fade-leave-to .notification-center {
  transform: translateX(calc(100% + 24px));
  opacity: 0.2;
}

.nc-header {
  position: relative;
  padding: 18px 60px 12px 20px;
  border-bottom: 1px solid var(--line-soft);
  display: grid;
  gap: 6px;
  color: var(--text-main);
}

.nc-corner-close {
  position: absolute;
  top: 14px;
  right: 16px;
  width: 30px;
  height: 30px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  color: #f4f8ff;
  font-size: 13px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 180ms ease, border-color 180ms ease, transform 120ms ease;
}

.nc-corner-close:hover {
  background: rgba(255, 255, 255, 0.18);
  border-color: rgba(255, 255, 255, 0.34);
}

.nc-corner-close:active {
  transform: scale(0.95);
}

.nc-corner-close:focus-visible {
  outline: 2px solid rgba(150, 198, 255, 0.8);
  outline-offset: 2px;
}

.nc-day {
  margin: 0;
  font-size: 17px;
  font-weight: 650;
  color: var(--text-soft);
}

.nc-date {
  margin: 0;
  font-size: 34px;
  font-weight: 700;
  letter-spacing: 0.3px;
}

.nc-toolbar {
  padding: 8px 20px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--line-soft);
}

.toolbar-left {
  font-size: 13px;
  color: var(--text-soft);
}

.toolbar-actions {
  display: flex;
  gap: 8px;
}

.mini-btn {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  color: #eef5ff;
  padding: 7px 10px;
  border-radius: 10px;
  font-size: 12px;
  cursor: pointer;
  transition: background 200ms ease, transform 120ms ease, opacity 180ms ease;
}

.mini-btn:hover {
  background: rgba(255, 255, 255, 0.14);
}

.mini-btn:active {
  transform: scale(0.96);
}

.mini-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.mini-btn-close {
  border-color: rgba(255, 123, 123, 0.36);
  color: #ffd9de;
}

.nc-list {
  padding: 14px;
  overflow: auto;
}

.nc-list-inner {
  display: grid;
  gap: 10px;
  align-content: start;
}

.notice {
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background:
    linear-gradient(155deg, rgba(255, 255, 255, 0.09), rgba(255, 255, 255, 0.03)),
    rgba(20, 28, 37, 0.58);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    0 8px 16px rgba(0, 0, 0, 0.18);
  padding: 12px;
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 10px;
  align-items: start;
  cursor: pointer;
  transition:
    transform var(--notice-duration) cubic-bezier(0.18, 0.9, 0.22, 1),
    opacity var(--notice-duration) ease,
    background 220ms ease;
  transition-delay: calc(var(--i, 0) * 35ms);
}

.notice:hover {
  background:
    linear-gradient(155deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.05)),
    rgba(24, 34, 46, 0.68);
}

.notice.read {
  opacity: 0.68;
}

.notice.type-error {
  border-color: rgba(255, 120, 120, 0.34);
}

.notice.type-warning {
  border-color: rgba(255, 201, 93, 0.34);
}

.notice.type-success {
  border-color: rgba(93, 214, 163, 0.34);
}

.notice-list-enter-active,
.notice-list-leave-active {
  transition: all var(--notice-duration) cubic-bezier(0.18, 0.9, 0.22, 1);
}

.notice-list-enter-from,
.notice-list-leave-to {
  opacity: 0;
  transform: translateX(24px);
}

.app-icon {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  display: grid;
  place-items: center;
  font-size: 14px;
  font-weight: 700;
  color: #f7fbff;
}

.app-icon.mail {
  background: linear-gradient(155deg, #4c89ff, #2b63df);
}

.app-icon.calendar {
  background: linear-gradient(155deg, #ff6d6d, #ef4343);
}

.app-icon.tasks {
  background: linear-gradient(155deg, #57d1a4, #2cab8d);
}

.app-icon.system {
  background: linear-gradient(155deg, #95a0b0, #667082);
}

.notice-main {
  min-width: 0;
}

.notice-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}

.notice-app {
  font-size: 14px;
  font-weight: 650;
  margin: 0;
  white-space: nowrap;
  color: #eff4ff;
}

.notice-time {
  font-size: 11px;
  color: var(--text-soft);
  white-space: nowrap;
}

.notice-title {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 600;
  color: #eff4ff;
}

.notice-text {
  margin: 0;
  color: var(--text-soft);
  line-height: 1.38;
  font-size: 12px;
  word-break: break-word;
}

.dot-unread {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--badge);
  margin-top: 6px;
  box-shadow: 0 0 12px rgba(255, 93, 111, 0.7);
}

.notice.read .dot-unread {
  opacity: 0;
}

.empty {
  margin-top: 12px;
  border-radius: 16px;
  border: 1px dashed rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-soft);
  text-align: center;
  font-size: 13px;
  padding: 26px 10px;
  display: none;
}

.empty.show {
  display: block;
}

.nc-list::-webkit-scrollbar {
  width: 7px;
}

.nc-list::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: rgba(229, 238, 252, 0.28);
}

.nc-list::-webkit-scrollbar-track {
  background: transparent;
}

@media (max-width: 760px) {
  .nc-overlay {
    padding: 7px;
  }

  .notification-center {
    width: calc(100vw - 14px);
    height: calc(100vh - 14px);
    border-radius: 22px;
  }

  .nc-date {
    font-size: 28px;
  }

  .nc-header {
    padding-right: 54px;
  }

  .nc-corner-close {
    top: 12px;
    right: 12px;
    width: 28px;
    height: 28px;
    border-radius: 9px;
  }

  .nc-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .toolbar-actions {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
