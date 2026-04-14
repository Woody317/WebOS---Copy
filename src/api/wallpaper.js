import { computed, ref } from 'vue'
import { fileAPI, getAPIBase } from './client.js'

const LEGACY_WALLPAPER_KEY = 'webos_desktop_wallpaper'

const wallpaperDataUrl = ref('')
const wallpaperLoaded = ref(false)

const API_BASE = getAPIBase()
let API_ORIGIN = ''

try {
  API_ORIGIN = new URL(API_BASE).origin
} catch (error) {
  API_ORIGIN = ''
}

const toAbsoluteUrl = (url) => {
  const normalized = typeof url === 'string' ? url : ''
  if (!normalized) return ''

  // 已经是完整 http(s) 地址，直接返回
  if (/^https?:\/\//i.test(normalized)) {
    return normalized
  }

  // 相对路径，拼到 API_ORIGIN 上，保证在 file:// 场景也能访问
  if (API_ORIGIN) {
    try {
      return new URL(normalized, API_ORIGIN).href
    } catch (error) {
      // fall through
    }
  }

  return normalized
}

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
    const rawUrl = exists ? String(res?.data?.url || '') : ''
    const absoluteUrl = toAbsoluteUrl(rawUrl)
    setWallpaperUrl(absoluteUrl)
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
  const rawUrl = String(res?.data?.url || '')
  const absoluteUrl = toAbsoluteUrl(rawUrl)
  setWallpaperUrl(absoluteUrl)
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
