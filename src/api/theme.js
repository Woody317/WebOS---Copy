import { ref, watch, computed } from 'vue'

// 主题状态 - 使用ref以便响应式更新
const themeMode = ref(localStorage.getItem('theme-mode') || 'light')

// 计算属性 - 判断是否为深色模式
export const isDarkMode = computed(() => themeMode.value === 'dark')

/**
 * 应用主题到页面
 */
function applyTheme(mode) {
  const root = document.documentElement
  const body = document.body

  root.setAttribute('data-theme', mode)

  if (mode === 'dark') {
    root.classList.add('dark-mode')
    body.style.backgroundColor = '#1a1a1a'
    body.style.color = '#e0e0e0'
  } else {
    root.classList.remove('dark-mode')
    body.style.backgroundColor = '#f5f5f5'
    body.style.color = '#333'
  }

  // 保存到localStorage
  localStorage.setItem('theme-mode', mode)
}

/**
 * 初始化主题 - 在应用启动时调用
 */
export function initTheme() {
  const savedTheme = localStorage.getItem('theme-mode') || 'light'
  themeMode.value = savedTheme
  applyTheme(savedTheme)

  // 监听主题变化
  watch(() => themeMode.value, (newTheme) => {
    applyTheme(newTheme)
  })

  return themeMode
}

/**
 * 获取当前主题
 */
export function getTheme() {
  return themeMode.value
}

/**
 * 设置主题
 */
export function setTheme(mode) {
  if (mode !== 'dark' && mode !== 'light') {
    console.warn('⚠️ 无效的主题模式:', mode)
    return
  }
  themeMode.value = mode
}

/**
 * 切换主题
 */
export function toggleTheme() {
  const newTheme = themeMode.value === 'dark' ? 'light' : 'dark'
  setTheme(newTheme)
  return newTheme
}

/**
 * 使用主题的Composable
 */
export function useTheme() {
  return {
    theme: themeMode,
    isDark: isDarkMode,
    setTheme,
    toggleTheme,
    getTheme
  }
}
