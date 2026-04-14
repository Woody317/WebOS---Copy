<template>
  <section class="weather-app" :class="[themeClass, sceneClass, dayPhaseClass, animationTierClass]">
    <div class="sky-layer" aria-hidden="true">
      <span class="sky-orb"></span>
    </div>

    <header class="weather-topbar glass-card">
      <div class="top-main">
        <p class="eyebrow">WEATHER</p>
        <h2>天气</h2>
        <p class="top-sub">Open-Meteo 实时数据</p>
      </div>

      <div class="top-status">
        <span class="status-chip">权限 {{ locationPermissionLabel }}</span>
        <span class="status-chip">来源 {{ locationSourceLabel }}</span>
        <span class="status-chip">精度 {{ locationAccuracyLabel }}</span>
      </div>

      <div class="top-actions">
        <button class="btn-pill ghost" type="button" :disabled="loadingLocation" @click="useCurrentLocation">
          {{ loadingLocation ? '定位中...' : '当前位置' }}
        </button>
        <button class="btn-pill primary" type="button" :disabled="loading" @click="refreshWeather">
          {{ loading ? '刷新中...' : '刷新' }}
        </button>
      </div>
    </header>

    <form class="search-shell glass-card" @submit.prevent="searchCity">
      <label for="weather-city" class="search-label">城市搜索</label>
      <div class="search-row">
        <input
          id="weather-city"
          v-model.trim="cityKeyword"
          class="city-input"
          type="text"
          placeholder="例如：上海 / Tokyo / London"
        >
        <button class="btn-pill accent" type="submit" :disabled="loading">查询</button>
      </div>
    </form>

    <p v-if="errorMessage" class="error-message">{{ errorMessage }}</p>

    <div v-if="loading && !currentWeather" class="weather-loading glass-card">
      <div class="skeleton headline"></div>
      <div class="skeleton line"></div>
      <div class="skeleton line short"></div>
      <div class="skeleton block"></div>
    </div>

    <main v-else-if="currentWeather" class="weather-layout">
      <section class="hero-card glass-card" :style="heroGlowStyle">
        <div class="hero-location">
          <p class="hero-city" :title="locationLabel">{{ heroCityLabel }}</p>
          <p v-if="heroCitySubLabel" class="hero-city-sub" :title="heroCitySubLabel">{{ heroCitySubLabel }}</p>
        </div>
        <p class="hero-date">{{ localDateLabel }} · {{ updatedAtLabel || '刚更新' }}</p>

        <div class="hero-main">
          <span class="hero-icon" aria-hidden="true">{{ currentWeather.icon }}</span>
          <div class="hero-text">
            <p class="hero-temp">{{ currentWeather.temperature }}°</p>
            <p class="hero-summary">{{ currentWeather.summary }}</p>
          </div>
        </div>

        <div class="hero-pills">
          <span class="hero-pill">体感 {{ currentWeather.apparentTemperature }}°C</span>
          <span class="hero-pill">风速 {{ currentWeather.windSpeed }} km/h</span>
          <span class="hero-pill">风向 {{ currentWeather.windDirectionText }}</span>
          <span class="hero-pill">降水 {{ currentWeather.precipitation }} mm</span>
        </div>
      </section>

      <section class="hourly-card glass-card">
        <div class="card-title-row">
          <h4>逐小时预报</h4>
          <span>未来 {{ hourlyForecast.length }} 小时</span>
        </div>

        <div class="hourly-axis-meta">
          <span>温度柱状图（越高越热）</span>
          <span>{{ hourlyTempBounds.maxLabel }} / {{ hourlyTempBounds.minLabel }}</span>
        </div>

        <div class="hourly-chart-scroll" role="group" aria-label="未来48小时温度柱状图">
          <div class="hourly-chart" :style="hourlyChartStyle">
            <article v-for="hour in hourlyForecast" :key="hour.time" class="hour-bar-item">
              <p class="hour-bar-time">{{ hour.label }}</p>
              <div class="hour-bar-stack">
                <span class="hour-bar-temp">{{ hour.tempLabel }}</span>
                <div class="hour-bar-shell">
                  <div class="hour-bar-fill" :style="getHourlyBarStyle(hour)"></div>
                </div>
              </div>
              <span class="hour-bar-icon" aria-hidden="true">{{ hour.icon }}</span>
              <p class="hour-bar-pop">{{ hour.precipProbability }}%</p>
            </article>
          </div>
        </div>
      </section>

      <section class="details-grid">
        <article class="daily-card glass-card">
          <div class="card-title-row">
            <h4>未来 5 天</h4>
            <span>温度区间</span>
          </div>

          <ul class="daily-list">
            <li v-for="day in dailyForecast" :key="day.date" class="daily-item">
              <div class="daily-left">
                <p class="daily-label">{{ day.label }}</p>
                <p class="daily-summary">{{ day.icon }} {{ day.summary }}</p>
              </div>

              <div class="daily-right">
                <span class="temp-min">{{ day.tempMin }}°</span>
                <div class="range-track">
                  <span class="range-fill" :style="getDailyRangeStyle(day)"></span>
                </div>
                <span class="temp-max">{{ day.tempMax }}°</span>
              </div>
            </li>
          </ul>
        </article>

        <article class="sun-card glass-card">
          <div class="card-title-row">
            <h4>日照</h4>
            <span>{{ sunStatusLabel }}</span>
          </div>

          <div class="sun-time-grid">
            <div class="sun-time-item">
              <p>日出</p>
              <strong>{{ astronomy.sunrise }}</strong>
            </div>
            <div class="sun-time-item">
              <p>日落</p>
              <strong>{{ astronomy.sunset }}</strong>
            </div>
          </div>

          <div class="sun-curve-wrap" role="img" aria-label="太阳高度轨迹曲线">
            <svg class="sun-curve-svg" viewBox="0 0 320 140" preserveAspectRatio="none">
              <path class="sun-night-path" :d="sunCurveState.nightPath"></path>
              <path class="sun-day-path" :d="sunCurveState.dayPath"></path>
              <line class="sun-horizon-line" x1="16" y1="84" x2="304" y2="84"></line>
              <circle class="sun-mark" cx="16" cy="84" r="3"></circle>
              <circle class="sun-mark" cx="304" cy="84" r="3"></circle>
              <circle class="sun-active" :class="{ night: !sunCurveState.isDaytime }" :cx="sunCurveState.x" :cy="sunCurveState.y" r="7"></circle>
            </svg>

            <div class="sun-legend">
              <span>地平线以上：白天</span>
              <span>地平线以下：夜间</span>
            </div>
          </div>

          <p class="sun-meta">白昼 {{ astronomy.daylight }} · {{ astronomy.moonPhase }}</p>
        </article>

        <article v-for="metric in majorMetrics" :key="metric.key" class="metric-card glass-card">
          <div class="metric-head">
            <span class="metric-icon" aria-hidden="true">{{ metric.icon }}</span>
            <span class="metric-label">{{ metric.label }}</span>
          </div>
          <p class="metric-value">{{ metric.value }}</p>
          <p class="metric-hint">{{ metric.hint }}</p>
        </article>
      </section>
    </main>

    <div v-else class="weather-empty glass-card">
      输入城市名，或点击“当前位置”查看实时天气。
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useTheme } from '../api/theme.js'

const STORAGE_KEY = 'webos_weather_location_v2'
const DEFAULT_CITY = '上海'
const GEO_HIGH_ACCURACY_TIMEOUT_MS = 8000
const GEO_LOW_ACCURACY_TIMEOUT_MS = 3500
const GEO_QUICK_RACE_TIMEOUT_MS = 2400
const HOURLY_BAR_MIN_SCALE = 0.2
const HOURLY_BAR_MAX_SCALE = 1
const SUN_CURVE = {
  leftX: 16,
  rightX: 304,
  horizonY: 84,
  dayControlY: 16,
  nightControlY: 128
}
const isElectronEnv = typeof window !== 'undefined' && Boolean(window.electron)

const cityKeyword = ref('')
const locationLabel = ref('')
const latitude = ref(null)
const longitude = ref(null)
const timezone = ref('auto')
const locationSource = ref('city')
const locationAccuracy = ref(null)
const locationPermission = ref('unknown')
const currentWeather = ref(null)
const hourlyForecast = ref([])
const dailyForecast = ref([])
const astronomy = ref({
  sunrise: '--',
  sunset: '--',
  sunriseIso: null,
  sunsetIso: null,
  sunriseMinutes: null,
  sunsetMinutes: null,
  daylight: '--',
  moonPhase: '--',
  sunProgress: 0
})
const errorMessage = ref('')
const loading = ref(false)
const loadingLocation = ref(false)
const updatedAtLabel = ref('')
const nowTick = ref(Date.now())

let permissionStatusHandle = null
let clockTickHandle = null

const { theme } = useTheme()
const themeClass = computed(() => (theme.value === 'light' ? 'theme-light' : 'theme-dark'))
const animationTierClass = computed(() => 'perf-off')

const isDayPhase = computed(() => {
  const sunriseMinutes = Number(astronomy.value?.sunriseMinutes)
  const sunsetMinutes = Number(astronomy.value?.sunsetMinutes)

  if (Number.isFinite(sunriseMinutes) && Number.isFinite(sunsetMinutes) && sunriseMinutes !== sunsetMinutes) {
    const nowMinutes = getNowMinutesInTimezone(timezone.value, nowTick.value)

    if (sunriseMinutes < sunsetMinutes) {
      return nowMinutes >= sunriseMinutes && nowMinutes < sunsetMinutes
    }

    return nowMinutes >= sunriseMinutes || nowMinutes < sunsetMinutes
  }

  if (typeof currentWeather.value?.isDay === 'boolean') {
    return currentWeather.value.isDay
  }

  const hour = new Date(nowTick.value).getHours()
  return hour >= 6 && hour < 18
})

const dayPhaseClass = computed(() => (isDayPhase.value ? 'phase-day' : 'phase-night'))

const hourlyWindowSize = computed(() => 48)

const locationPermissionLabel = computed(() => {
  const map = {
    granted: '已授权',
    prompt: '待授权',
    denied: '已拒绝',
    unsupported: '不支持',
    unknown: '未知'
  }
  return map[locationPermission.value] || '未知'
})

const locationSourceLabel = computed(() => {
  const map = {
    geo: '定位',
    ip: '网络定位',
    city: '城市查询',
    persisted: '上次记录'
  }
  return map[locationSource.value] || '未知'
})

const locationAccuracyLabel = computed(() => {
  if (!Number.isFinite(locationAccuracy.value)) return '--'
  return `±${Math.round(locationAccuracy.value)}m`
})

const WEATHER_CODE_MAP = {
  0: { text: '晴朗', icon: '☀️' },
  1: { text: '大部晴', icon: '🌤️' },
  2: { text: '局部多云', icon: '⛅' },
  3: { text: '阴天', icon: '☁️' },
  45: { text: '雾', icon: '🌫️' },
  48: { text: '冻雾', icon: '🌫️' },
  51: { text: '小毛毛雨', icon: '🌦️' },
  53: { text: '毛毛雨', icon: '🌦️' },
  55: { text: '强毛毛雨', icon: '🌧️' },
  61: { text: '小雨', icon: '🌧️' },
  63: { text: '中雨', icon: '🌧️' },
  65: { text: '大雨', icon: '🌧️' },
  71: { text: '小雪', icon: '🌨️' },
  73: { text: '中雪', icon: '🌨️' },
  75: { text: '大雪', icon: '❄️' },
  80: { text: '阵雨', icon: '🌦️' },
  81: { text: '中阵雨', icon: '🌧️' },
  82: { text: '强阵雨', icon: '⛈️' },
  95: { text: '雷暴', icon: '⛈️' },
  96: { text: '雷暴伴冰雹', icon: '⛈️' },
  99: { text: '强雷暴伴冰雹', icon: '⛈️' }
}

const GEO_ERROR_MAP = {
  1: '定位权限被拒绝，请在浏览器中允许访问位置',
  2: '位置信息不可用，请稍后重试',
  3: '定位超时，请检查网络和系统定位服务'
}

const roundNumber = (value, fixed = 0) => {
  const num = Number(value)
  if (!Number.isFinite(num)) return '--'
  return num.toFixed(fixed)
}

const toNumber = (value) => {
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const lerp = (start, end, t) => start + (end - start) * t

const quadraticPoint = (start, control, end, t) => {
  const inv = 1 - t
  return (inv * inv * start) + (2 * inv * t * control) + (t * t * end)
}

const resolveWeatherText = (code) => WEATHER_CODE_MAP[code] || { text: '未知天气', icon: '🌡️' }

const resolveUvLevel = (uvValue) => {
  const uv = Number(uvValue)
  if (!Number.isFinite(uv)) return '--'
  if (uv <= 2) return '低'
  if (uv <= 5) return '中'
  if (uv <= 7) return '高'
  if (uv <= 10) return '很高'
  return '极高'
}

const formatVisibility = (meters) => {
  const value = Number(meters)
  if (!Number.isFinite(value)) return '--'
  if (value >= 1000) return `${(value / 1000).toFixed(1)} km`
  return `${Math.round(value)} m`
}

const formatClock = (isoString) => {
  if (!isoString) return '--'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '--'
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

const parseIsoClockMinutes = (isoString) => {
  const text = String(isoString || '')
  const match = text.match(/T(\d{2}):(\d{2})/)
  if (!match) return null

  const hour = Number(match[1])
  const minute = Number(match[2])
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null

  return hour * 60 + minute
}

const getNowMinutesInTimezone = (tz, nowMs) => {
  if (!tz || tz === 'auto') {
    const now = new Date(nowMs)
    return now.getHours() * 60 + now.getMinutes()
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })

    const parts = formatter.formatToParts(new Date(nowMs))
    const hour = Number(parts.find((part) => part.type === 'hour')?.value)
    const minute = Number(parts.find((part) => part.type === 'minute')?.value)

    if (Number.isFinite(hour) && Number.isFinite(minute)) {
      return hour * 60 + minute
    }
  } catch {
    // 时区解析失败时回退到本地时间
  }

  const now = new Date(nowMs)
  return now.getHours() * 60 + now.getMinutes()
}

const formatDaylight = (sunriseIso, sunsetIso) => {
  const sunrise = new Date(sunriseIso)
  const sunset = new Date(sunsetIso)
  if (Number.isNaN(sunrise.getTime()) || Number.isNaN(sunset.getTime())) return '--'

  const diffMs = Math.max(0, sunset.getTime() - sunrise.getTime())
  const totalMinutes = Math.round(diffMs / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${hours}h ${minutes}m`
}

const formatLocationName = (item) => {
  if (!item) return '未知位置'
  const parts = [item.name, item.admin1, item.country]
    .filter((part) => typeof part === 'string' && part.trim())
  return parts.join(' · ')
}

const formatWindDirection = (degree) => {
  const value = Number(degree)
  if (!Number.isFinite(value)) return '--'

  const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
  const normalized = ((value % 360) + 360) % 360
  const index = Math.round(normalized / 45) % directions.length
  return `${directions[index]} (${Math.round(normalized)}°)`
}

const resolveMoonPhase = (isoString) => {
  const target = isoString ? new Date(isoString) : new Date()
  if (Number.isNaN(target.getTime())) return '--'

  const synodicMonth = 29.53058867
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0)
  const daysSince = (target.getTime() - knownNewMoon) / 86400000
  const phaseDay = ((daysSince % synodicMonth) + synodicMonth) % synodicMonth
  const ratio = phaseDay / synodicMonth
  const illumination = ((1 - Math.cos(2 * Math.PI * ratio)) / 2) * 100

  if (ratio < 0.03 || ratio >= 0.97) return `🌑 新月 ${illumination.toFixed(0)}%`
  if (ratio < 0.22) return `🌒 娥眉月 ${illumination.toFixed(0)}%`
  if (ratio < 0.28) return `🌓 上弦月 ${illumination.toFixed(0)}%`
  if (ratio < 0.47) return `🌔 盈凸月 ${illumination.toFixed(0)}%`
  if (ratio < 0.53) return `🌕 满月 ${illumination.toFixed(0)}%`
  if (ratio < 0.72) return `🌖 亏凸月 ${illumination.toFixed(0)}%`
  if (ratio < 0.78) return `🌗 下弦月 ${illumination.toFixed(0)}%`
  return `🌘 残月 ${illumination.toFixed(0)}%`
}

const formatDayLabel = (dateString, index) => {
  if (!dateString) return '未知'
  if (index === 0) return '今天'

  const date = new Date(`${dateString}T00:00:00`)
  if (Number.isNaN(date.getTime())) return dateString

  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  const dayLabel = weekdays[date.getDay()] || ''
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${dayLabel} ${month}/${day}`
}

const calculateSunProgress = (sunriseIso, sunsetIso) => {
  const sunrise = new Date(sunriseIso)
  const sunset = new Date(sunsetIso)
  if (Number.isNaN(sunrise.getTime()) || Number.isNaN(sunset.getTime())) return 0

  const now = Date.now()
  const sunriseTime = sunrise.getTime()
  const sunsetTime = sunset.getTime()

  if (now <= sunriseTime) return 0
  if (now >= sunsetTime) return 100

  const progress = ((now - sunriseTime) / (sunsetTime - sunriseTime)) * 100
  return Math.max(0, Math.min(100, progress))
}

const localDateLabel = computed(() => {
  const now = new Date(nowTick.value)
  return now.toLocaleDateString('zh-CN', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  })
})

const locationParts = computed(() => {
  const raw = String(locationLabel.value || '').trim()
  if (!raw) return []

  return raw
    .split('·')
    .map((part) => part.trim())
    .filter((part) => part)
})

const heroCityLabel = computed(() => {
  if (!locationParts.value.length) return '未知城市'
  return locationParts.value[0]
})

const heroCitySubLabel = computed(() => {
  if (locationParts.value.length <= 1) return ''
  return locationParts.value.slice(1).join(' · ')
})

const sceneClass = computed(() => {
  if (!currentWeather.value) {
    return isDayPhase.value ? 'scene-clear-day' : 'scene-clear-night'
  }

  const code = Number(currentWeather.value.code)
  const phase = isDayPhase.value ? 'day' : 'night'

  if ([95, 96, 99].includes(code)) return `scene-storm-${phase}`
  if ([71, 73, 75].includes(code)) return `scene-snow-${phase}`
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return `scene-rain-${phase}`
  if ([45, 48, 3].includes(code)) return `scene-cloudy-${phase}`
  if ([1, 2].includes(code)) return `scene-partly-${phase}`
  return `scene-clear-${phase}`
})

const heroGlowStyle = computed(() => {
  const temp = toNumber(currentWeather.value?.temperature)
  if (!Number.isFinite(temp)) {
    return { '--hero-glow': 'rgba(255, 255, 255, 0.18)' }
  }

  if (temp <= 0) return { '--hero-glow': 'rgba(147, 197, 253, 0.34)' }
  if (temp <= 12) return { '--hero-glow': 'rgba(125, 211, 252, 0.32)' }
  if (temp <= 24) return { '--hero-glow': 'rgba(250, 204, 21, 0.3)' }
  return { '--hero-glow': 'rgba(251, 146, 60, 0.34)' }
})

const majorMetrics = computed(() => {
  if (!currentWeather.value) return []

  return [
    {
      key: 'humidity',
      icon: '💧',
      label: '湿度',
      value: `${currentWeather.value.humidity}%`,
      hint: '空气含水量'
    },
    {
      key: 'pressure',
      icon: '🧭',
      label: '气压',
      value: `${currentWeather.value.pressure} hPa`,
      hint: '海平面气压'
    },
    {
      key: 'visibility',
      icon: '👁️',
      label: '能见度',
      value: currentWeather.value.visibility,
      hint: '当前可见距离'
    },
    {
      key: 'uv',
      icon: '🕶️',
      label: '紫外线',
      value: `${currentWeather.value.uvIndex} (${currentWeather.value.uvLevel})`,
      hint: `今日峰值 ${currentWeather.value.uvIndexMax}`
    },
    {
      key: 'wind',
      icon: '🌬️',
      label: '风况',
      value: `${currentWeather.value.windSpeed} km/h · ${currentWeather.value.windDirectionText}`,
      hint: `阵风 ${currentWeather.value.windGust} km/h`
    },
    {
      key: 'precip',
      icon: '🌧️',
      label: '降水量',
      value: `${currentWeather.value.precipitation} mm`,
      hint: `云量 ${currentWeather.value.cloudCover}%`
    }
  ]
})

const dailyRangeBounds = computed(() => {
  const mins = dailyForecast.value
    .map((day) => day.tempMinValue)
    .filter((value) => Number.isFinite(value))
  const maxs = dailyForecast.value
    .map((day) => day.tempMaxValue)
    .filter((value) => Number.isFinite(value))

  const min = mins.length ? Math.min(...mins) : 0
  const max = maxs.length ? Math.max(...maxs) : 1
  const span = Math.max(1, max - min)

  return { min, max, span }
})

const hourlyTempBounds = computed(() => {
  const values = hourlyForecast.value
    .map((hour) => Number(hour?.tempValue))
    .filter((value) => Number.isFinite(value))

  if (!values.length) {
    return {
      min: 0,
      max: 0,
      span: 1,
      minLabel: '--',
      maxLabel: '--'
    }
  }

  const min = Math.min(...values)
  const max = Math.max(...values)

  return {
    min,
    max,
    span: Math.max(1, max - min),
    minLabel: `${Math.round(min)}°C`,
    maxLabel: `${Math.round(max)}°C`
  }
})

const hourlyChartStyle = computed(() => {
  const columns = Math.max(10, hourlyForecast.value.length)
  return {
    width: `${Math.max(560, columns * 42)}px`
  }
})

const sunStatusLabel = computed(() => {
  const progress = Number(astronomy.value?.sunProgress)
  if (!Number.isFinite(progress)) return '--'
  if (progress <= 0) return '日出前'
  if (progress >= 100) return '夜间'
  return '白昼中'
})

const sunCurveState = computed(() => {
  const dayPath = `M ${SUN_CURVE.leftX} ${SUN_CURVE.horizonY} Q 160 ${SUN_CURVE.dayControlY} ${SUN_CURVE.rightX} ${SUN_CURVE.horizonY}`
  const nightPath = `M ${SUN_CURVE.leftX} ${SUN_CURVE.horizonY} Q 160 ${SUN_CURVE.nightControlY} ${SUN_CURVE.rightX} ${SUN_CURVE.horizonY}`

  const sunrise = Number(astronomy.value?.sunriseMinutes)
  const sunset = Number(astronomy.value?.sunsetMinutes)
  const nowMinutes = getNowMinutesInTimezone(timezone.value, nowTick.value)

  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset) || sunrise === sunset) {
    return {
      dayPath,
      nightPath,
      isDaytime: isDayPhase.value,
      x: 160,
      y: SUN_CURVE.horizonY
    }
  }

  const daylightDuration = ((sunset - sunrise) + 1440) % 1440
  if (!daylightDuration) {
    return {
      dayPath,
      nightPath,
      isDaytime: isDayPhase.value,
      x: 160,
      y: SUN_CURVE.horizonY
    }
  }

  const nightDuration = 1440 - daylightDuration
  const elapsedFromSunrise = ((nowMinutes - sunrise) + 1440) % 1440

  if (elapsedFromSunrise < daylightDuration) {
    const t = clamp(elapsedFromSunrise / daylightDuration, 0, 1)
    return {
      dayPath,
      nightPath,
      isDaytime: true,
      x: lerp(SUN_CURVE.leftX, SUN_CURVE.rightX, t),
      y: quadraticPoint(SUN_CURVE.horizonY, SUN_CURVE.dayControlY, SUN_CURVE.horizonY, t)
    }
  }

  const nightElapsed = elapsedFromSunrise - daylightDuration
  const t = clamp(nightElapsed / Math.max(1, nightDuration), 0, 1)

  return {
    dayPath,
    nightPath,
    isDaytime: false,
    x: lerp(SUN_CURVE.rightX, SUN_CURVE.leftX, t),
    y: quadraticPoint(SUN_CURVE.horizonY, SUN_CURVE.nightControlY, SUN_CURVE.horizonY, t)
  }
})

const getHourlyBarStyle = (hour) => {
  const tempValue = Number(hour?.tempValue)
  if (!Number.isFinite(tempValue)) {
    return {
      '--hour-scale': String(HOURLY_BAR_MIN_SCALE),
      '--hour-bar-color': '#9ec6ff',
      opacity: '0.35'
    }
  }

  const bounds = hourlyTempBounds.value
  const normalized = clamp((tempValue - bounds.min) / bounds.span, 0, 1)
  const scale = HOURLY_BAR_MIN_SCALE + ((HOURLY_BAR_MAX_SCALE - HOURLY_BAR_MIN_SCALE) * normalized)

  let color = '#91d2ff'
  if (normalized >= 0.75) {
    color = '#ffb76a'
  } else if (normalized >= 0.45) {
    color = '#ffe07b'
  }

  return {
    '--hour-scale': scale.toFixed(3),
    '--hour-bar-color': color,
    opacity: '1'
  }
}

const getDailyRangeStyle = (day) => {
  const bounds = dailyRangeBounds.value
  const min = Number(day?.tempMinValue)
  const max = Number(day?.tempMaxValue)

  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { left: '0%', width: '0%' }
  }

  const left = ((min - bounds.min) / bounds.span) * 100
  const width = ((max - min) / bounds.span) * 100

  return {
    left: `${Math.max(0, Math.min(100, left))}%`,
    width: `${Math.max(3, Math.min(100, width))}%`
  }
}

const persistLocation = () => {
  if (!Number.isFinite(latitude.value) || !Number.isFinite(longitude.value)) return

  const payload = {
    cityKeyword: cityKeyword.value,
    locationLabel: locationLabel.value,
    latitude: latitude.value,
    longitude: longitude.value,
    timezone: timezone.value || 'auto',
    source: locationSource.value,
    accuracy: locationAccuracy.value
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // localStorage 不可用时静默跳过
  }
}

const loadPersistedLocation = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw)
    if (!Number.isFinite(parsed.latitude) || !Number.isFinite(parsed.longitude)) {
      return null
    }

    return {
      cityKeyword: typeof parsed.cityKeyword === 'string' ? parsed.cityKeyword : '',
      locationLabel: typeof parsed.locationLabel === 'string' ? parsed.locationLabel : '上次位置',
      latitude: Number(parsed.latitude),
      longitude: Number(parsed.longitude),
      timezone: parsed.timezone || 'auto',
      source: parsed.source || 'persisted',
      accuracy: Number.isFinite(Number(parsed.accuracy)) ? Number(parsed.accuracy) : null
    }
  } catch {
    return null
  }
}

const fetchJson = async (url) => {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`请求失败（${response.status}）`)
  }
  return response.json()
}

const findNearestHourlyIndex = (hourlyTimes, targetTime) => {
  if (!Array.isArray(hourlyTimes) || !targetTime) return -1
  const direct = hourlyTimes.indexOf(targetTime)
  if (direct >= 0) return direct

  const target = new Date(targetTime).getTime()
  if (Number.isNaN(target)) return -1

  let bestIndex = -1
  let bestDiff = Number.POSITIVE_INFINITY

  hourlyTimes.forEach((time, index) => {
    const ts = new Date(time).getTime()
    if (Number.isNaN(ts)) return
    const diff = Math.abs(ts - target)
    if (diff < bestDiff) {
      bestDiff = diff
      bestIndex = index
    }
  })

  return bestIndex
}

const readHourlyValue = (hourly, key, currentTime) => {
  if (!hourly || !Array.isArray(hourly.time) || !Array.isArray(hourly[key])) return null
  const index = findNearestHourlyIndex(hourly.time, currentTime)
  if (index < 0) return null
  return hourly[key][index]
}

const buildHourlyForecast = (hourly, currentTime) => {
  if (!hourly || !Array.isArray(hourly.time) || !hourly.time.length) return []

  const startIndex = Math.max(0, findNearestHourlyIndex(hourly.time, currentTime))
  const endIndex = Math.min(hourly.time.length, startIndex + hourlyWindowSize.value)

  const result = []
  for (let i = startIndex; i < endIndex; i += 1) {
    const time = hourly.time[i]
    const weatherCode = hourly.weather_code?.[i]
    const weatherMeta = resolveWeatherText(weatherCode)
    const tempValue = toNumber(hourly.temperature_2m?.[i])

    result.push({
      time,
      label: i === startIndex ? '现在' : formatClock(time),
      icon: weatherMeta.icon,
      tempValue,
      tempLabel: Number.isFinite(tempValue) ? `${Math.round(tempValue)}°` : '--',
      precipProbability: roundNumber(hourly.precipitation_probability?.[i]),
      humidity: roundNumber(hourly.relative_humidity_2m?.[i])
    })
  }

  return result
}

const fetchForecast = async (lat, lon, tz = 'auto') => {
  const query = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    timezone: tz || 'auto',
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,cloud_cover,is_day',
    hourly: 'temperature_2m,weather_code,precipitation_probability,uv_index,visibility,relative_humidity_2m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max',
    forecast_days: '5'
  })

  const data = await fetchJson(`https://api.open-meteo.com/v1/forecast?${query.toString()}`)
  const current = data?.current
  if (!current) {
    throw new Error('天气数据格式异常，请稍后重试')
  }

  const currentMeta = resolveWeatherText(current.weather_code)
  const uvNow = readHourlyValue(data?.hourly, 'uv_index', current.time)
  const visibilityNow = readHourlyValue(data?.hourly, 'visibility', current.time)
  const todayUvMax = Array.isArray(data?.daily?.uv_index_max) ? data.daily.uv_index_max[0] : null

  currentWeather.value = {
    code: Number(current.weather_code),
    isDay: Number(current.is_day) === 1,
    time: current.time,
    icon: currentMeta.icon,
    summary: currentMeta.text,
    temperature: roundNumber(current.temperature_2m),
    apparentTemperature: roundNumber(current.apparent_temperature),
    humidity: roundNumber(current.relative_humidity_2m),
    precipitation: roundNumber(current.precipitation, 1),
    windSpeed: roundNumber(current.wind_speed_10m, 1),
    windGust: roundNumber(current.wind_gusts_10m, 1),
    windDirectionText: formatWindDirection(current.wind_direction_10m),
    pressure: roundNumber(current.pressure_msl),
    cloudCover: roundNumber(current.cloud_cover),
    uvIndex: roundNumber(uvNow, 1),
    uvLevel: resolveUvLevel(uvNow),
    uvIndexMax: roundNumber(todayUvMax, 1),
    visibility: formatVisibility(visibilityNow)
  }

  hourlyForecast.value = buildHourlyForecast(data?.hourly, current.time)

  const daily = data?.daily
  if (!daily || !Array.isArray(daily.time)) {
    dailyForecast.value = []
    astronomy.value = {
      sunrise: '--',
      sunset: '--',
      sunriseIso: null,
      sunsetIso: null,
      sunriseMinutes: null,
      sunsetMinutes: null,
      daylight: '--',
      moonPhase: resolveMoonPhase(current.time),
      sunProgress: 0
    }
    return
  }

  const todaySunrise = daily.sunrise?.[0] || null
  const todaySunset = daily.sunset?.[0] || null

  astronomy.value = {
    sunrise: formatClock(todaySunrise),
    sunset: formatClock(todaySunset),
    sunriseIso: todaySunrise,
    sunsetIso: todaySunset,
    sunriseMinutes: parseIsoClockMinutes(todaySunrise),
    sunsetMinutes: parseIsoClockMinutes(todaySunset),
    daylight: formatDaylight(todaySunrise, todaySunset),
    moonPhase: resolveMoonPhase(daily.time?.[0] || current.time),
    sunProgress: calculateSunProgress(todaySunrise, todaySunset)
  }

  dailyForecast.value = daily.time.map((date, index) => {
    const weatherMeta = resolveWeatherText(daily.weather_code?.[index])
    const tempMaxValue = toNumber(daily.temperature_2m_max?.[index])
    const tempMinValue = toNumber(daily.temperature_2m_min?.[index])

    return {
      date,
      label: formatDayLabel(date, index),
      icon: weatherMeta.icon,
      summary: weatherMeta.text,
      tempMaxValue,
      tempMinValue,
      tempMax: roundNumber(tempMaxValue),
      tempMin: roundNumber(tempMinValue),
      uvMax: roundNumber(daily.uv_index_max?.[index], 1),
      precipProbability: roundNumber(daily.precipitation_probability_max?.[index])
    }
  })
}

const updateLocationAndFetch = async ({ lat, lon, tz = 'auto', label, source, accuracy = null }) => {
  latitude.value = Number(lat)
  longitude.value = Number(lon)
  timezone.value = tz || 'auto'
  locationLabel.value = label || '未知位置'
  locationSource.value = source || 'city'
  locationAccuracy.value = Number.isFinite(Number(accuracy)) ? Number(accuracy) : null

  loading.value = true
  errorMessage.value = ''

  try {
    await fetchForecast(latitude.value, longitude.value, timezone.value)
    updatedAtLabel.value = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
    persistLocation()
    return true
  } catch (error) {
    errorMessage.value = error?.message || '获取天气失败，请稍后再试'
    return false
  } finally {
    loading.value = false
  }
}

const searchCity = async () => {
  const keyword = cityKeyword.value.trim()
  if (!keyword) {
    errorMessage.value = '请输入城市名'
    return
  }

  errorMessage.value = ''

  try {
    const query = new URLSearchParams({
      name: keyword,
      count: '1',
      language: 'zh',
      format: 'json'
    })

    const geo = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?${query.toString()}`)
    const first = geo?.results?.[0]
    if (!first) {
      throw new Error('未找到该城市，请尝试更完整的名称')
    }

    await updateLocationAndFetch({
      lat: first.latitude,
      lon: first.longitude,
      tz: first.timezone || 'auto',
      label: formatLocationName(first),
      source: 'city',
      accuracy: null
    })
  } catch (error) {
    errorMessage.value = error?.message || '查询城市失败，请稍后再试'
  }
}

const fetchReverseLocation = async (lat, lon) => {
  try {
    const query = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      language: 'zh',
      format: 'json'
    })

    const reverse = await fetchJson(`https://geocoding-api.open-meteo.com/v1/reverse?${query.toString()}`)
    const first = reverse?.results?.[0]
    if (!first) {
      return {
        label: '当前位置',
        city: '',
        tz: 'auto'
      }
    }

    return {
      label: formatLocationName(first),
      city: first.name || '',
      tz: first.timezone || 'auto'
    }
  } catch {
    return {
      label: '当前位置',
      city: '',
      tz: 'auto'
    }
  }
}

const updatePermissionState = async () => {
  if (!navigator.geolocation) {
    locationPermission.value = 'unsupported'
    return
  }

  if (!navigator.permissions?.query) {
    locationPermission.value = 'unknown'
    return
  }

  try {
    const status = await navigator.permissions.query({ name: 'geolocation' })
    locationPermission.value = status.state || 'unknown'
    permissionStatusHandle = status
    permissionStatusHandle.onchange = () => {
      locationPermission.value = permissionStatusHandle?.state || 'unknown'
    }
  } catch {
    locationPermission.value = 'unknown'
  }
}

const requestCurrentPosition = (options) => new Promise((resolve, reject) => {
  navigator.geolocation.getCurrentPosition(resolve, reject, options)
})

const resolveGeoError = (error) => {
  if (!error) return '定位失败，请检查浏览器定位权限'
  if (error.code && GEO_ERROR_MAP[error.code]) return GEO_ERROR_MAP[error.code]
  return error.message || '定位失败，请检查浏览器定位权限'
}

const fetchIpLocation = async () => {
  const normalizeIpLocation = ({ lat, lon, tz = 'auto', city = '', region = '', country = '', label = '' }) => {
    const parsedLat = Number(lat)
    const parsedLon = Number(lon)
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLon)) {
      return null
    }

    const cityText = typeof city === 'string' ? city.trim() : ''
    const regionText = typeof region === 'string' ? region.trim() : ''
    const countryText = typeof country === 'string' ? country.trim() : ''
    const labelText = typeof label === 'string' ? label.trim() : ''
    const labelParts = labelText
      ? [labelText]
      : [cityText, regionText, countryText].filter((part) => part)

    return {
      lat: parsedLat,
      lon: parsedLon,
      tz: typeof tz === 'string' && tz.trim() ? tz.trim() : 'auto',
      label: labelParts.length ? labelParts.join(' · ') : '当前网络位置',
      city: cityText
    }
  }

  const providers = [
    async () => {
      const data = await fetchJson('https://ipapi.co/json/')
      return normalizeIpLocation({
        lat: data.latitude,
        lon: data.longitude,
        tz: data.timezone,
        city: data.city,
        region: data.region,
        country: data.country_name
      })
    },
    async () => {
      const data = await fetchJson('https://ipwho.is/')
      if (data?.success === false) {
        throw new Error('ipwho.is failed')
      }

      const timezoneId = typeof data?.timezone?.id === 'string'
        ? data.timezone.id
        : (typeof data?.timezone === 'string' ? data.timezone : 'auto')

      return normalizeIpLocation({
        lat: data.latitude,
        lon: data.longitude,
        tz: timezoneId,
        city: data.city,
        region: data.region,
        country: data.country
      })
    },
    async () => {
      const data = await fetchJson('https://ipinfo.io/json')
      const locText = typeof data?.loc === 'string' ? data.loc : ''
      const [latText, lonText] = locText.split(',')

      return normalizeIpLocation({
        lat: latText,
        lon: lonText,
        tz: data.timezone,
        city: data.city,
        region: data.region,
        country: data.country
      })
    }
  ]

  for (const provider of providers) {
    try {
      const result = await provider()
      if (result) return result
    } catch {
      // 尝试下一个 IP 定位源
    }
  }

  return null
}

const useCurrentLocation = async ({ silent = false } = {}) => {
  loadingLocation.value = true
  if (!silent) {
    errorMessage.value = ''
  }

  let geoError = null
  const ipLocationPromise = fetchIpLocation()

  const applyIpLocation = async (ipLoc) => {
    if (!ipLoc) return false
    if (ipLoc.city) cityKeyword.value = ipLoc.city

    const ok = await updateLocationAndFetch({
      lat: ipLoc.lat,
      lon: ipLoc.lon,
      tz: ipLoc.tz,
      label: ipLoc.label,
      source: 'ip',
      accuracy: null
    })

    if (!ok && !silent && !errorMessage.value) {
      errorMessage.value = '基于网络位置获取天气失败'
    }

    return ok
  }

  const resolveBrowserLocation = async () => {
    let position

    try {
      position = await requestCurrentPosition({
        enableHighAccuracy: true,
        timeout: GEO_HIGH_ACCURACY_TIMEOUT_MS,
        maximumAge: 0
      })
    } catch (highAccuracyError) {
      geoError = highAccuracyError

      // 权限被拒绝时不再进行第二次请求，避免无意义等待。
      if (highAccuracyError?.code === 1) {
        throw highAccuracyError
      }

      position = await requestCurrentPosition({
        enableHighAccuracy: false,
        timeout: GEO_LOW_ACCURACY_TIMEOUT_MS,
        maximumAge: 120000
      })
    }

    const lat = position.coords.latitude
    const lon = position.coords.longitude
    const accuracy = position.coords.accuracy

    const reverse = await fetchReverseLocation(lat, lon)
    if (reverse.city) {
      cityKeyword.value = reverse.city
    }

    const ok = await updateLocationAndFetch({
      lat,
      lon,
      tz: reverse.tz,
      label: reverse.label,
      source: 'geo',
      accuracy
    })

    if (!ok && !silent && !errorMessage.value) {
      errorMessage.value = '定位天气获取失败'
    }

    return ok
  }

  try {
    await updatePermissionState()

    const canUseGeolocation = typeof navigator !== 'undefined' && Boolean(navigator.geolocation)
    const isPermissionDenied = locationPermission.value === 'denied'
    const isPermissionUnsupported = locationPermission.value === 'unsupported'
    const canTryGeolocation = canUseGeolocation && !isPermissionDenied && !isPermissionUnsupported

    if (canTryGeolocation) {
      const browserLocationTask = resolveBrowserLocation()
      const shouldUseQuickRace = isElectronEnv || locationPermission.value !== 'granted'

      if (shouldUseQuickRace) {
        const quickResult = await Promise.race([
          browserLocationTask
            .then((ok) => ({ kind: 'geo', ok }))
            .catch((error) => {
              geoError = error
              return null
            }),
          ipLocationPromise.then((ipLoc) => (ipLoc ? { kind: 'ip', ipLoc } : null)),
          new Promise((resolve) => {
            setTimeout(() => resolve(null), GEO_QUICK_RACE_TIMEOUT_MS)
          })
        ])

        if (quickResult?.kind === 'geo') {
          return Boolean(quickResult.ok)
        }

        if (quickResult?.kind === 'ip') {
          return applyIpLocation(quickResult.ipLoc)
        }
      }

      try {
        return await browserLocationTask
      } catch (error) {
        geoError = error
      }
    }
  } catch (error) {
    geoError = error
  }

  try {
    const ipLoc = await ipLocationPromise
    const ipApplied = await applyIpLocation(ipLoc)
    if (ipApplied) return true

    if (!silent) {
      errorMessage.value = geoError ? resolveGeoError(geoError) : '当前环境不支持定位功能'
    }
    return false
  } finally {
    loadingLocation.value = false
    await updatePermissionState()
  }
}

const refreshWeather = async () => {
  if (!Number.isFinite(latitude.value) || !Number.isFinite(longitude.value)) {
    if (cityKeyword.value.trim()) {
      await searchCity()
      return
    }
    await useCurrentLocation()
    return
  }

  await updateLocationAndFetch({
    lat: latitude.value,
    lon: longitude.value,
    tz: timezone.value,
    label: locationLabel.value,
    source: locationSource.value,
    accuracy: locationAccuracy.value
  })
}

onMounted(async () => {
  nowTick.value = Date.now()
  clockTickHandle = window.setInterval(() => {
    nowTick.value = Date.now()
  }, 60000)

  await updatePermissionState()

  const geoLoaded = await useCurrentLocation({ silent: true })
  if (geoLoaded) return

  const persisted = loadPersistedLocation()
  if (persisted) {
    cityKeyword.value = persisted.cityKeyword || ''
    await updateLocationAndFetch({
      lat: persisted.latitude,
      lon: persisted.longitude,
      tz: persisted.timezone,
      label: persisted.locationLabel,
      source: persisted.source,
      accuracy: persisted.accuracy
    })
    return
  }

  cityKeyword.value = DEFAULT_CITY
  await searchCity()
})

onBeforeUnmount(() => {
  if (clockTickHandle) {
    clearInterval(clockTickHandle)
    clockTickHandle = null
  }

  if (permissionStatusHandle) {
    permissionStatusHandle.onchange = null
    permissionStatusHandle = null
  }
})
</script>

<style scoped>
.weather-app {
  --sky-top: #69b7ff;
  --sky-bottom: #335ac8;
  --sky-accent: rgba(199, 235, 255, 0.44);
  --card-bg: rgba(22, 35, 82, 0.34);
  --card-border: rgba(255, 255, 255, 0.28);
  --text-main: #f8fbff;
  --text-soft: rgba(235, 244, 255, 0.8);
  --text-faint: rgba(218, 234, 255, 0.64);
  --hero-glow: rgba(255, 255, 255, 0.18);

  width: 100%;
  height: 100%;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background:
    radial-gradient(circle at 18% 12%, var(--sky-accent), transparent 40%),
    linear-gradient(180deg, var(--sky-top), var(--sky-bottom));
  color: var(--text-main);
  padding: 14px;
  position: relative;
  overflow: hidden auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-family: 'SF Pro Display', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  contain: layout paint;
  transition: background 720ms ease, border-color 520ms ease;
}

.weather-app::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 84% 10%, rgba(255, 255, 255, 0.18), transparent 30%),
    radial-gradient(circle at 14% 86%, rgba(160, 216, 255, 0.18), transparent 42%);
  opacity: 0.86;
}

.weather-app > * {
  position: relative;
  z-index: 1;
}

.glass-card {
  border-radius: 22px;
  border: 1px solid var(--card-border);
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.2), var(--card-bg));
  box-shadow:
    0 12px 20px rgba(10, 18, 42, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.28);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.sky-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.sky-orb {
  position: absolute;
  width: 210px;
  height: 210px;
  border-radius: 50%;
  right: -34px;
  top: -58px;
  background: radial-gradient(circle at 30% 30%, rgba(255, 255, 255, 0.84), rgba(255, 237, 159, 0.6));
  filter: none;
  opacity: 0.7;
}

.cloud {
  display: none;
}

.cloud-a {
  width: 220px;
  height: 52px;
  top: 18%;
  left: -120px;
  animation-duration: 34s;
}

.cloud-b {
  width: 180px;
  height: 44px;
  top: 33%;
  left: -90px;
  animation-duration: 28s;
  opacity: 0.75;
}

.cloud-c {
  width: 240px;
  height: 56px;
  top: 56%;
  left: -160px;
  animation-duration: 38s;
  opacity: 0.62;
}

.mist {
  display: none;
}

.mist-a {
  bottom: -70px;
  opacity: 0.56;
}

.mist-b {
  bottom: -92px;
  opacity: 0.34;
}

.weather-topbar {
  padding: 12px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    'main actions'
    'status status';
  gap: 8px 10px;
}

.top-main {
  grid-area: main;
}

.eyebrow {
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-faint);
}

.top-main h2 {
  margin: 2px 0 0;
  font-size: 28px;
  line-height: 1;
  font-weight: 700;
}

.top-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-soft);
}

.top-status {
  grid-area: status;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.status-chip {
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(4, 10, 30, 0.22);
  min-height: 24px;
  padding: 0 10px;
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  color: var(--text-soft);
}

.top-actions {
  grid-area: actions;
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.btn-pill {
  min-height: 32px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 600;
  color: #f8fbff;
  cursor: pointer;
  transition: transform 180ms ease, filter 180ms ease, background 180ms ease;
}

.btn-pill:hover {
  transform: translateY(-1px);
}

.btn-pill:active {
  transform: translateY(0);
}

.btn-pill:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.btn-pill.primary {
  background: linear-gradient(165deg, rgba(32, 152, 255, 0.98), rgba(44, 106, 255, 0.9));
}

.btn-pill.accent {
  background: linear-gradient(165deg, rgba(67, 182, 255, 0.94), rgba(22, 125, 252, 0.9));
}

.btn-pill.ghost {
  background: rgba(4, 10, 30, 0.3);
}

.search-shell {
  padding: 10px 12px;
  display: grid;
  gap: 7px;
}

.search-label {
  font-size: 11px;
  color: var(--text-faint);
}

.search-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}

.city-input {
  width: 100%;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 12px;
  background: rgba(8, 17, 48, 0.24);
  min-height: 38px;
  padding: 0 12px;
  color: var(--text-main);
  font-size: 13px;
  outline: none;
}

.city-input::placeholder {
  color: rgba(232, 242, 255, 0.68);
}

.city-input:focus {
  border-color: rgba(167, 221, 255, 0.9);
  box-shadow: 0 0 0 2px rgba(147, 197, 253, 0.32);
}

.error-message {
  margin: 0;
  border-radius: 12px;
  border: 1px solid rgba(255, 150, 150, 0.58);
  background: rgba(153, 27, 27, 0.28);
  color: #fee2e2;
  padding: 9px 11px;
  font-size: 12px;
}

.weather-loading,
.weather-empty {
  min-height: 220px;
  display: grid;
  align-content: center;
  gap: 8px;
  padding: 16px;
  color: var(--text-soft);
  font-size: 14px;
}

.skeleton {
  border-radius: 10px;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.18), rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0.18));
  background-size: 200% 100%;
  animation: none;
}

.perf-simple .glass-card {
  backdrop-filter: blur(8px) saturate(118%);
  -webkit-backdrop-filter: blur(8px) saturate(118%);
  box-shadow:
    0 8px 14px rgba(10, 18, 42, 0.16),
    inset 0 1px 0 rgba(255, 255, 255, 0.24);
}

.perf-simple .cloud-c {
  display: none;
}

.perf-simple .mist {
  opacity: 0.2;
}

.perf-simple .skeleton {
  animation-duration: 2.2s;
}

.perf-off .glass-card {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  box-shadow:
    0 6px 10px rgba(10, 18, 42, 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

.perf-off .cloud,
.perf-off .mist,
.perf-off .skeleton {
  animation: none !important;
}

.perf-off .cloud-b,
.perf-off .cloud-c,
.perf-off .mist {
  display: none;
}

.perf-off .weather-app::after {
  opacity: 0.45;
}

.perf-off .hero-card::after {
  opacity: 0.55;
}

.skeleton.headline {
  width: 46%;
  height: 34px;
}

.skeleton.line {
  width: 72%;
  height: 14px;
}

.skeleton.short {
  width: 52%;
}

.skeleton.block {
  width: 100%;
  height: 120px;
}

.weather-layout {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  flex: 0 0 auto;
}

.weather-layout > * {
  flex-shrink: 0;
}

.hero-card {
  --hero-glow: rgba(255, 255, 255, 0.2);

  padding: 16px;
  min-height: 192px;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
}

.hero-card::after {
  content: '';
  position: absolute;
  width: 210px;
  height: 210px;
  border-radius: 50%;
  right: -82px;
  top: -92px;
  background: radial-gradient(circle, var(--hero-glow), transparent 70%);
  pointer-events: none;
  z-index: 0;
}

.hero-card > * {
  position: relative;
  z-index: 1;
}

.hero-location {
  max-width: 100%;
  padding-right: 54px;
}

.hero-city {
  margin: 0;
  font-size: 30px;
  line-height: 1;
  font-weight: 660;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hero-city-sub {
  margin: 5px 0 0;
  font-size: 12px;
  color: var(--text-faint);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hero-date {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-soft);
}

.hero-main {
  margin-top: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.hero-icon {
  font-size: 72px;
  filter: none;
}

.hero-text {
  text-align: right;
}

.hero-temp {
  margin: 0;
  font-size: 68px;
  line-height: 0.88;
  font-weight: 700;
  letter-spacing: -1px;
}

.hero-summary {
  margin: 8px 0 0;
  font-size: 17px;
  color: var(--text-soft);
}

.hero-pills {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.hero-pill {
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(8, 17, 48, 0.24);
  min-height: 24px;
  padding: 0 10px;
  font-size: 11px;
  display: inline-flex;
  align-items: center;
  color: var(--text-soft);
}

.hourly-card {
  padding: 12px;
  display: grid;
  gap: 9px;
}

.hourly-axis-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 11px;
  color: var(--text-faint);
}

.card-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.card-title-row h4 {
  margin: 0;
  font-size: 14px;
  letter-spacing: 0.02em;
}

.card-title-row span {
  font-size: 11px;
  color: var(--text-faint);
}

.hourly-chart-scroll {
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: 4px;
  scrollbar-width: thin;
}

.hourly-chart {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 34px;
  gap: 8px;
  align-items: end;
  min-height: 180px;
}

.hour-bar-item {
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(8, 17, 48, 0.2);
  padding: 6px 4px;
  text-align: center;
  display: grid;
  justify-items: center;
  gap: 4px;
}

.hour-bar-time {
  margin: 0;
  font-size: 10px;
  color: var(--text-faint);
}

.hour-bar-stack {
  display: grid;
  justify-items: center;
  gap: 4px;
}

.hour-bar-temp {
  margin: 0;
  font-size: 10px;
  font-weight: 650;
  color: var(--text-soft);
}

.hour-bar-shell {
  width: 15px;
  height: 96px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.16), rgba(8, 17, 48, 0.2));
  padding: 2px;
  display: flex;
  align-items: flex-end;
}

.hour-bar-fill {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  transform-origin: center bottom;
  transform: scaleY(var(--hour-scale, 0.2));
  transition: transform 220ms ease, opacity 220ms ease;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.78), var(--hour-bar-color, #91d2ff));
  box-shadow: 0 0 10px rgba(147, 202, 255, 0.48);
}

.hour-bar-icon {
  font-size: 16px;
}

.hour-bar-pop {
  margin: 0;
  font-size: 10px;
  color: var(--text-faint);
}

.details-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.daily-card {
  grid-row: span 3;
  padding: 12px;
  display: grid;
  gap: 10px;
}

.daily-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}

.daily-item {
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(8, 17, 48, 0.2);
  padding: 8px;
  display: grid;
  gap: 7px;
}

.daily-left {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.daily-label {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
}

.daily-summary {
  margin: 0;
  font-size: 11px;
  color: var(--text-faint);
}

.daily-right {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 7px;
}

.temp-min,
.temp-max {
  font-size: 12px;
  color: var(--text-soft);
}

.temp-max {
  color: var(--text-main);
  font-weight: 620;
}

.range-track {
  position: relative;
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
  overflow: hidden;
}

.range-fill {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: inherit;
  background: linear-gradient(90deg, #8ed1ff, #ffd66f, #ff9f68);
}

.sun-card,
.metric-card {
  padding: 12px;
  display: grid;
  gap: 8px;
}

.sun-time-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.sun-time-item {
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(8, 17, 48, 0.2);
  padding: 8px;
}

.sun-time-item p {
  margin: 0;
  font-size: 11px;
  color: var(--text-faint);
}

.sun-time-item strong {
  font-size: 16px;
}

.sun-curve-wrap {
  position: relative;
  min-height: 136px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: linear-gradient(180deg, rgba(9, 19, 44, 0.28), rgba(8, 17, 48, 0.12));
  padding: 8px 10px 26px;
  overflow: hidden;
}

.sun-curve-svg {
  width: 100%;
  height: 102px;
}

.sun-night-path {
  fill: none;
  stroke: rgba(141, 165, 222, 0.4);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 6 6;
}

.sun-day-path {
  fill: none;
  stroke: rgba(255, 223, 134, 0.92);
  stroke-width: 3.5;
  stroke-linecap: round;
}

.sun-horizon-line {
  stroke: rgba(255, 255, 255, 0.44);
  stroke-width: 1.6;
}

.sun-mark {
  fill: rgba(255, 255, 255, 0.86);
}

.sun-active {
  fill: #ffd36d;
  stroke: rgba(255, 255, 255, 0.88);
  stroke-width: 2;
  filter: drop-shadow(0 0 6px rgba(255, 214, 120, 0.62));
  transition: cx 360ms ease, cy 360ms ease, opacity 260ms ease;
}

.sun-active.night {
  opacity: 0.72;
}

.sun-legend {
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 6px;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 10px;
  color: var(--text-faint);
}

.sun-meta {
  margin: 0;
  font-size: 11px;
  color: var(--text-soft);
}

.metric-head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.metric-icon {
  font-size: 18px;
}

.metric-label {
  font-size: 12px;
  color: var(--text-faint);
}

.metric-value {
  margin: 0;
  font-size: 19px;
  font-weight: 680;
  line-height: 1.08;
}

.metric-hint {
  margin: 0;
  font-size: 11px;
  color: var(--text-soft);
}

.phase-day {
  --sky-top: #7fd0ff;
  --sky-bottom: #4f8fe8;
}

.phase-night {
  --sky-top: #0f234b;
  --sky-bottom: #040b22;
  --sky-accent: rgba(122, 166, 255, 0.28);
}

.scene-clear-day {
  --sky-top: #80d2ff;
  --sky-bottom: #4f92ea;
}

.scene-partly-day {
  --sky-top: #88d0ff;
  --sky-bottom: #5b97e6;
}

.scene-cloudy-day {
  --sky-top: #8ec0ee;
  --sky-bottom: #5b8ecf;
}

.scene-rain-day {
  --sky-top: #85b8ea;
  --sky-bottom: #4f82c6;
  --sky-accent: rgba(193, 214, 255, 0.3);
}

.scene-storm-day {
  --sky-top: #78a9df;
  --sky-bottom: #426faf;
  --sky-accent: rgba(170, 194, 246, 0.24);
}

.scene-snow-day {
  --sky-top: #9ccaf2;
  --sky-bottom: #6a9ad8;
  --sky-accent: rgba(235, 244, 255, 0.46);
}

.scene-clear-night,
.scene-partly-night {
  --sky-top: #0e2348;
  --sky-bottom: #040b23;
  --sky-accent: rgba(122, 166, 255, 0.3);
}

.scene-cloudy-night,
.scene-rain-night {
  --sky-top: #172a4a;
  --sky-bottom: #091327;
  --sky-accent: rgba(138, 163, 214, 0.24);
}

.scene-storm-night {
  --sky-top: #121d38;
  --sky-bottom: #040916;
  --sky-accent: rgba(147, 159, 194, 0.2);
}

.scene-snow-night {
  --sky-top: #284466;
  --sky-bottom: #0f1a34;
  --sky-accent: rgba(196, 220, 255, 0.24);
}

.scene-rain-night .cloud,
.scene-storm-night .cloud,
.scene-rain-day .cloud,
.scene-storm-day .cloud {
  opacity: 0.46;
}

.scene-snow-day .cloud,
.scene-snow-night .cloud {
  opacity: 0.6;
}

.scene-cloudy-night .sky-orb,
.scene-rain-night .sky-orb,
.scene-storm-night .sky-orb,
.scene-snow-night .sky-orb,
.scene-clear-night .sky-orb,
.scene-partly-night .sky-orb {
  background: radial-gradient(circle at 30% 30%, rgba(252, 253, 255, 0.75), rgba(182, 201, 255, 0.42));
  opacity: 0.52;
}

.theme-light {
  --card-bg: rgba(255, 255, 255, 0.45);
  --card-border: rgba(255, 255, 255, 0.56);
}

.theme-light .city-input {
  background: rgba(255, 255, 255, 0.26);
}

.theme-light .btn-pill.ghost {
  background: rgba(255, 255, 255, 0.24);
}

@keyframes cloud-drift {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(calc(100vw + 320px));
  }
}

@keyframes skeleton-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .weather-app .cloud,
  .weather-app .mist,
  .weather-app .skeleton {
    animation: none !important;
  }

  .weather-app .cloud-b,
  .weather-app .cloud-c,
  .weather-app .mist {
    display: none;
  }

  .weather-app .glass-card {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
}

@media (max-width: 1100px) {
  .details-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .daily-card {
    grid-column: 1 / -1;
    grid-row: auto;
  }
}

@media (max-width: 760px) {
  .weather-app {
    padding: 10px;
    border-radius: 12px;
  }

  .weather-topbar {
    grid-template-columns: 1fr;
    grid-template-areas:
      'main'
      'actions'
      'status';
  }

  .top-actions {
    align-items: center;
    justify-content: flex-start;
  }

  .search-row {
    grid-template-columns: 1fr;
  }

  .hero-main {
    align-items: flex-end;
  }

  .hero-city {
    font-size: 24px;
  }

  .hero-location {
    padding-right: 36px;
  }

  .hero-city-sub {
    font-size: 11px;
  }

  .hero-card {
    min-height: 170px;
  }

  .hero-temp {
    font-size: 56px;
  }

  .hourly-chart {
    min-height: 164px;
  }

  .hour-bar-shell {
    height: 86px;
  }

  .sun-curve-wrap {
    min-height: 126px;
  }

  .sun-curve-svg {
    height: 92px;
  }

  .details-grid {
    grid-template-columns: 1fr;
  }

  .sun-time-grid {
    grid-template-columns: 1fr;
  }
}
</style>
