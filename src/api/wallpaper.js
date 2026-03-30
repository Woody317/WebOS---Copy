import { computed, ref } from 'vue'
import { fileAPI } from './client.js'

const LEGACY_WALLPAPER_KEY = 'webos_desktop_wallpaper'

const wallpaperDataUrl = ref('')
const wallpaperLoaded = ref(false)

const applyDesktopWallpaperVar = (url) => {
  const root = document.documentElement
  const normalized = typeof url === 'string' ? url : ''

  if (normalized) {
    const safeUrl = normalized.replace(/"/g, '\\"')
    root.style.setProperty('--desktop-wallpaper', `url("${safeUrl}")`)
  } else {
    root.style.removeProperty('--desktop-wallpaper')
  }
}

const setWallpaperUrl = (url) => {
  const normalized = typeof url === 'string' ? url : ''
  wallpaperDataUrl.value = normalized
  applyDesktopWallpaperVar(normalized)
}

export async function refreshDesktopWallpaper() {
  try {
    const res = await fileAPI.getWallpaper()
    const exists = !!res?.data?.exists
    const url = exists ? String(res?.data?.url || '') : ''
    setWallpaperUrl(url)
    return wallpaperDataUrl.value
  } catch (error) {
    if (error?.response?.status !== 404) {
      console.warn('获取壁纸失败:', error?.message || error)
    }
    setWallpaperUrl('')
    return wallpaperDataUrl.value
  }
}

export async function initDesktopWallpaper() {
  // 清理旧版 localStorage dataURL，释放浏览器缓存压力
  try {
    localStorage.removeItem(LEGACY_WALLPAPER_KEY)
  } catch (error) {
    // ignore
  }

  const value = await refreshDesktopWallpaper()
  wallpaperLoaded.value = true
  return value
}

export async function uploadDesktopWallpaper(file) {
  const res = await fileAPI.uploadWallpaper(file)
  const url = String(res?.data?.url || '')
  setWallpaperUrl(url)
  return wallpaperDataUrl.value
}

export async function clearDesktopWallpaper() {
  await fileAPI.clearWallpaper()
  setWallpaperUrl('')
  return true
}

export function getDesktopWallpaper() {
  return wallpaperDataUrl.value
}

export function useDesktopWallpaper() {
  return {
    wallpaperDataUrl,
    wallpaperLoaded: computed(() => wallpaperLoaded.value),
    hasWallpaper: computed(() => !!wallpaperDataUrl.value),
    uploadDesktopWallpaper,
    clearDesktopWallpaper,
    refreshDesktopWallpaper,
    getDesktopWallpaper
  }
}
