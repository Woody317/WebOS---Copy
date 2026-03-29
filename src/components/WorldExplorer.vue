<template>
  <div class="world-explorer-container">
    <div class="explorer-header">
      <h3>世界探险</h3>
      <div class="progress-summary">
        总探索度: <span class="progress-value">{{ totalProgressPercent }}%</span>
      </div>
    </div>

    <!-- 地图滚动区域 -->
    <div class="map-scroll-container">
      <div class="map-regions-track">
        <div
          v-for="(region, idx) in REGIONS"
          :key="idx"
          :class="['region-card', { unlocked: region.progress > 0 }]"
        >
          <div class="region-icon">{{ region.icon }}</div>
          <div class="region-name">{{ region.name }}</div>
          <div class="region-progress-bar">
            <div class="progress-fill" :style="{ width: region.progress + '%' }"></div>
          </div>
          <div class="progress-text">{{ region.progress }}%</div>
        </div>
      </div>
    </div>

    <!-- 当前选中区域详情 -->
    <div v-if="selectedRegion" class="region-details">
      <div class="details-header">
        <h4>{{ selectedRegion.name }}</h4>
        <p>{{ selectedRegion.description }}</p>
      </div>
      <div class="details-stats">
        <div class="stat">
          <span class="label">探索度:</span>
          <span class="value">{{ selectedRegion.progress }}%</span>
        </div>
        <div class="stat">
          <span class="label">所需经验:</span>
          <span class="value">{{ selectedRegion.requiredExp }} xp</span>
        </div>
        <div class="stat">
          <span class="label">获得奖励:</span>
          <span class="value">{{ selectedRegion.reward }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed } from 'vue'

export default {
  name: 'WorldExplorer',
  props: {
    playerExp: {
      type: Number,
      default: 0
    }
  },
  setup(props) {
    const REGIONS = [
      { name: '乌坦城', icon: '🏛️', description: '冒险的起点', requiredExp: 0, reward: '初心者徽章' },
      { name: '魔兽山脉', icon: '⛰️', description: '危险而神秘', requiredExp: 100, reward: '猎人之剑' },
      { name: '青山镇', icon: '🏞️', description: '宁静的小镇', requiredExp: 250, reward: '翠玉匕' },
      { name: '黑岩城', icon: '🏰', description: '古老的城堡', requiredExp: 450, reward: '铁骑勋章' },
      { name: '塔戈尔大沙漠', icon: '🏜️', description: '无尽的黄沙', requiredExp: 700, reward: '沙漠之风' },
      { name: '漠铁城', icon: '🏗️', description: '沙漠中的要塞', requiredExp: 1000, reward: '铁血之心' },
      { name: '盐城', icon: '🧂', description: '晶莹的城市', requiredExp: 1350, reward: '纯盐之心' },
      { name: '云岚宗', icon: '⛩️', description: '云中的宗派', requiredExp: 1750, reward: '云岚徽记' },
      { name: '黑角域', icon: '⚫', description: '混乱的地域', requiredExp: 2200, reward: '黑角印章' },
      { name: '迦南学院', icon: '📚', description: '知识的殿堂', requiredExp: 2700, reward: '学者证书' },
      { name: '中州', icon: '🌍', description: '大陆的中心', requiredExp: 3250, reward: '中州令牌' },
      { name: '天黄城', icon: '👑', description: '皇城', requiredExp: 3850, reward: '皇城玺印' },
      { name: '焚炎谷', icon: '🔥', description: '烈火之地', requiredExp: 4500, reward: '焚炎石' },
      { name: '叶城', icon: '🍃', description: '生命之城', requiredExp: 5200, reward: '生命结晶' },
      { name: '丹域', icon: '⚗️', description: '炼丹之地', requiredExp: 6000, reward: '丹王印' },
      { name: '星陨阁', icon: '⭐', description: '星辰聚集地', requiredExp: 6850, reward: '陨星碎片' },
      { name: '远古斗圣遗迹', icon: '🏛️', description: '古圣的遗产', requiredExp: 7800, reward: '圣迹晶核' },
      { name: '莽荒古域', icon: '🌿', description: '蛮荒之地', requiredExp: 8900, reward: '蛮荒符文' },
      { name: '妖火空间', icon: '👻', description: '异次元入口', requiredExp: 10100, reward: '妖火源晶' },
      { name: '古族天墓', icon: '💀', description: '不朽的埋葬地', requiredExp: 11500, reward: '天墓钥匙' },
      { name: '古帝洞府', icon: '🗝️', description: '帝者的秘密', requiredExp: 13000, reward: '帝者传承' },
      { name: '双帝山', icon: '🏔️', description: '最高的山峰', requiredExp: 15000, reward: '双帝证明' }
    ]

    const selectedRegion = ref(REGIONS[0])

    // 计算每个区域的进度
    const regions = computed(() => {
      return REGIONS.map(region => {
        const progress = props.playerExp >= region.requiredExp 
          ? Math.min(100, Math.floor((props.playerExp - region.requiredExp) / (region.requiredExp * 0.5) * 100))
          : 0
        return { ...region, progress }
      })
    })

    // 总探索度
    const totalProgressPercent = computed(() => {
      const avgProgress = regions.value.reduce((sum, r) => sum + r.progress, 0) / regions.value.length
      return Math.round(avgProgress)
    })

    const selectRegion = (region) => {
      selectedRegion.value = region
    }

    return {
      REGIONS: regions,
      selectedRegion,
      totalProgressPercent,
      selectRegion
    }
  }
}
</script>

<style scoped>
.world-explorer-container {
  background: linear-gradient(135deg, rgba(15, 15, 35, 0.8), rgba(20, 20, 40, 0.8));
  border: 1px solid rgba(0, 255, 170, 0.2);
  border-radius: 12px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.explorer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px;
  background: rgba(0, 255, 170, 0.05);
  border-radius: 8px;
  border: 1px solid rgba(0, 255, 170, 0.2);
}

.explorer-header h3 {
  color: #00ffaa;
  font-size: 18px;
  margin: 0;
}

.progress-summary {
  color: rgba(0, 255, 170, 0.7);
  font-size: 14px;
}

.progress-value {
  color: #00ffaa;
  font-weight: 600;
}

/* 地图滚动区域 */
.map-scroll-container {
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid rgba(0, 255, 170, 0.1);
  border-radius: 8px;
  padding: 10px;
  overflow-x: auto;
  overflow-y: hidden;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 255, 170, 0.3) transparent;
}

.map-scroll-container::-webkit-scrollbar {
  height: 6px;
}

.map-scroll-container::-webkit-scrollbar-track {
  background: transparent;
}

.map-scroll-container::-webkit-scrollbar-thumb {
  background: rgba(0, 255, 170, 0.3);
  border-radius: 3px;
}

.map-scroll-container::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 255, 170, 0.5);
}

.map-regions-track {
  display: flex;
  gap: 10px;
  min-width: min-content;
}

.region-card {
  min-width: 120px;
  aspect-ratio: 1;
  background: rgba(0, 255, 170, 0.08);
  border: 1px solid rgba(0, 255, 170, 0.2);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: all 0.3s ease;
  text-align: center;
}

.region-card:hover {
  background: rgba(0, 255, 170, 0.15);
  border-color: rgba(0, 255, 170, 0.4);
  transform: translateY(-2px);
}

.region-card.unlocked {
  background: rgba(0, 255, 170, 0.12);
  border-color: rgba(0, 255, 170, 0.3);
  box-shadow: 0 0 10px rgba(0, 255, 170, 0.2);
}

.region-icon {
  font-size: 28px;
}

.region-name {
  font-size: 12px;
  color: #00ffaa;
  font-weight: 500;
  word-break: break-word;
}

.region-progress-bar {
  width: 100%;
  height: 3px;
  background: rgba(0, 255, 170, 0.1);
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #00ffaa, #ffcc00);
  transition: width 0.5s ease;
}

.progress-text {
  font-size: 10px;
  color: rgba(0, 255, 170, 0.6);
}

/* 区域详情 */
.region-details {
  background: rgba(0, 255, 170, 0.08);
  border: 1px solid rgba(0, 255, 170, 0.2);
  border-radius: 8px;
  padding: 15px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.details-header {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.details-header h4 {
  color: #00ffaa;
  margin: 0;
  font-size: 16px;
}

.details-header p {
  color: rgba(0, 255, 170, 0.6);
  margin: 0;
  font-size: 13px;
}

.details-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.stat {
  background: rgba(0, 255, 170, 0.05);
  padding: 8px;
  border-radius: 6px;
  border: 1px solid rgba(0, 255, 170, 0.15);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}

.stat .label {
  font-size: 11px;
  color: rgba(0, 255, 170, 0.6);
}

.stat .value {
  font-size: 14px;
  color: #00ffaa;
  font-weight: 600;
}
</style>
