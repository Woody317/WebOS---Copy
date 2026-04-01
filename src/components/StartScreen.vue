<template>
  <section ref="startScreenRef" class="start-screen" @contextmenu.prevent="openScreenMenu">
    <div class="tile-grid">
      <button
        v-for="tile in tiles"
        :key="tile.key"
        class="start-tile"
        :class="`tone-${tile.tone}`"
        type="button"
        @click="handleTileClick(tile)"
        @contextmenu.stop.prevent="openTileMenu($event, tile)"
      >
        <span class="status-led"></span>
        <span class="grille">
          <i></i>
          <i></i>
          <i></i>
        </span>

        <span class="tile-icon" aria-hidden="true">
          <svg v-if="tile.key === 'files'" viewBox="0 0 24 24" fill="none">
            <path class="stroke" d="M3.5 7.5h6l2 2h9v8.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.5z" />
            <path class="stroke" d="M3.5 9.5h17" />
            <path class="stroke" d="M8 13h8M8 16h6" />
          </svg>

          <svg v-else-if="tile.key === 'editor'" viewBox="0 0 24 24" fill="none">
            <rect class="stroke" x="4" y="4" width="16" height="16" rx="2.5" />
            <path class="stroke" d="M8 9h8M8 12h6" />
            <path class="stroke" d="M9 16.8 14.9 11l1.9 1.9-5.8 5.8H9z" />
            <path class="stroke" d="m15.8 10.1 1.2-1.2 1.9 1.9-1.2 1.2" />
          </svg>

          <svg v-else-if="tile.key === 'search'" viewBox="0 0 24 24" fill="none">
            <circle class="stroke" cx="10.5" cy="10.5" r="5.2" />
            <path class="stroke" d="m14.6 14.6 4.2 4.2" />
            <path class="stroke" d="M10.5 7.8v5.4M7.8 10.5h5.4" />
          </svg>

          <svg v-else-if="tile.key === 'devices'" viewBox="0 0 24 24" fill="none">
            <rect class="stroke" x="3.5" y="5" width="11" height="8" rx="1.6" />
            <path class="stroke" d="M7.5 16h3M16.5 8.2h3.8v8h-3.8z" />
            <path class="stroke" d="M12.8 14.8h2.4M12 10.3h4" />
            <circle class="fill" cx="18.4" cy="14.6" r="0.9" />
          </svg>

          <svg v-else-if="tile.key === 'settings'" viewBox="0 0 24 24" fill="none">
            <circle class="stroke" cx="12" cy="12" r="3.2" />
            <path
              class="stroke"
              d="M12 4.5v2.1M12 17.4v2.1M4.5 12h2.1M17.4 12h2.1M6.7 6.7l1.5 1.5M15.8 15.8l1.5 1.5M17.3 6.7l-1.5 1.5M8.2 15.8l-1.5 1.5"
            />
            <circle class="stroke" cx="12" cy="12" r="7.2" />
          </svg>

          <svg v-else-if="tile.key === 'calculator'" viewBox="0 0 24 24" fill="none">
            <rect class="stroke" x="4" y="3.5" width="16" height="17" rx="2.8" />
            <rect class="stroke" x="7" y="6" width="10" height="3.6" rx="1" />
            <path class="stroke" d="M8 12.2h2.4M8 15.6h2.4M8 19h2.4" />
            <path class="stroke" d="M12.8 12.2h3.2M12.8 15.6h3.2M12.8 19h3.2" />
          </svg>

          <svg v-else-if="tile.key === 'checklist'" viewBox="0 0 24 24" fill="none">
            <rect class="stroke" x="4" y="3.6" width="16" height="16.8" rx="2.4" />
            <path class="stroke" d="M8 8.8h8M8 12.2h8M8 15.6h8" />
            <path class="stroke" d="m6.2 8.8 0.8 0.8 1.2-1.4" />
            <path class="stroke" d="m6.2 12.2 0.8 0.8 1.2-1.4" />
            <path class="stroke" d="m6.2 15.6 0.8 0.8 1.2-1.4" />
          </svg>

          <svg v-else-if="tile.key === 'weather'" viewBox="0 0 24 24" fill="none">
            <circle class="stroke" cx="8" cy="8.4" r="2.5" />
            <path class="stroke" d="M8 4.3v1.2M8 11.3v1.2M4 8.4h1.2M10.8 8.4H12" />
            <path class="stroke" d="M8 10.9c-2.8 0-5 1.8-5 4.1 0 2 1.7 3.6 3.9 3.6h8.1c2.2 0 4-1.6 4-3.6 0-2.1-1.9-3.8-4.4-4.1-.5-1.7-2.2-3-4.1-3-2.1 0-3.8 1.3-4.5 3z" />
          </svg>

          <svg v-else viewBox="0 0 24 24" fill="none">
            <rect class="stroke" x="4" y="5" width="16" height="15" rx="2.2" />
            <path class="stroke" d="M4 9h16M8 3.8v2.4M16 3.8v2.4" />
            <path class="stroke" d="m8.7 14.1 2.1 2.1 4.5-4.5" />
          </svg>
        </span>

        <span class="tile-name">{{ tile.appName || tile.label }}</span>
        <span class="tile-meta">{{ tileMeta(tile.key) }}</span>
      </button>
    </div>

    <DesktopContextMenu
      :visible="contextMenu.visible"
      :x="contextMenu.x"
      :y="contextMenu.y"
      @select="handleMenuSelect"
    />

    <input
      ref="wallpaperInputRef"
      class="wallpaper-input"
      type="file"
      accept="image/*"
      @change="handleWallpaperFileChange"
    >
  </section>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import DesktopContextMenu from './DesktopContextMenu.vue'
import { useDesktopWallpaper } from '../api/wallpaper.js'

const props = defineProps({
  tiles: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['open'])
const wallpaperInputRef = ref(null)
const startScreenRef = ref(null)
const { uploadDesktopWallpaper } = useDesktopWallpaper()

const contextMenu = reactive({
  visible: false,
  x: 0,
  y: 0,
  tileKey: null
})

const normalizePosition = (rawX, rawY) => {
  const menuWidth = 148
  const menuHeight = 92
  const safeX = Math.min(rawX, window.innerWidth - menuWidth - 8)
  const safeY = Math.min(rawY, window.innerHeight - menuHeight - 8)

  return {
    x: Math.max(8, safeX),
    y: Math.max(8, safeY)
  }
}

const showContextMenu = (event, tileKey = null) => {
  const pos = normalizePosition(event.clientX, event.clientY)
  contextMenu.x = pos.x
  contextMenu.y = pos.y
  contextMenu.tileKey = tileKey
  contextMenu.visible = true
}

const closeContextMenu = () => {
  contextMenu.visible = false
}

const handleTileClick = (tile) => {
  console.log(`打开 ${tile.label}`)
  emit('open', tile)
  closeContextMenu()
}

const tileMeta = (key) => {
  const map = {
    files: 'FS-01',
    editor: 'ED-02',
    search: 'SR-03',
    devices: 'DV-04',
    settings: 'ST-05',
    taskflow: 'TF-06',
    calculator: 'CL-07',
    checklist: 'CK-08',
    weather: 'WT-09'
  }
  return map[key] || 'WS-00'
}

const openTileMenu = (event, tile) => {
  showContextMenu(event, tile.key)
}

const openScreenMenu = (event) => {
  showContextMenu(event)
}

const triggerWallpaperUpload = () => {
  wallpaperInputRef.value?.click()
}

const handleWallpaperFileChange = async (event) => {
  const file = event.target?.files?.[0]
  if (!file) return

  if (!file.type.startsWith('image/')) {
    event.target.value = ''
    return
  }

  try {
    await uploadDesktopWallpaper(file)
  } catch (error) {
    // 右键快速入口静默失败，设置页会提供完整错误提示
  }

  event.target.value = ''
}

const handleMenuSelect = (action) => {
  if (action === 'refresh') {
    window.location.reload()
  } else if (action === 'change-wallpaper') {
    triggerWallpaperUpload()
  }
  closeContextMenu()
}

const closeOnEscape = (event) => {
  if (event.key === 'Escape') {
    closeContextMenu()
  }
}

const handleDesktopContextMenuFallback = (event) => {
  const rootEl = startScreenRef.value
  const targetEl = event.target instanceof Element
    ? event.target
    : event.target?.parentElement || null
  const workspaceEl = rootEl?.closest('.workspace') || null

  const isInDesktopSurface = !!(
    targetEl
    && (
      rootEl?.contains(targetEl)
      || workspaceEl?.contains(targetEl)
    )
  )

  if (!rootEl || !targetEl || !isInDesktopSurface) {
    return
  }

  if (targetEl.closest('.start-tile')) {
    return
  }

  if (targetEl.closest('.desktop-context-menu')) {
    return
  }

  event.preventDefault()
  event.stopPropagation()
  if (typeof event.stopImmediatePropagation === 'function') {
    event.stopImmediatePropagation()
  }
  showContextMenu(event)
}

onMounted(() => {
  window.addEventListener('click', closeContextMenu)
  window.addEventListener('resize', closeContextMenu)
  window.addEventListener('keydown', closeOnEscape)
  window.addEventListener('contextmenu', handleDesktopContextMenuFallback, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('click', closeContextMenu)
  window.removeEventListener('resize', closeContextMenu)
  window.removeEventListener('keydown', closeOnEscape)
  window.removeEventListener('contextmenu', handleDesktopContextMenuFallback, true)
})
</script>

<style scoped>
.start-screen {
  width: 100%;
  height: 100%;
  padding: clamp(14px, 2vw, 24px);
  overflow: auto;
}

.tile-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(clamp(132px, 16vw, 190px), clamp(132px, 16vw, 190px)));
  gap: clamp(12px, 1.6vw, 20px);
  justify-content: flex-start;
}

.start-tile {
  --tone-main: #8fb9ff;
  --tone-deep: #4f84c8;
  --tone-glow: rgba(111, 171, 255, 0.45);

  position: relative;
  border: 1px solid rgba(147, 190, 255, 0.26);
  border-radius: 18px;
  aspect-ratio: 1 / 1;
  color: #ffffff;
  padding: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  overflow: hidden;
  background: linear-gradient(145deg, #1c2431 0%, #0f141e 100%);
  box-shadow:
    0 14px 26px -10px rgba(0, 0, 0, 0.65),
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    inset 0 -1px 0 rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(79, 132, 200, 0.2);
  transition: transform 0.24s cubic-bezier(0.2, 0.9, 0.4, 1.1), box-shadow 0.24s ease,
    border-color 0.24s ease;
}

.start-tile::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 18px;
  background-image: repeating-linear-gradient(
    105deg,
    rgba(180, 200, 240, 0.02) 0px,
    rgba(180, 200, 240, 0.02) 2px,
    transparent 2px,
    transparent 8px
  );
  pointer-events: none;
}

.start-tile::after {
  content: '';
  position: absolute;
  right: 12px;
  bottom: 12px;
  width: 38px;
  height: 2px;
  background: linear-gradient(90deg, var(--tone-deep), var(--tone-main), transparent);
  opacity: 0.76;
  border-radius: 2px;
  pointer-events: none;
}

.start-tile:hover {
  transform: translateY(-5px) scale(1.015);
  border-color: rgba(147, 190, 255, 0.52);
  box-shadow:
    0 24px 38px -14px rgba(0, 0, 0, 0.72),
    inset 0 1px 1px rgba(255, 255, 255, 0.12),
    0 0 0 1px var(--tone-glow);
}

.start-tile:active {
  transition: transform 0.08s linear;
  transform: scale(0.97);
}

.tile-icon {
  width: 70px;
  height: 70px;
  margin-bottom: 14px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  color: var(--tone-main);
  background: rgba(12, 20, 30, 0.7);
  border: 1px solid color-mix(in srgb, var(--tone-main) 55%, transparent);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45), 0 2px 4px rgba(0, 0, 0, 0.32);
}

.tile-icon svg {
  width: 44px;
  height: 44px;
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.6));
  transition: transform 0.2s ease;
}

.start-tile:hover .tile-icon svg {
  transform: rotate(6deg) scale(1.02);
}

.tile-icon .stroke {
  stroke: currentColor;
  stroke-width: 1.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.tile-icon .fill {
  fill: currentColor;
}

.tile-name {
  font-size: clamp(11px, 1.2vw, 13px);
  font-weight: 600;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: #dce9ff;
  text-align: center;
  font-family: 'Consolas', 'Fira Code', 'JetBrains Mono', monospace;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.42);
}

.tile-meta {
  position: absolute;
  left: 12px;
  bottom: 8px;
  font-size: 9px;
  font-family: 'Consolas', 'Fira Code', monospace;
  letter-spacing: 1.1px;
  color: color-mix(in srgb, var(--tone-main) 76%, #9cb8df 24%);
}

.status-led {
  position: absolute;
  top: 13px;
  left: 13px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--tone-main);
  box-shadow: 0 0 4px color-mix(in srgb, var(--tone-main) 80%, #ffffff 20%);
  transform-origin: center;
  animation: pulse-led 4.2s ease-in-out infinite;
}

.grille {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  gap: 3px;
}

.grille i {
  display: block;
  width: 3px;
  height: 8px;
  border-radius: 1px;
  background: color-mix(in srgb, var(--tone-main) 60%, #33465d 40%);
}

@keyframes pulse-led {
  0% {
    opacity: 0.3;
    transform: scale(0.9);
    box-shadow: 0 0 0 color-mix(in srgb, var(--tone-main) 70%, #ffffff 30%);
  }
  50% {
    opacity: 0.7;
    transform: scale(1.12);
    box-shadow: 0 0 7px color-mix(in srgb, var(--tone-main) 85%, #ffffff 15%);
  }
  100% {
    opacity: 0.3;
    transform: scale(0.9);
    box-shadow: 0 0 0 color-mix(in srgb, var(--tone-main) 70%, #ffffff 30%);
  }
}

.tone-blue {
  --tone-main: #7cb4ff;
  --tone-deep: #3f78bf;
  --tone-glow: rgba(118, 175, 255, 0.45);
}

.tone-emerald {
  --tone-main: #54d8a0;
  --tone-deep: #2c9c72;
  --tone-glow: rgba(84, 216, 160, 0.42);
}

.tone-orange {
  --tone-main: #f0b15f;
  --tone-deep: #c47a2f;
  --tone-glow: rgba(240, 177, 95, 0.42);
}

.tone-red {
  --tone-main: #f17f7f;
  --tone-deep: #c14f57;
  --tone-glow: rgba(241, 127, 127, 0.42);
}

.tone-purple {
  --tone-main: #b592f6;
  --tone-deep: #8258c4;
  --tone-glow: rgba(181, 146, 246, 0.43);
}

.tone-cyan {
  --tone-main: #74d7dc;
  --tone-deep: #3e95b7;
  --tone-glow: rgba(116, 215, 220, 0.44);
}

.tone-amber {
  --tone-main: #ffb14a;
  --tone-deep: #d97b11;
  --tone-glow: rgba(255, 177, 74, 0.46);
}

.wallpaper-input {
  display: none;
}

@media (max-width: 700px) {
  .tile-icon {
    width: 56px;
    height: 56px;
    margin-bottom: 10px;
    border-radius: 12px;
  }

  .tile-icon svg {
    width: 36px;
    height: 36px;
  }

  .tile-name {
    font-size: 10px;
    letter-spacing: 0.8px;
  }
}
</style>
