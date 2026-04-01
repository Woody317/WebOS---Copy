<template>
  <section class="weather-app" :class="themeClass">
    <header class="weather-header">
      <div class="header-main">
        <span class="eyebrow">LIVE WEATHER</span>
        <h2>Weather Console</h2>
        <p>数据来源：Open-Meteo 免费 API（无需密钥）</p>
        <p v-if="locationLabel" class="header-location">当前：{{ locationLabel }}</p>
      </div>
      <button class="btn-refresh" type="button" :disabled="loading" @click="refreshWeather">
        {{ loading ? '刷新中...' : '刷新天气' }}
      </button>
    </header>

    <form class="search-row" @submit.prevent="searchCity">
      <input
        v-model.trim="cityKeyword"
        class="city-input"
        type="text"
        placeholder="输入城市名（如 上海 / Tokyo / London）"
      >
      <button class="btn-primary" type="submit" :disabled="loading">查询城市</button>
      <button class="btn-secondary" type="button" :disabled="loadingLocation" @click="useCurrentLocation">
        {{ loadingLocation ? '定位中...' : '精准定位' }}
      </button>
    </form>

    <div class="status-row">
      <span>定位权限：{{ locationPermissionLabel }}</span>
      <span>来源：{{ locationSourceLabel }}</span>
      <span>精度：{{ locationAccuracyLabel }}</span>
    </div>

    <p v-if="errorMessage" class="error-message">{{ errorMessage }}</p>

    <div v-if="!currentWeather && loading" class="placeholder">正在拉取天气数据...</div>

    <div v-else-if="currentWeather" class="weather-body">
      <article class="current-card">
        <div class="location-row">
          <h3>{{ locationLabel }}</h3>
          <span class="updated-at">{{ updatedAtLabel }}</span>
        </div>

        <div class="current-main">
          <span class="weather-icon">{{ currentWeather.icon }}</span>
          <div>
            <p class="temperature">{{ currentWeather.temperature }}°C</p>
            <p class="summary">{{ currentWeather.summary }}</p>
          </div>
        </div>

        <div class="metric-grid">
          <div class="metric-group-label">体感与空气</div>
          <div class="metric-item">
            <span>体感</span>
            <strong>{{ currentWeather.apparentTemperature }}°C</strong>
          </div>
          <div class="metric-item">
            <span>湿度</span>
            <strong>{{ currentWeather.humidity }}%</strong>
          </div>
          <div class="metric-item">
            <span>气压</span>
            <strong>{{ currentWeather.pressure }} hPa</strong>
          </div>
          <div class="metric-item">
            <span>可见度</span>
            <strong>{{ currentWeather.visibility }}</strong>
          </div>
          <div class="metric-item">
            <span>云量</span>
            <strong>{{ currentWeather.cloudCover }}%</strong>
          </div>
          <div class="metric-item">
            <span>降水</span>
            <strong>{{ currentWeather.precipitation }} mm</strong>
          </div>

          <div class="metric-group-label">风与紫外线</div>
          <div class="metric-item">
            <span>风速</span>
            <strong>{{ currentWeather.windSpeed }} km/h</strong>
          </div>
          <div class="metric-item">
            <span>阵风</span>
            <strong>{{ currentWeather.windGust }} km/h</strong>
          </div>
          <div class="metric-item">
            <span>风向</span>
            <strong>{{ currentWeather.windDirectionText }}</strong>
          </div>
          <div class="metric-item">
            <span>实时 UV</span>
            <strong>{{ currentWeather.uvIndex }}</strong>
          </div>
          <div class="metric-item">
            <span>UV 等级</span>
            <strong>{{ currentWeather.uvLevel }}</strong>
          </div>
          <div class="metric-item">
            <span>今日 UV 峰值</span>
            <strong>{{ currentWeather.uvIndexMax }}</strong>
          </div>

          <div class="metric-group-label">天文</div>
          <div class="metric-item">
            <span>日出</span>
            <strong>{{ astronomy.sunrise }}</strong>
          </div>
          <div class="metric-item">
            <span>日落</span>
            <strong>{{ astronomy.sunset }}</strong>
          </div>
          <div class="metric-item">
            <span>白昼时长</span>
            <strong>{{ astronomy.daylight }}</strong>
          </div>
          <div class="metric-item">
            <span>月相</span>
            <strong>{{ astronomy.moonPhase }}</strong>
          </div>
        </div>
      </article>

      <article class="forecast-card">
        <h4>未来 5 天</h4>
        <ul>
          <li v-for="day in dailyForecast" :key="day.date">
            <span class="day-label">{{ day.label }}</span>
            <span class="day-weather">{{ day.icon }} {{ day.summary }}</span>
            <span class="day-extra">UV {{ day.uvMax }} · 降水 {{ day.precipProbability }}%</span>
            <span class="day-temp">{{ day.tempMax }}° / {{ day.tempMin }}°</span>
          </li>
        </ul>
      </article>
    </div>

    <div v-else class="placeholder">输入城市或点击“精准定位”查看当地天气。</div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useTheme } from '../api/theme.js'

const STORAGE_KEY = 'webos_weather_location_v2'
const DEFAULT_CITY = '上海'

const cityKeyword = ref('')
const locationLabel = ref('')
const latitude = ref(null)
const longitude = ref(null)
const timezone = ref('auto')
const locationSource = ref('city')
const locationAccuracy = ref(null)
const locationPermission = ref('unknown')
const currentWeather = ref(null)
const dailyForecast = ref([])
const astronomy = ref({
  sunrise: '--',
  sunset: '--',
  daylight: '--',
  moonPhase: '--'
})
const errorMessage = ref('')
const loading = ref(false)
const loadingLocation = ref(false)
const updatedAtLabel = ref('')

let permissionStatusHandle = null

const { theme } = useTheme()
const themeClass = computed(() => (theme.value === 'light' ? 'theme-light' : 'theme-dark'))

const locationPermissionLabel = computed(() => {
  const map = {
    granted: '已授权',
    prompt: '待授权',
    denied: '已拒绝',
    unsupported: '浏览器不支持',
    unknown: '未知状态'
  }
  return map[locationPermission.value] || '未知状态'
})

const locationSourceLabel = computed(() => {
  const map = {
    geo: '浏览器定位',
    city: '城市查询',
    persisted: '上次记录'
  }
  return map[locationSource.value] || '未知来源'
})

const locationAccuracyLabel = computed(() => {
  if (!Number.isFinite(locationAccuracy.value)) return '--'
  return `+/- ${Math.round(locationAccuracy.value)} m`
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

  if (ratio < 0.03 || ratio >= 0.97) return `🌑 新月 (${illumination.toFixed(0)}%)`
  if (ratio < 0.22) return `🌒 娥眉月 (${illumination.toFixed(0)}%)`
  if (ratio < 0.28) return `🌓 上弦月 (${illumination.toFixed(0)}%)`
  if (ratio < 0.47) return `🌔 盈凸月 (${illumination.toFixed(0)}%)`
  if (ratio < 0.53) return `🌕 满月 (${illumination.toFixed(0)}%)`
  if (ratio < 0.72) return `🌖 亏凸月 (${illumination.toFixed(0)}%)`
  if (ratio < 0.78) return `🌗 下弦月 (${illumination.toFixed(0)}%)`
  return `🌘 残月 (${illumination.toFixed(0)}%)`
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
  } catch (error) {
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
  } catch (error) {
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

const fetchForecast = async (lat, lon, tz = 'auto') => {
  const query = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    timezone: tz || 'auto',
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,cloud_cover',
    hourly: 'uv_index,visibility',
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

  const daily = data?.daily
  if (!daily || !Array.isArray(daily.time)) {
    dailyForecast.value = []
    astronomy.value = {
      sunrise: '--',
      sunset: '--',
      daylight: '--',
      moonPhase: resolveMoonPhase(current.time)
    }
    return
  }

  const todaySunrise = daily.sunrise?.[0] || null
  const todaySunset = daily.sunset?.[0] || null
  astronomy.value = {
    sunrise: formatClock(todaySunrise),
    sunset: formatClock(todaySunset),
    daylight: formatDaylight(todaySunrise, todaySunset),
    moonPhase: resolveMoonPhase(daily.time?.[0] || current.time)
  }

  dailyForecast.value = daily.time.map((date, index) => {
    const weatherMeta = resolveWeatherText(daily.weather_code?.[index])
    return {
      date,
      label: formatDayLabel(date, index),
      icon: weatherMeta.icon,
      summary: weatherMeta.text,
      tempMax: roundNumber(daily.temperature_2m_max?.[index]),
      tempMin: roundNumber(daily.temperature_2m_min?.[index]),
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
    updatedAtLabel.value = `更新于 ${new Date().toLocaleTimeString()}`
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
  } catch (error) {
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
  } catch (error) {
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

const useCurrentLocation = async ({ silent = false } = {}) => {
  await updatePermissionState()

  if (!navigator.geolocation) {
    if (!silent) {
      errorMessage.value = '当前环境不支持定位功能'
    }
    return false
  }

  loadingLocation.value = true
  if (!silent) {
    errorMessage.value = ''
  }

  try {
    let position
    try {
      position = await requestCurrentPosition({
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      })
    } catch (error) {
      // 高精度失败时回退到普通定位，避免在室内长时间超时。
      position = await requestCurrentPosition({
        enableHighAccuracy: false,
        timeout: 10000,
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
  } catch (error) {
    if (!silent) {
      errorMessage.value = resolveGeoError(error)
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
  await updatePermissionState()

  const geoLoaded = await useCurrentLocation({ silent: true })
  if (geoLoaded) {
    return
  }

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
  if (permissionStatusHandle) {
    permissionStatusHandle.onchange = null
    permissionStatusHandle = null
  }
})
</script>

<style scoped>
.weather-app {
  --wa-bg: linear-gradient(160deg, rgba(8, 18, 31, 0.95), rgba(15, 30, 52, 0.88));
  --wa-panel-bg: rgba(10, 20, 35, 0.78);
  --wa-panel-border: rgba(152, 200, 255, 0.26);
  --wa-text: #eaf3ff;
  --wa-muted: rgba(212, 228, 255, 0.72);
  --wa-primary: #4aa5ff;
  --wa-primary-hover: #6ab4ff;
  --wa-input-bg: rgba(7, 16, 28, 0.9);
  --wa-input-border: rgba(128, 177, 246, 0.3);
  --wa-danger: #f88989;

  width: 100%;
  height: 100%;
  border-radius: 12px;
  border: 1px solid var(--wa-panel-border);
  background: var(--wa-bg);
  color: var(--wa-text);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-x: hidden;
  overflow-y: auto;
}

.weather-app.theme-light {
  --wa-bg: linear-gradient(160deg, rgba(245, 250, 255, 0.98), rgba(231, 241, 255, 0.95));
  --wa-panel-bg: rgba(255, 255, 255, 0.9);
  --wa-panel-border: rgba(24, 51, 94, 0.16);
  --wa-text: #172b45;
  --wa-muted: rgba(36, 58, 88, 0.72);
  --wa-primary: #2f79da;
  --wa-primary-hover: #1f69c8;
  --wa-input-bg: rgba(255, 255, 255, 0.95);
  --wa-input-border: rgba(64, 108, 177, 0.24);
  --wa-danger: #ca5151;
}

.weather-header {
  border: 1px solid var(--wa-panel-border);
  border-radius: 10px;
  background: var(--wa-panel-bg);
  padding: 11px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.header-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.header-main h2 {
  margin: 0;
  font-size: 22px;
}

.header-main p {
  margin: 0;
  font-size: 12px;
  color: var(--wa-muted);
}

.header-location {
  margin: 0;
  font-size: 12px;
  color: var(--wa-muted);
}

.eyebrow {
  font-size: 10px;
  letter-spacing: 0.16em;
  color: var(--wa-muted);
}

.search-row {
  display: grid;
  grid-template-columns: minmax(200px, 1fr) auto auto;
  gap: 8px;
}

.status-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  font-size: 12px;
  color: var(--wa-muted);
  border: 1px solid color-mix(in srgb, var(--wa-panel-border) 70%, transparent);
  border-radius: 8px;
  padding: 6px 10px;
  background: color-mix(in srgb, var(--wa-panel-bg) 82%, transparent);
}

.city-input {
  width: 100%;
  border-radius: 9px;
  border: 1px solid var(--wa-input-border);
  background: var(--wa-input-bg);
  color: var(--wa-text);
  min-height: 38px;
  padding: 0 12px;
  outline: none;
}

.city-input:focus {
  border-color: color-mix(in srgb, var(--wa-primary) 68%, white 32%);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--wa-primary) 26%, transparent);
}

.btn-primary,
.btn-secondary,
.btn-refresh {
  min-height: 36px;
  border-radius: 9px;
  border: 1px solid transparent;
  padding: 0 12px;
  cursor: pointer;
  transition: filter 0.2s ease, transform 0.2s ease;
}

.btn-primary,
.btn-refresh {
  background: var(--wa-primary);
  color: #f8fcff;
}

.btn-primary:hover,
.btn-refresh:hover {
  background: var(--wa-primary-hover);
}

.btn-secondary {
  background: color-mix(in srgb, var(--wa-panel-bg) 72%, #ffffff 28%);
  border-color: var(--wa-panel-border);
  color: var(--wa-text);
}

.btn-primary:disabled,
.btn-secondary:disabled,
.btn-refresh:disabled {
  cursor: not-allowed;
  opacity: 0.72;
}

.error-message {
  margin: 0;
  padding: 9px 11px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--wa-danger) 38%, transparent);
  background: color-mix(in srgb, var(--wa-danger) 14%, transparent);
  color: var(--wa-danger);
  font-size: 13px;
}

.placeholder {
  flex: 1;
  border-radius: 10px;
  border: 1px dashed var(--wa-panel-border);
  background: color-mix(in srgb, var(--wa-panel-bg) 72%, transparent);
  display: grid;
  place-items: center;
  color: var(--wa-muted);
  font-size: 14px;
}

.weather-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 10px;
}

.current-card,
.forecast-card {
  border: 1px solid var(--wa-panel-border);
  border-radius: 10px;
  background: var(--wa-panel-bg);
  padding: 12px;
}

.current-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.location-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.location-row h3 {
  margin: 0;
  font-size: 20px;
}

.updated-at {
  color: var(--wa-muted);
  font-size: 12px;
}

.current-main {
  display: flex;
  align-items: center;
  gap: 10px;
}

.weather-icon {
  font-size: 46px;
}

.temperature {
  margin: 0;
  font-size: 42px;
  line-height: 1;
  font-weight: 700;
}

.summary {
  margin: 4px 0 0;
  color: var(--wa-muted);
  font-size: 14px;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.metric-group-label {
  grid-column: 1 / -1;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--wa-muted);
  padding-top: 2px;
}

.metric-item {
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--wa-panel-border) 80%, transparent);
  background: color-mix(in srgb, var(--wa-panel-bg) 84%, #ffffff 16%);
  padding: 9px 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}

.metric-item span {
  color: var(--wa-muted);
}

.forecast-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.forecast-card h4 {
  margin: 0;
  font-size: 16px;
}

.forecast-card ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow: auto;
}

.forecast-card li {
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--wa-panel-border) 70%, transparent);
  background: color-mix(in srgb, var(--wa-panel-bg) 84%, #ffffff 16%);
  padding: 8px 10px;
  display: grid;
  grid-template-columns: 84px 1fr auto auto;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.day-label {
  color: var(--wa-muted);
}

.day-weather {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.day-extra {
  color: var(--wa-muted);
}

.day-temp {
  font-weight: 700;
  justify-self: end;
}

@media (max-width: 900px) {
  .weather-body {
    grid-template-columns: 1fr;
    overflow: auto;
  }

  .search-row {
    grid-template-columns: 1fr;
  }

  .metric-grid {
    grid-template-columns: 1fr;
  }

  .forecast-card li {
    grid-template-columns: 72px 1fr;
  }

  .day-temp {
    justify-self: start;
  }
}
</style>
