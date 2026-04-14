<template>
  <div class="tf-root" :class="[`bg-mode-${bgMode}`, `theme-${theme}`]">
    <!-- 背景层（轻量动画，不占用太多性能） -->
    <div class="tf-background">
      <div v-if="bgMode === 1" class="bg-layer bg-soft-gradient"></div>
      <div v-else-if="bgMode === 2" class="bg-layer bg-grid-pulse"></div>
      <div v-else class="bg-layer bg-plain"></div>
    </div>

    <div class="tf-content">
      <!-- 顶部信息栏 -->
      <header class="tf-header">
        <div class="tf-header-left">
          <div class="tf-app-badge">TF</div>
          <div>
            <div class="tf-eyebrow">TaskFlow</div>
            <h2 class="tf-title">任务日历</h2>
          </div>
        </div>
        <div class="tf-header-right">
          <div class="tf-level-card">
            <div class="tf-level-main">
              <div class="tf-level-label">当前境界</div>
              <div class="tf-level-name">{{ currentLevel.name }}</div>
            </div>
            <div class="tf-level-progress">
              <div class="tf-level-progress-bar">
                <div
                  class="tf-level-progress-fill"
                  :style="{ '--progress': (levelProgressPercent / 100).toFixed(4) }"
                ></div>
              </div>
              <div class="tf-level-progress-text">
                <span>{{ state.player.totalExp }} xp</span>
                <span v-if="nextLevel">距下一级还需 {{ expToNextLevel }} xp</span>
                <span v-else>已达到最高境界</span>
              </div>
            </div>
          </div>
          <div class="tf-header-side">
            <div class="tf-header-stat">
              <span class="label">连续修炼</span>
              <span class="value">{{ state.player.consecutiveDays }} 天</span>
            </div>
            <div class="tf-header-stat">
              <span class="label">今日完成</span>
              <span class="value">{{ todayCompletedCount }} / {{ todayTotalCount }}</span>
            </div>
            <button class="btn-checkin" @click="handleDailyCheckin" :disabled="hasCheckedInToday">
              <span v-if="hasCheckedInToday">✅ 已签到</span>
              <span v-else>📅 每日签到 +1 xp</span>
            </button>
          </div>
          <div class="tf-header-settings">
            <div class="tf-bg-toggle-label">背景动画</div>
            <div class="tf-bg-toggle">
              <button
                v-for="mode in [1, 2, 3]"
                :key="mode"
                class="bg-toggle-btn"
                :class="{ active: bgMode === mode }"
                @click="setBgMode(mode)"
              >
                {{ bgModeLabel(mode) }}
              </button>
            </div>
          </div>
        </div>
      </header>

      <!-- 主布局：按顺序：日历、此日任务、今日挑战、世界探索、历史记录、成就系统 -->
      <div class="tf-main-layout">
        <section class="tf-flow">
          <!-- 日历 -->
          <div class="tf-panel tf-calendar-panel">
            <div class="tf-panel-header">
              <div>
                <div class="panel-title">日历</div>
                <div class="panel-subtitle">{{ calendarTitle }}</div>
              </div>
              <div class="calendar-nav">
                <button class="icon-btn" @click="prevMonth" title="上个月">◀</button>
                <button class="icon-btn" @click="goToday" title="回到今天">今</button>
                <button class="icon-btn" @click="nextMonth" title="下个月">▶</button>
              </div>
            </div>
            <div class="calendar-grid">
              <div class="calendar-weekday" v-for="w in weekdays" :key="w">{{ w }}</div>
              <div
                v-for="day in calendarDays"
                :key="day.key"
                class="calendar-day"
                :class="{
                  'other-month': day.isOtherMonth,
                  today: day.isToday,
                  selected: day.isSelected,
                  'has-tasks': day.taskCount > 0,
                  'all-completed': day.taskCount > 0 && day.completedCount === day.taskCount
                }"
                @click="selectDate(day.dateStr)"
              >
                <div class="day-number">{{ day.date }}</div>
                <div v-if="day.taskCount > 0" class="day-indicator">
                  <span class="task-count">{{ day.completedCount }}/{{ day.taskCount }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 此日任务 -->
          <div class="tf-panel tf-tasks-panel">
            <div class="tf-panel-header">
              <div>
                <div class="panel-title">此日任务</div>
                <div class="panel-subtitle">
                  {{ selectedDateLabel }} · 共 {{ tasksForSelectedDate.length }} 个任务
                </div>
              </div>
              <button class="btn-primary" @click="openTaskModal">＋ 添加任务</button>
            </div>

            <div class="tasks-section">
              <div v-if="tasksForSelectedDate.length === 0" class="empty-state">
                <p>这一天还没有任务，点击下方「添加任务」开始安排吧。</p>
                <button class="btn-primary empty-add-btn" @click="openTaskModal">＋ 添加任务</button>
              </div>
              <ul v-else class="task-list">
                <li
                  v-for="task in tasksForSelectedDate"
                  :key="task.id"
                  class="task-item"
                  :class="{ completed: task.completed }"
                >
                  <div class="task-main">
                    <div class="task-title-line">
                      <span class="task-title">{{ task.name }}</span>
                      <span class="task-points">+{{ task.points }} xp</span>
                    </div>
                    <div class="task-meta-line">
                      <span class="task-priority" :class="priorityClass(task.priority)">
                        {{ priorityLabel(task.priority) }}
                      </span>
                      <span v-if="task.deadline" class="task-deadline">截止 {{ task.deadline }}</span>
                      <span v-if="task.completed" class="task-status">已完成</span>
                    </div>
                    <p v-if="task.description" class="task-desc">{{ task.description }}</p>
                  </div>
                  <div class="task-actions">
                    <button class="btn-action" @click="openTaskDetail(task)">
                      详细信息
                    </button>
                    <button
                      class="btn-action complete"
                      @click="toggleTaskComplete(task)"
                    >
                      {{ task.completed ? '取消完成' : '完成任务' }}
                    </button>
                    <button class="btn-action delete" @click="deleteTask(task)">删除</button>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          <!-- 今日挑战 -->
          <div class="tf-panel tf-challenge-panel">
            <div class="tf-panel-header small">
              <div>
                <div class="panel-title">今日挑战</div>
                <div class="panel-subtitle">每天随机 3 条修炼任务</div>
              </div>
            </div>
            <div v-if="activeChallenges.length === 0" class="empty-state small">
              <p>暂无挑战。</p>
            </div>
            <ul v-else class="challenge-list">
              <li
                v-for="ch in activeChallenges"
                :key="ch.id"
                class="challenge-item"
                :class="{ completed: ch.completed, claimed: ch.claimed }"
              >
                <div class="challenge-main">
                  <div class="challenge-title">{{ ch.title }}</div>
                  <div class="challenge-desc">{{ ch.description }}</div>
                  <div class="challenge-progress">
                    <div class="challenge-progress-bar">
                      <div
                        class="challenge-progress-fill"
                        :style="{ width: ch.progressPercent + '%' }"
                      ></div>
                    </div>
                    <div class="challenge-meta">
                      <span>{{ ch.progressText }}</span>
                      <span class="reward">奖励 {{ ch.reward }} xp</span>
                    </div>
                  </div>
                </div>
                <div class="challenge-actions">
                  <button
                    class="btn-action primary"
                    :disabled="!ch.completed || ch.claimed"
                    @click="claimChallenge(ch)"
                  >
                    <span v-if="ch.claimed">已领取</span>
                    <span v-else-if="ch.completed">领取奖励</span>
                    <span v-else>未完成</span>
                  </button>
                </div>
              </li>
            </ul>
          </div>

          <!-- 世界探索 -->
          <div class="tf-panel tf-world-panel">
            <div class="tf-panel-header">
              <div>
                <div class="panel-title">世界探索</div>
                <div class="panel-subtitle">完成任务积累探索度，解锁新区域</div>
              </div>
            </div>
            <div class="world-strip" ref="worldStripRef">
              <div
                v-for="region in worldRegions"
                :key="region.name"
                class="region-card"
                :class="{ unlocked: region.unlocked, completed: region.completed }"
              >
                <div class="region-name">{{ region.name }}</div>
                <div class="region-progress-bar">
                  <div
                    class="region-progress-fill"
                    :style="{ width: Math.round(region.progress * 100) + '%' }"
                  ></div>
                </div>
                <div class="region-meta">
                  <span v-if="region.completed">已完全探索</span>
                  <span v-else-if="region.unlocked">探索度 {{ Math.round(region.progress * 100) }}%</span>
                  <span v-else>需 {{ region.requiredExp }} xp 解锁</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 历史记录 -->
          <div class="tf-panel tf-history-panel">
            <div class="tf-panel-header small">
              <div>
                <div class="panel-title">历史记录</div>
                <div class="panel-subtitle">查看已完成任务</div>
              </div>
            </div>
            <div v-if="historyGroups.length === 0" class="empty-state small">
              <p>还没有完成过任何任务。</p>
            </div>
            <div v-else class="history-list">
              <div v-for="group in historyGroups" :key="group.date" class="history-group">
                <div class="history-date">{{ group.dateDisplay }}</div>
                <ul>
                  <li v-for="task in group.tasks" :key="task.id" class="history-item">
                    <span class="history-name">{{ task.name }}</span>
                    <span class="history-meta">
                      +{{ task.points }} xp · 完成于 {{ formatDateTime(task.completedAt) }}
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <!-- 成就系统 -->
          <div class="tf-panel tf-achievement-panel">
            <div class="tf-panel-header small">
              <div>
                <div class="panel-title">成就系统</div>
                <div class="panel-subtitle">解锁修炼境界与独立成就</div>
              </div>
            </div>
            <div class="achievements-grid">
              <div v-for="(ach, idx) in unlockedAchievements" :key="idx" class="achievement-badge unlocked">
                <div class="badge-icon">{{ ach.icon }}</div>
                <div class="badge-label">{{ ach.label }}</div>
              </div>
              <div
                v-for="(ach, idx) in lockedAchievements"
                :key="`locked-${idx}`"
                class="achievement-badge locked"
              >
                <div class="badge-icon">🔒</div>
                <div class="badge-label">{{ ach.label }}</div>
                <div class="badge-requirement">{{ ach.requirement }}</div>
              </div>
            </div>
            <div class="special-achievements" v-if="specialAchievements.length">
              <div class="special-title">独立成就</div>
              <div class="special-grid">
                <div
                  v-for="ach in specialAchievements"
                  :key="ach.id"
                  class="special-item"
                  :class="{ unlocked: ach.unlocked }"
                >
                  <div class="special-icon">{{ ach.icon }}</div>
                  <div class="special-main">
                    <div class="special-label">{{ ach.label }}</div>
                    <div class="special-desc">{{ ach.description }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <!-- 新建任务弹窗 -->
    <div v-if="showTaskDialog" class="tf-modal-overlay">
      <div class="tf-modal">
        <div class="tf-modal-header">
          <h3>{{ editingTask ? '编辑任务' : '新建任务' }}</h3>
          <button class="btn-close" @click="closeTaskModal">✕</button>
        </div>
        <div class="tf-modal-body">
          <div class="form-row">
            <label class="form-label">任务名称</label>
            <input
              v-model="taskForm.name"
              type="text"
              class="form-input"
              placeholder="例如：今天阅读 30 分钟"
            />
          </div>
          <div class="form-row">
            <label class="form-label">截止时间（HH:MM）</label>
            <div class="time-input-wrap">
              <input
                ref="deadlineInputRef"
                v-model="taskForm.deadline"
                type="time"
                class="form-input"
              />
              <button
                class="time-picker-btn"
                type="button"
                aria-label="选择截止时间"
                @click="openTimePicker('deadline')"
              >
                ⏱
              </button>
            </div>
          </div>
          <div class="form-row form-row-inline">
            <label class="form-label">提醒时间</label>
            <div class="form-inline-fields">
              <label class="checkbox-label">
                <input type="checkbox" v-model="taskForm.remindEnabled" />
                开启提醒
              </label>
              <div class="time-input-wrap small">
                <input
                  ref="remindTimeInputRef"
                  v-model="taskForm.remindTime"
                  type="time"
                  class="form-input small"
                  :disabled="!taskForm.remindEnabled"
                />
                <button
                  class="time-picker-btn"
                  type="button"
                  aria-label="选择提醒时间"
                  :disabled="!taskForm.remindEnabled"
                  @click="openTimePicker('remind')"
                >
                  ⏱
                </button>
              </div>
            </div>
          </div>
          <div class="form-row">
            <label class="form-label">优先级</label>
            <select v-model.number="taskForm.priority" class="form-input">
              <option :value="0">低</option>
              <option :value="1">中</option>
              <option :value="2">高</option>
            </select>
          </div>
          <div class="form-row">
            <label class="form-label">经验值</label>
            <input v-model.number="taskForm.points" type="number" min="1" max="99" class="form-input" />
          </div>
          <div class="form-row">
            <label class="form-label">备注说明（可选）</label>
            <textarea
              v-model="taskForm.description"
              class="form-input autosize-textarea"
              rows="3"
              @input="autoResizeTextarea($event)"
            ></textarea>
          </div>
        </div>
        <div class="tf-modal-footer">
          <button class="btn-secondary" @click="closeTaskModal">取消</button>
          <button class="btn-primary" @click="submitTask">保存</button>
        </div>
      </div>
    </div>

    <!-- 任务详情弹窗 -->
    <div v-if="showTaskDetailDialog && detailTask" class="tf-modal-overlay">
      <div class="tf-modal">
        <div class="tf-modal-header">
          <h3>任务详情</h3>
          <button class="btn-close" @click="closeTaskDetailDialog">✕</button>
        </div>
        <div class="tf-modal-body">
          <div class="form-row">
            <div class="form-label">任务名称</div>
            <div>{{ detailTask.name }}</div>
          </div>
          <div class="form-row">
            <div class="form-label">日期</div>
            <div>{{ detailTask.date }}</div>
          </div>
          <div class="form-row">
            <div class="form-label">截止时间</div>
            <div>{{ detailTask.deadline || '-' }}</div>
          </div>
          <div class="form-row">
            <div class="form-label">提醒</div>
            <div>
              <span v-if="detailTask.remindEnabled">
                已开启 · {{ detailTask.remindTime || detailTask.deadline || '-' }}
              </span>
              <span v-else>未开启</span>
            </div>
          </div>
          <div class="form-row">
            <div class="form-label">优先级</div>
            <div>{{ priorityLabel(detailTask.priority) }}</div>
          </div>
          <div class="form-row">
            <div class="form-label">经验值</div>
            <div>{{ detailTask.points }}</div>
          </div>
          <div class="form-row">
            <div class="form-label">状态</div>
            <div>{{ detailTask.completed ? '已完成' : '未完成' }}</div>
          </div>
          <div class="form-row" v-if="detailTask.description">
            <div class="form-label">备注说明</div>
            <div>{{ detailTask.description }}</div>
          </div>
          <div class="form-row">
            <div class="form-label">创建时间</div>
            <div>{{ formatDateTime(detailTask.createdAt) }}</div>
          </div>
          <div class="form-row">
            <div class="form-label">完成时间</div>
            <div>{{ formatDateTime(detailTask.completedAt) }}</div>
          </div>
        </div>
        <div class="tf-modal-footer">
          <button class="btn-secondary" @click="closeTaskDetailDialog">关闭</button>
          <button class="btn-primary" @click="beginEditTaskFromDetail">修改</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { fileAPI } from '../api/client.js'
import { notifySuccess, notifyError, notifyInfo } from '../api/notification.js'
import { useTheme } from '../api/theme.js'
import { useTabStore } from '../stores/tabStore.js'

const DATA_FILE_PATH = '/taskflow-data.json'
const REMINDER_FILE_PATH = '/taskflow-reminders.json'

// 生成等级：斗者~斗尊各 1-9 星，斗圣（半圣/斗圣）+ 斗帝
function generateLevels() {
  const phases = [
    { base: '斗者', stars: 9 },
    { base: '斗师', stars: 9 },
    { base: '大斗师', stars: 9 },
    { base: '斗灵', stars: 9 },
    { base: '斗王', stars: 9 },
    { base: '斗皇', stars: 9 },
    { base: '斗宗', stars: 9 },
    { base: '斗尊', stars: 9 }
  ]

  const levels = []
  let threshold = 0
  let step = 20 // 初始每级所需经验，逐步递增

  const starMap = ['一星', '二星', '三星', '四星', '五星', '六星', '七星', '八星', '九星']

  phases.forEach((phase) => {
    for (let i = 0; i < phase.stars; i++) {
      levels.push({
        name: `${phase.base}${starMap[i]}`,
        threshold,
        icon: '⭐'
      })
      threshold += Math.round(step)
      step *= 1.08
    }
  })

  // 斗圣（半圣、斗圣）
  const doushengStages = [
    { name: '斗圣·半圣', icon: '🌙' },
    { name: '斗圣', icon: '🌟' }
  ]
  doushengStages.forEach((stage) => {
    levels.push({ name: stage.name, threshold, icon: stage.icon })
    threshold += Math.round(step * 1.2)
    step *= 1.12
  })

  // 最终境界：斗帝
  levels.push({ name: '斗帝', threshold, icon: '👑' })

  return levels
}

const LEVELS = generateLevels()

const REGION_NAMES = [
  '乌坦城',
  '魔兽山脉',
  '青山镇',
  '黑岩城',
  '塔戈尔大沙漠',
  '漠铁城',
  '盐城',
  '云岚宗',
  '黑角域',
  '迦南学院',
  '中州',
  '天黄城',
  '焚炎谷',
  '叶城',
  '丹域',
  '星陨阁',
  '远古斗圣遗迹',
  '莽荒古域',
  '妖火空间',
  '古族天墓',
  '古帝洞府',
  '双帝山'
]

const EXP_PER_REGION = 80

// 世界探索每一段经验需求：按 1.5 倍递增
const REGION_EXP_BASE = REGION_NAMES.map((_, index) =>
  Math.round(EXP_PER_REGION * Math.pow(1.5, index))
)

const REGION_EXP_THRESHOLDS = (() => {
  const arr = []
  let acc = 0
  REGION_EXP_BASE.forEach((req) => {
    const min = acc
    const max = acc + req
    arr.push({ min, max })
    acc = max
  })
  return arr
})()

// 挑战池：每天随机抽 3 条
const CHALLENGE_POOL = [
  {
    id: 'complete_3_today',
    title: '今日完成 3 个任务',
    description: '在今天完成至少 3 个任务。',
    type: 'complete_tasks_today',
    target: 3,
    reward: 3
  },
  {
    id: 'high_priority_1',
    title: '高优先级突击',
    description: '完成至少 1 个「高」优先级任务。',
    type: 'complete_high_priority_today',
    target: 1,
    reward: 3
  },
  {
    id: 'checkin',
    title: '每日签到',
    description: '完成一次每日签到。',
    type: 'checkin',
    target: 1,
    reward: 2
  },
  {
    id: 'streak_3',
    title: '连续修炼 3 天',
    description: '保持至少 3 天的连续完成任务。',
    type: 'streak_days',
    target: 3,
    reward: 4
  },
  {
    id: 'complete_today_1',
    title: '今日不摆烂',
    description: '今天至少完成 1 个任务。',
    type: 'complete_tasks_today',
    target: 1,
    reward: 2
  },
  {
    id: 'total_10',
    title: '累计完成 10 个任务',
    description: '总完成任务数达到 10 个。',
    type: 'total_completed',
    target: 10,
    reward: 5
  }
]

function formatDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseDate(str) {
  if (!str) return null
  const [y, m, d] = str.split('-').map((n) => parseInt(n, 10))
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

function daysBetween(a, b) {
  const da = parseDate(a)
  const db = parseDate(b)
  if (!da || !db) return NaN
  const msPerDay = 24 * 60 * 60 * 1000
  return Math.round((db.setHours(0, 0, 0, 0) - da.setHours(0, 0, 0, 0)) / msPerDay)
}

function createDefaultState() {
  const today = new Date()
  const todayStr = formatDate(today)
  return {
    version: 1,
    today: todayStr,
    selectedDate: todayStr,
    player: {
      totalExp: 0,
      consecutiveDays: 0,
      lastCompletedDate: null,
      lastCheckinDate: null,
      totalCompletedTasks: 0
    },
    tasks: {},
    settings: {
      bgMode: 1
    },
    challenges: {
      todayDate: null,
      dailyIds: [],
      claimedByDate: {}
    }
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function normalizeLoadedState(raw) {
  const fallback = createDefaultState()
  if (!isPlainObject(raw)) return fallback

  const normalized = {
    ...fallback,
    ...raw,
    player: {
      ...fallback.player,
      ...(isPlainObject(raw.player) ? raw.player : {})
    },
    settings: {
      ...fallback.settings,
      ...(isPlainObject(raw.settings) ? raw.settings : {})
    },
    challenges: {
      ...fallback.challenges,
      ...(isPlainObject(raw.challenges) ? raw.challenges : {})
    }
  }

  const rawTasks = isPlainObject(raw.tasks) ? raw.tasks : {}
  normalized.tasks = {}
  Object.entries(rawTasks).forEach(([dateStr, taskList]) => {
    if (!Array.isArray(taskList)) return
    const sanitized = taskList
      .filter((task) => isPlainObject(task))
      .map((task, idx) => ({
        id: task.id || `legacy-${dateStr}-${idx}`,
        name: typeof task.name === 'string' && task.name.trim() ? task.name : '未命名任务',
        description: typeof task.description === 'string' ? task.description : '',
        date: typeof task.date === 'string' && task.date ? task.date : dateStr,
        deadline: typeof task.deadline === 'string' ? task.deadline : '',
        remindEnabled: !!task.remindEnabled,
        remindTime: typeof task.remindTime === 'string' ? task.remindTime : '',
        reminded: !!task.reminded,
        priority: Number.isFinite(Number(task.priority)) ? Number(task.priority) : 0,
        points: Number.isFinite(Number(task.points)) && Number(task.points) > 0 ? Number(task.points) : 1,
        completed: !!task.completed,
        createdAt: task.createdAt || null,
        completedAt: task.completedAt || task.completedDate || null
      }))
    if (sanitized.length > 0) {
      normalized.tasks[dateStr] = sanitized
    }
  })

  const bgMode = Number(normalized.settings.bgMode)
  normalized.settings.bgMode = bgMode >= 1 && bgMode <= 3 ? bgMode : 1

  const rawChallenges = isPlainObject(normalized.challenges) ? normalized.challenges : {}
  normalized.challenges = {
    ...fallback.challenges,
    ...rawChallenges,
    dailyIds: Array.isArray(rawChallenges.dailyIds) ? rawChallenges.dailyIds : [],
    claimedByDate: isPlainObject(rawChallenges.claimedByDate) ? rawChallenges.claimedByDate : {}
  }
  Object.keys(normalized.challenges.claimedByDate).forEach((dateKey) => {
    if (!isPlainObject(normalized.challenges.claimedByDate[dateKey])) {
      normalized.challenges.claimedByDate[dateKey] = {}
    }
  })

  const today = new Date()
  normalized.today = formatDate(today)
  if (typeof normalized.selectedDate !== 'string' || !parseDate(normalized.selectedDate)) {
    normalized.selectedDate = normalized.today
  }

  return normalized
}

async function ensureReminderStoreInitializedFromTasks(tasks) {
  try {
    const res = await fileAPI.readFile(REMINDER_FILE_PATH)
    const text = res.data?.content ?? res.content
    JSON.parse(text || '{}')
    return
  } catch (error) {
    const store = { tasks: {} }
    if (isPlainObject(tasks)) {
      Object.values(tasks).forEach((list) => {
        ;(list || []).forEach((t) => {
          if (!t || !t.remindEnabled || !t.remindTime) return
          store.tasks[t.id] = {
            id: t.id,
            name: t.name,
            date: t.date,
            remindTime: t.remindTime,
            reminded: !!t.reminded,
            completed: !!t.completed
          }
        })
      })
    }
    try {
      await fileAPI.writeFile(REMINDER_FILE_PATH, JSON.stringify(store, null, 2))
    } catch (writeError) {
      // 静默忽略初始化失败
    }
  }
}

async function updateReminderStoreForTask(task) {
  if (!task || !task.id) return
  try {
    const res = await fileAPI.readFile(REMINDER_FILE_PATH)
    const text = res.data?.content ?? res.content
    const parsed = JSON.parse(text || '{}')
    const store = isPlainObject(parsed) ? parsed : {}
    if (!isPlainObject(store.tasks)) {
      store.tasks = {}
    }

    if (task.remindEnabled && task.remindTime) {
      const existing = store.tasks[task.id] || {}
      store.tasks[task.id] = {
        ...existing,
        id: task.id,
        name: task.name,
        date: task.date,
        remindTime: task.remindTime,
        reminded: existing.reminded || false,
        completed: !!task.completed
      }
    } else if (store.tasks[task.id]) {
      delete store.tasks[task.id]
    }

    await fileAPI.writeFile(REMINDER_FILE_PATH, JSON.stringify(store, null, 2))
  } catch (error) {
    const store = { tasks: {} }
    if (task.remindEnabled && task.remindTime) {
      store.tasks[task.id] = {
        id: task.id,
        name: task.name,
        date: task.date,
        remindTime: task.remindTime,
        reminded: false,
        completed: !!task.completed
      }
    }
    try {
      await fileAPI.writeFile(REMINDER_FILE_PATH, JSON.stringify(store, null, 2))
    } catch (writeError) {
      // 静默忽略写入失败
    }
  }
}

async function removeReminderForTaskId(taskId) {
  if (!taskId) return
  try {
    const res = await fileAPI.readFile(REMINDER_FILE_PATH)
    const text = res.data?.content ?? res.content
    const parsed = JSON.parse(text || '{}')
    const store = isPlainObject(parsed) ? parsed : {}
    if (!isPlainObject(store.tasks)) {
      store.tasks = {}
    }
    if (store.tasks[taskId]) {
      delete store.tasks[taskId]
      await fileAPI.writeFile(REMINDER_FILE_PATH, JSON.stringify(store, null, 2))
    }
  } catch (error) {
    // 静默忽略
  }
}

export default {
  name: 'TaskFlowApp',
  setup() {
    const { theme } = useTheme()
    const tabStore = useTabStore()
    const state = reactive(createDefaultState())

    const isLoading = ref(true)
    const isSaving = ref(false)
    const saveError = ref(null)
    const worldStripRef = ref(null)

    const calendarYear = ref(new Date().getFullYear())
    const calendarMonth = ref(new Date().getMonth())

    const showTaskDialog = ref(false)
    const taskForm = reactive({
      name: '',
      deadline: '',
      remindEnabled: false,
      remindTime: '',
      priority: 1,
      points: 1,
      description: ''
    })
    const deadlineInputRef = ref(null)
    const remindTimeInputRef = ref(null)

    let saveTimer = null

    const weekdays = ['日', '一', '二', '三', '四', '五', '六']

    function resolveTaskflowTab() {
      const active = tabStore.activeTab
      if (active?.type === 'taskflow') {
        return active
      }
      return tabStore.tabs.find((tab) => tab.type === 'taskflow') || null
    }

    function persistCalendarUiStateToTabMeta() {
      const taskflowTab = resolveTaskflowTab()
      if (!taskflowTab) return

      tabStore.updateTabMeta(taskflowTab.id, {
        selectedDate: state.selectedDate,
        calendarYear: calendarYear.value,
        calendarMonth: calendarMonth.value,
        jumpToTodayOnFirstMount: false
      })
    }

    function restoreCalendarUiStateFromTabMeta() {
      const taskflowTab = resolveTaskflowTab()
      const tabMeta = taskflowTab?.meta && typeof taskflowTab.meta === 'object' ? taskflowTab.meta : null
      const shouldJumpToToday = tabMeta?.jumpToTodayOnFirstMount === true

      if (shouldJumpToToday) {
        const now = new Date()
        const nowStr = formatDate(now)
        state.today = nowStr
        state.selectedDate = nowStr
        calendarYear.value = now.getFullYear()
        calendarMonth.value = now.getMonth()
        persistCalendarUiStateToTabMeta()
        return
      }

      const selectedFromMeta = typeof tabMeta?.selectedDate === 'string' ? tabMeta.selectedDate : null
      const parsedSelectedFromMeta = parseDate(selectedFromMeta)

      if (parsedSelectedFromMeta) {
        state.selectedDate = selectedFromMeta

        const yearFromMeta = Number(tabMeta?.calendarYear)
        const monthFromMeta = Number(tabMeta?.calendarMonth)
        const hasValidYear = Number.isInteger(yearFromMeta) && yearFromMeta > 0
        const hasValidMonth = Number.isInteger(monthFromMeta) && monthFromMeta >= 0 && monthFromMeta <= 11

        calendarYear.value = hasValidYear ? yearFromMeta : parsedSelectedFromMeta.getFullYear()
        calendarMonth.value = hasValidMonth ? monthFromMeta : parsedSelectedFromMeta.getMonth()
        persistCalendarUiStateToTabMeta()
        return
      }

      const selected = parseDate(state.selectedDate) || new Date()
      calendarYear.value = selected.getFullYear()
      calendarMonth.value = selected.getMonth()
      persistCalendarUiStateToTabMeta()
    }

    const calendarTitle = computed(() => {
      return `${calendarYear.value}年${calendarMonth.value + 1}月`
    })

    const todayStr = computed(() => state.today)

    const selectedDateLabel = computed(() => {
      const d = state.selectedDate
      if (d === todayStr.value) return '今日任务'
      return state.selectedDate
    })

    const bgMode = computed(() => state.settings.bgMode || 1)

    const bgModeLabel = (mode) => {
      if (mode === 1) return '简洁'
      if (mode === 2) return '动态'
      return '纯色'
    }

    const setBgMode = (mode) => {
      if (mode < 1 || mode > 3) return
      state.settings.bgMode = mode
      scheduleSave()
    }

    const currentLevelIndex = computed(() => {
      const total = state.player.totalExp || 0
      let idx = 0
      for (let i = 0; i < LEVELS.length; i++) {
        if (total >= LEVELS[i].threshold) {
          idx = i
        } else {
          break
        }
      }
      return idx
    })

    const currentLevel = computed(() => LEVELS[currentLevelIndex.value] || LEVELS[0])

    const nextLevel = computed(() => LEVELS[currentLevelIndex.value + 1] || null)

    const levelProgressPercent = computed(() => {
      const total = state.player.totalExp || 0
      const cur = currentLevel.value
      const next = nextLevel.value
      if (!next) return 100
      const span = next.threshold - cur.threshold
      if (span <= 0) return 100
      const inside = Math.min(Math.max(total - cur.threshold, 0), span)
      return Math.round((inside / span) * 100)
    })

    const expToNextLevel = computed(() => {
      const next = nextLevel.value
      const total = state.player.totalExp || 0
      if (!next) return 0
      return Math.max(next.threshold - total, 0)
    })

    const tasksForSelectedDate = computed(() => {
      const dateStr = state.selectedDate
      return state.tasks[dateStr] || []
    })

    const todayTotalCount = computed(() => {
      const tasks = state.tasks[todayStr.value] || []
      return tasks.length
    })

    const todayCompletedCount = computed(() => {
      const tasks = state.tasks[todayStr.value] || []
      return tasks.filter((t) => t.completed).length
    })

    const hasCheckedInToday = computed(() => state.player.lastCheckinDate === todayStr.value)

    const calendarDays = computed(() => {
      const year = calendarYear.value
      const month = calendarMonth.value
      const first = new Date(year, month, 1)
      const firstWeekday = first.getDay()
      const daysInMonth = new Date(year, month + 1, 0).getDate()
      const prevMonthDays = new Date(year, month, 0).getDate()

      const cells = []
      // 上一个月的尾巴
      for (let i = firstWeekday - 1; i >= 0; i--) {
        const date = prevMonthDays - i
        const cellDate = new Date(year, month - 1, date)
        const dateStr = formatDate(cellDate)
        const tasks = state.tasks[dateStr] || []
        const completed = tasks.filter((t) => t.completed).length
        cells.push({
          key: `prev-${date}`,
          date,
          isOtherMonth: true,
          isToday: dateStr === todayStr.value,
          isSelected: dateStr === state.selectedDate,
          taskCount: tasks.length,
          completedCount: completed,
          dateStr
        })
      }

      // 本月
      for (let d = 1; d <= daysInMonth; d++) {
        const cellDate = new Date(year, month, d)
        const dateStr = formatDate(cellDate)
        const tasks = state.tasks[dateStr] || []
        const completed = tasks.filter((t) => t.completed).length
        cells.push({
          key: `cur-${d}`,
          date: d,
          isOtherMonth: false,
          isToday: dateStr === todayStr.value,
          isSelected: dateStr === state.selectedDate,
          taskCount: tasks.length,
          completedCount: completed,
          dateStr
        })
      }

      // 下个月填充到 6 行
      const totalCells = 42
      const remaining = totalCells - cells.length
      for (let d = 1; d <= remaining; d++) {
        const cellDate = new Date(year, month + 1, d)
        const dateStr = formatDate(cellDate)
        const tasks = state.tasks[dateStr] || []
        const completed = tasks.filter((t) => t.completed).length
        cells.push({
          key: `next-${d}`,
          date: d,
          isOtherMonth: true,
          isToday: dateStr === todayStr.value,
          isSelected: dateStr === state.selectedDate,
          taskCount: tasks.length,
          completedCount: completed,
          dateStr
        })
      }

      return cells
    })

    const worldRegions = computed(() => {
      const totalExp = state.player.totalExp || 0
      return REGION_NAMES.map((name, index) => {
        const range = REGION_EXP_THRESHOLDS[index]
        const min = range?.min ?? 0
        const max = range?.max ?? 0
        const unlocked = totalExp >= min
        const completed = totalExp >= max
        const span = Math.max(max - min, 1)
        const inside = Math.min(Math.max(totalExp - min, 0), span)
        const progress = span > 0 ? inside / span : 0

        return {
          name,
          unlocked,
          completed,
          progress,
          requiredExp: max
        }
      })
    })

    const historyGroups = computed(() => {
      const all = []
      Object.entries(state.tasks).forEach(([dateStr, list]) => {
        list.forEach((task) => {
          if (task.completed) {
            all.push({
              id: task.id,
              name: task.name,
              points: task.points,
              completedAt: task.completedAt || null,
              dateStr
            })
          }
        })
      })

      if (all.length === 0) return []

      all.sort((a, b) => {
        const da = a.completedAt ? new Date(a.completedAt).getTime() : new Date(a.dateStr).getTime()
        const db = b.completedAt ? new Date(b.completedAt).getTime() : new Date(b.dateStr).getTime()
        return db - da
      })

      const groupsMap = new Map()
      all.forEach((item) => {
        const key = item.dateStr
        if (!groupsMap.has(key)) groupsMap.set(key, [])
        groupsMap.get(key).push(item)
      })

      const result = []
      Array.from(groupsMap.entries())
        .sort((a, b) => (a[0] < b[0] ? 1 : -1))
        .forEach(([dateStr, items]) => {
          const d = parseDate(dateStr)
          const display = d
            ? `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
            : dateStr
          result.push({
            date: dateStr,
            dateDisplay: display,
            tasks: items
          })
        })

      return result.slice(0, 20) // 只显示最近 20 天
    })

    const activeChallenges = computed(() => {
      const today = todayStr.value
      const todayIds = ensureTodayChallenges()
      const claimedForToday = state.challenges?.claimedByDate?.[today] || {}
      const totalCompleted = getTotalCompletedTasks()

      const tasksToday = state.tasks[today] || []
      const completedToday = tasksToday.filter((t) => t.completed)
      const completedHighToday = completedToday.filter((t) => t.priority === 2)

      return todayIds.map((id) => {
        const def = CHALLENGE_POOL.find((c) => c.id === id)
        if (!def) return null

        let progress = 0

        switch (def.type) {
          case 'complete_tasks_today':
            progress = completedToday.length
            break
          case 'complete_high_priority_today':
            progress = completedHighToday.length
            break
          case 'checkin':
            progress = hasCheckedInToday.value ? 1 : 0
            break
          case 'streak_days':
            progress = state.player.consecutiveDays || 0
            break
          case 'total_completed':
            progress = totalCompleted
            break
          default:
            progress = 0
        }

        const completed = progress >= def.target
        const progressPercent = Math.min(100, Math.round((progress / def.target) * 100))
        const claimed = !!claimedForToday[id]

        return {
          ...def,
          progress,
          progressPercent,
          completed,
          claimed,
          progressText: `${Math.min(progress, def.target)} / ${def.target}`
        }
      }).filter(Boolean)
    })

    const unlockedAchievements = computed(() => {
      return LEVELS.slice(0, currentLevelIndex.value + 1).map((level) => ({
        icon: level.icon || '⭐',
        label: level.name
      }))
    })

    const lockedAchievements = computed(() => {
      return LEVELS.slice(currentLevelIndex.value + 1).map((level) => ({
        icon: '🔓',
        label: level.name,
        requirement: `需 ${level.threshold} xp`
      }))
    })

    const specialAchievements = computed(() => {
      const totalCompleted = getTotalCompletedTasks()
      const maxStreak = state.player.consecutiveDays || 0
      const totalExp = state.player.totalExp || 0

      const defs = [
        {
          id: 'streak_7',
          label: '七日不断修',
          description: '连续修炼达到 7 天',
          icon: '🔥',
          unlocked: maxStreak >= 7
        },
        {
          id: 'streak_30',
          label: '一月不歇',
          description: '连续修炼达到 30 天',
          icon: '💠',
          unlocked: maxStreak >= 30
        },
        {
          id: 'tasks_100',
          label: '百战成名',
          description: '累计完成 100 个任务',
          icon: '🏅',
          unlocked: totalCompleted >= 100
        },
        {
          id: 'exp_1000',
          label: '千锤百炼',
          description: '总修为达到 1000 xp',
          icon: '⚡',
          unlocked: totalExp >= 1000
        }
      ]

      return defs
    })

    const showTaskDetailDialog = ref(false)
    const detailTask = ref(null)
    const editingTask = ref(null)

    function openTaskDetail(task) {
      detailTask.value = { ...task }
      showTaskDetailDialog.value = true
    }

    function closeTaskDetailDialog() {
      showTaskDetailDialog.value = false
      detailTask.value = null
    }

    function beginEditTaskFromDetail() {
      if (!detailTask.value) return

      const dateStr = detailTask.value.date
      const list = state.tasks[dateStr] || []
      const target = list.find((t) => t.id === detailTask.value.id)
      if (!target) {
        notifyError('未找到要编辑的任务')
        return
      }

      editingTask.value = target
      taskForm.name = target.name
      taskForm.deadline = target.deadline || ''
      taskForm.remindEnabled = !!target.remindEnabled
      taskForm.remindTime = target.remindTime || ''
      taskForm.priority =
        typeof target.priority === 'number' ? target.priority : Number(target.priority) || 1
      taskForm.points = target.points || 1
      taskForm.description = target.description || ''

      showTaskDetailDialog.value = false
      showTaskDialog.value = true
    }

    function getTotalCompletedTasks() {
      let count = 0
      Object.values(state.tasks).forEach((list) => {
        list.forEach((t) => {
          if (t.completed) count++
        })
      })
      return count
    }

    function ensureTodayChallenges() {
      const today = todayStr.value
      if (!isPlainObject(state.challenges)) {
        state.challenges = { ...createDefaultState().challenges }
      }
      if (!Array.isArray(state.challenges.dailyIds)) {
        state.challenges.dailyIds = []
      }
      if (!isPlainObject(state.challenges.claimedByDate)) {
        state.challenges.claimedByDate = {}
      }

      if (state.challenges.todayDate === today && state.challenges.dailyIds.length === 3) {
        return state.challenges.dailyIds
      }

      const ids = CHALLENGE_POOL.map((c) => c.id)
      const picked = []
      const pool = [...ids]
      while (picked.length < 3 && pool.length > 0) {
        const idx = Math.floor(Math.random() * pool.length)
        picked.push(pool[idx])
        pool.splice(idx, 1)
      }

      state.challenges.todayDate = today
      state.challenges.dailyIds = picked
      if (!state.challenges.claimedByDate[today]) {
        state.challenges.claimedByDate[today] = {}
      }
      scheduleSave()
      return picked
    }

    function scheduleSave() {
      if (saveTimer) clearTimeout(saveTimer)
      saveTimer = setTimeout(() => {
        saveData()
      }, 400)
    }

    async function loadData() {
      try {
        isLoading.value = true
        const res = await fileAPI.readFile(DATA_FILE_PATH)
        const text = res.data?.content ?? res.content
        const parsed = JSON.parse(text)
        Object.assign(state, normalizeLoadedState(parsed))

        const selected = parseDate(state.selectedDate) || new Date()
        calendarYear.value = selected.getFullYear()
        calendarMonth.value = selected.getMonth()
        await ensureReminderStoreInitializedFromTasks(state.tasks)
      } catch (error) {
        console.warn('TaskFlow 数据文件不存在或读取失败，将使用默认数据。', error.message)
        const def = createDefaultState()
        Object.assign(state, def)
        calendarYear.value = new Date().getFullYear()
        calendarMonth.value = new Date().getMonth()
        await saveData()
        await ensureReminderStoreInitializedFromTasks(state.tasks)
      } finally {
        isLoading.value = false
      }
    }

    async function saveData() {
      try {
        isSaving.value = true
        saveError.value = null
        const content = JSON.stringify(state, null, 2)
        await fileAPI.writeFile(DATA_FILE_PATH, content)
      } catch (error) {
        console.error('保存 TaskFlow 数据失败:', error)
        saveError.value = error.message || '保存失败'
        notifyError('保存任务数据失败', saveError.value)
      } finally {
        isSaving.value = false
      }
    }

    function selectDate(dateStr) {
      state.selectedDate = dateStr
      persistCalendarUiStateToTabMeta()
    }

    function prevMonth() {
      if (calendarMonth.value === 0) {
        calendarMonth.value = 11
        calendarYear.value -= 1
      } else {
        calendarMonth.value -= 1
      }
      persistCalendarUiStateToTabMeta()
    }

    function nextMonth() {
      if (calendarMonth.value === 11) {
        calendarMonth.value = 0
        calendarYear.value += 1
      } else {
        calendarMonth.value += 1
      }
      persistCalendarUiStateToTabMeta()
    }

    function goToday() {
      const today = new Date()
      const todayStrVal = formatDate(today)
      state.today = todayStrVal
      state.selectedDate = todayStrVal
      calendarYear.value = today.getFullYear()
      calendarMonth.value = today.getMonth()
      persistCalendarUiStateToTabMeta()
    }

    function priorityLabel(p) {
      if (p === 2) return '高'
      if (p === 1) return '中'
      return '低'
    }

    function priorityClass(p) {
      if (p === 2) return 'priority-high'
      if (p === 1) return 'priority-medium'
      return 'priority-low'
    }

    function openTaskModal() {
      editingTask.value = null
      taskForm.name = ''
      taskForm.deadline = ''
      taskForm.remindEnabled = false
      taskForm.remindTime = ''
      taskForm.priority = 1
      taskForm.points = 1
      taskForm.description = ''
      showTaskDialog.value = true
    }

    function closeTaskModal() {
      showTaskDialog.value = false
    }

    function openTimePicker(kind) {
      const input = kind === 'remind' ? remindTimeInputRef.value : deadlineInputRef.value
      if (!input || input.disabled) return

      if (typeof input.showPicker === 'function') {
        try {
          input.showPicker()
          return
        } catch (error) {
          // Fallback to focus when showPicker is blocked.
        }
      }

      input.focus()
      input.click()
    }

    function isDateInPast(dateStr) {
      const today = new Date()
      const todayStrVal = formatDate(today)
      return dateStr < todayStrVal
    }

    function submitTask() {
      const isEditing = !!editingTask.value
      const dateStr =
        isEditing && editingTask.value?.date
          ? editingTask.value.date
          : state.selectedDate || todayStr.value

      if (!taskForm.name) {
        notifyInfo('请填写任务名称')
        return
      }

      if (!isEditing && isDateInPast(dateStr)) {
        if (!confirm('该日期已在今天之前，确认仍然添加任务吗？')) {
          return
        }
      }
      if (!state.tasks[dateStr]) state.tasks[dateStr] = []
      if (isEditing) {
        const list = state.tasks[dateStr] || []
        const target = list.find((t) => t.id === editingTask.value.id)
        if (!target) {
          notifyError('未找到要编辑的任务')
          return
        }

        target.name = taskForm.name
        target.description = taskForm.description || ''
        target.deadline = taskForm.deadline || ''
        target.remindEnabled = !!taskForm.remindEnabled
        target.remindTime = taskForm.remindEnabled
          ? taskForm.remindTime || taskForm.deadline || ''
          : ''
        target.priority =
          typeof taskForm.priority === 'number' ? taskForm.priority : Number(taskForm.priority) || 0
        target.points = taskForm.points > 0 ? taskForm.points : 1

        updateReminderStoreForTask(target).catch(() => {})
        scheduleSave()
        showTaskDialog.value = false
        editingTask.value = null
        notifySuccess('任务已更新', '修改已保存')
      } else {
        const task = {
          id: `task-${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 6)}`,
          name: taskForm.name,
          description: taskForm.description || '',
          date: dateStr,
          deadline: taskForm.deadline || '',
          remindEnabled: !!taskForm.remindEnabled,
          remindTime: taskForm.remindEnabled ? taskForm.remindTime || taskForm.deadline || '' : '',
          reminded: false,
          priority:
            typeof taskForm.priority === 'number' ? taskForm.priority : Number(taskForm.priority) || 0,
          points: taskForm.points > 0 ? taskForm.points : 1,
          completed: false,
          createdAt: new Date().toISOString(),
          completedAt: null
        }

        state.tasks[dateStr].push(task)
        state.selectedDate = dateStr
        updateReminderStoreForTask(task).catch(() => {})
        scheduleSave()
        showTaskDialog.value = false
        notifySuccess('任务已创建', '记得按时完成哦～')
      }
    }

    function adjustStreakForDate(dateStr) {
      const last = state.player.lastCompletedDate
      if (!last) {
        state.player.consecutiveDays = 1
        state.player.lastCompletedDate = dateStr
        return
      }

      if (dateStr === last) {
        // 同一天不改变连续天数
        return
      }

      const diff = daysBetween(last, dateStr)
      if (diff === 1) {
        state.player.consecutiveDays = (state.player.consecutiveDays || 0) + 1
      } else if (diff > 1) {
        state.player.consecutiveDays = 1
      }
      state.player.lastCompletedDate = dateStr
    }

    function toggleTaskComplete(task) {
      const dateStr = task.date
      const list = state.tasks[dateStr] || []
      const target = list.find((t) => t.id === task.id)
      if (!target) return

      if (!target.completed) {
        target.completed = true
        target.completedAt = new Date().toISOString()
        state.player.totalExp += target.points || 1
        state.player.totalCompletedTasks = (state.player.totalCompletedTasks || 0) + 1
        // 连续修炼基于实际完成日期而不是任务所属日期
        const today = formatDate(new Date())
        adjustStreakForDate(today)
        notifySuccess('任务完成', `获得 ${target.points} xp`)
      } else {
        // 撤销完成
        target.completed = false
        target.completedAt = null
        state.player.totalExp = Math.max(0, (state.player.totalExp || 0) - (target.points || 1))
        state.player.totalCompletedTasks = Math.max(0, (state.player.totalCompletedTasks || 0) - 1)
        notifyInfo('已恢复为未完成状态')
      }

      scheduleSave()
      updateReminderStoreForTask(target).catch(() => {})
    }

    function deleteTask(task) {
      const dateStr = task.date
      const list = state.tasks[dateStr] || []
      const index = list.findIndex((t) => t.id === task.id)
      if (index === -1) return

      if (!confirm('确定要删除这个任务吗？未完成的任务将不再计入统计。')) return

      const [removed] = list.splice(index, 1)
      if (removed.completed) {
        state.player.totalCompletedTasks = Math.max(0, (state.player.totalCompletedTasks || 0) - 1)
        state.player.totalExp = Math.max(0, (state.player.totalExp || 0) - (removed.points || 1))
      }

      if (list.length === 0) {
        delete state.tasks[dateStr]
      }

      scheduleSave()
      notifyInfo('任务已删除')
      removeReminderForTaskId(task.id).catch(() => {})
    }

    function handleDailyCheckin() {
      const today = formatDate(new Date())
      if (state.player.lastCheckinDate === today) {
        notifyInfo('今天已经签到过了')
        return
      }

      state.player.lastCheckinDate = today
      state.player.totalExp += 1
      adjustStreakForDate(today)
      notifySuccess('签到成功', '获得 1 xp')
      scheduleSave()
    }

    function claimChallenge(ch) {
      const today = todayStr.value
      if (!ch.completed || ch.claimed) return
      if (!state.challenges.claimedByDate[today]) {
        state.challenges.claimedByDate[today] = {}
      }
      state.challenges.claimedByDate[today][ch.id] = true
      state.player.totalExp += ch.reward || 0
      notifySuccess('挑战完成', `获得 ${ch.reward} xp`) 
      scheduleSave()
    }

    function formatDateTime(value) {
      if (!value) return '-'
      const d = typeof value === 'string' ? new Date(value) : value
      if (Number.isNaN(d.getTime())) return '-'
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
      ).padStart(2, '0')}`
    }

    onMounted(async () => {
      await loadData()
      restoreCalendarUiStateFromTabMeta()

      // 初始时确保今日挑战已生成
      ensureTodayChallenges()

      // 轻微滚动到当前解锁区域附近
      setTimeout(() => {
        const strip = worldStripRef.value
        if (!strip) return
        const unlockedIndex = worldRegions.value.findIndex((r) => r.unlocked)
        const idx = unlockedIndex >= 0 ? unlockedIndex : 0
        const child = strip.children[idx]
        if (child && child.offsetLeft !== undefined) {
          strip.scrollLeft = Math.max(child.offsetLeft - 40, 0)
        }
      }, 300)
    })

    function autoResizeTextarea(event) {
      const el = event?.target
      if (!el) return
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }

    onBeforeUnmount(() => {
      if (saveTimer) clearTimeout(saveTimer)
      persistCalendarUiStateToTabMeta()
    })

    return {
      theme,
      state,
      isLoading,
      isSaving,
      saveError,
      weekdays,
      calendarTitle,
      calendarDays,
      calendarYear,
      calendarMonth,
      todayStr,
      selectedDateLabel,
      bgMode,
      bgModeLabel,
      setBgMode,
      currentLevel,
      nextLevel,
      levelProgressPercent,
      expToNextLevel,
      tasksForSelectedDate,
      todayTotalCount,
      todayCompletedCount,
      hasCheckedInToday,
      worldRegions,
      historyGroups,
      activeChallenges,
      specialAchievements,
      unlockedAchievements,
      lockedAchievements,
      worldStripRef,
      showTaskDialog,
      taskForm,
      deadlineInputRef,
      remindTimeInputRef,
      showTaskDetailDialog,
      detailTask,
      editingTask,
      selectDate,
      prevMonth,
      nextMonth,
      goToday,
      priorityLabel,
      priorityClass,
      openTaskModal,
      closeTaskModal,
      openTimePicker,
      submitTask,
      openTaskDetail,
      closeTaskDetailDialog,
      beginEditTaskFromDetail,
      toggleTaskComplete,
      deleteTask,
      handleDailyCheckin,
      claimChallenge,
      formatDateTime,
      autoResizeTextarea
    }
  }
}
</script>

<style scoped>
.tf-root {
  --background: #14233e;
  --text-color: #eef4ff;
  --text-secondary: #d8e2f2;
  --text-muted: #9fb0c8;
  --accent-color: #5ea2ff;
  --accent-dark: #3e7bdb;
  --tile-background: rgba(14, 27, 48, 0.78);
  --border-color: rgba(198, 216, 245, 0.2);
  --input-background: rgba(13, 25, 45, 0.86);
  --modal-overlay: rgba(0, 0, 0, 0.7);
  --success-color: #22c55e;
  --error-color: #ef4444;
  --bg-highlight-blue: rgba(37, 99, 235, 0.28);
  --bg-highlight-light: rgba(18, 32, 57, 0.7);
  --bg-highlight-very-light: rgba(15, 27, 49, 0.6);

  position: relative;
  height: 100%;
  width: 100%;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  color: var(--text-color);
  /* 在 pane 内作为滚动容器，允许垂直滚动 */
  overflow-y: auto;
  overflow-x: hidden;
}

.tf-root.theme-light {
  --background: #f8fbff;
  --text-color: #1f2937;
  --text-secondary: #334155;
  --text-muted: #64748b;
  --accent-color: #2563eb;
  --accent-dark: #1d4ed8;
  --tile-background: #ffffff;
  --border-color: #d8e2f0;
  --input-background: #ffffff;
  --modal-overlay: rgba(15, 23, 42, 0.42);
  --success-color: #16a34a;
  --error-color: #dc2626;
  --bg-highlight-blue: #e8f1ff;
  --bg-highlight-light: #f6f9ff;
  --bg-highlight-very-light: #f8fafc;
}

.tf-background {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}

.bg-layer {
  position: absolute;
  inset: 0;
  opacity: 0.7;
  transition: opacity 0.4s ease;
}

.bg-soft-gradient {
  background: radial-gradient(circle at 0% 0%, rgba(59, 130, 246, 0.18), transparent 55%),
    radial-gradient(circle at 100% 100%, rgba(16, 185, 129, 0.18), transparent 55%);
}

.bg-grid-pulse {
  background-image: linear-gradient(
      rgba(148, 163, 184, 0.15) 1px,
      transparent 1px
    ),
    linear-gradient(90deg, rgba(148, 163, 184, 0.12) 1px, transparent 1px);
  background-size: 40px 40px;
  animation: gridPulse 12s linear infinite;
}

.bg-plain {
  background: var(--background);
  opacity: 0.9;
}

@keyframes gridPulse {
  0% {
    background-position: 0 0, 0 0;
  }
  100% {
    background-position: 40px 40px, 40px 40px;
  }
}

.tf-content {
  position: relative;
  z-index: 1;
  height: 100%;
  width: 100%;
  max-width: 1280px;
  min-width: 0;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  padding: 12px;
}

.tf-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: stretch;
  gap: 16px;
  margin-bottom: 12px;
}

.tf-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.tf-app-badge {
  width: 40px;
  height: 40px;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--accent-color), var(--accent-dark));
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 18px;
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.25);
}

.tf-eyebrow {
  font-size: 12px;
  color: var(--text-muted);
}

.tf-title {
  font-size: 22px;
  font-weight: 700;
}

.tf-subtitle {
  font-size: 13px;
  color: var(--text-secondary);
}

.tf-header-right {
  flex: 1;
  min-width: 0;
  display: flex;
  justify-content: flex-end;
  align-items: stretch;
  flex-wrap: wrap;
  gap: 12px;
}

.tf-level-card {
  min-width: 220px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--tile-background);
  border: 1px solid var(--border-color);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.14);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tf-level-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tf-level-label {
  font-size: 12px;
  color: var(--text-muted);
}

.tf-level-name {
  font-size: 16px;
  font-weight: 700;
}

.tf-level-progress-bar {
  position: relative;
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.25);
  overflow: hidden;
}

.tf-level-progress-fill {
  width: 100%;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--accent-color), var(--success-color));
  transform-origin: left center;
  transform: scaleX(var(--progress, 0));
  transition: transform 0.3s ease;
  will-change: transform;
}

.tf-level-progress-text {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 4px;
}

.tf-header-side {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 6px;
}

.tf-header-stat .label {
  font-size: 11px;
  color: var(--text-muted);
}

.tf-header-stat .value {
  font-size: 14px;
  font-weight: 600;
}

.btn-checkin {
  padding: 6px 10px;
  border-radius: 999px;
  border: none;
  background: var(--bg-highlight-blue);
  color: var(--text-color);
  font-size: 12px;
  cursor: pointer;
}

.btn-checkin:disabled {
  opacity: 0.6;
  cursor: default;
}

.tf-header-settings {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.tf-bg-toggle-label {
  font-size: 11px;
  color: var(--text-muted);
}

.tf-bg-toggle {
  display: flex;
  gap: 4px;
}

.bg-toggle-btn {
  border-radius: 999px;
  border: 1px solid var(--border-color);
  background: var(--tile-background);
  font-size: 11px;
  padding: 4px 8px;
  cursor: pointer;
}

.bg-toggle-btn.active {
  background: var(--accent-color);
  color: #fff;
  border-color: var(--accent-dark);
}

.tf-main-layout {
  flex: 1;
  min-height: 0;
  min-width: 0;
  width: 100%;
  max-width: 100%;
}

.tf-flow {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
  min-width: 0;
  width: 100%;
  max-width: 100%;
}

.tf-panel {
  background: var(--tile-background);
  border-radius: 12px;
  border: 1.5px solid var(--border-color);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}

.tf-calendar-panel {
  width: 100%;
  max-width: 620px;
  margin: 0 auto;
}

.tf-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.tf-panel-header.small {
  margin-bottom: 4px;
}

.panel-title {
  font-size: 14px;
  font-weight: 600;
}

.panel-subtitle {
  font-size: 11px;
  color: var(--text-muted);
}

.calendar-nav {
  display: flex;
  gap: 4px;
}

.icon-btn {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background: var(--input-background);
  cursor: pointer;
  font-size: 12px;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
  margin-top: 4px;
  width: 100%;
  min-width: 0;
}

.calendar-weekday {
  text-align: center;
  font-size: 11px;
  color: var(--text-muted);
}

.calendar-day {
  position: relative;
  min-height: 46px;
  min-width: 0;
  padding: 4px;
  border-radius: 8px;
  cursor: pointer;
  border: 1.5px solid rgba(255, 255, 255, 0.42);
  background: rgba(255, 255, 255, 0.04);
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.calendar-day.other-month {
  opacity: 0.5;
}

.calendar-day.today {
  border-color: rgba(255, 255, 255, 0.86);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.24);
}

.calendar-day.selected {
  border-color: rgba(255, 255, 255, 0.98);
  background: rgba(255, 255, 255, 0.12);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.45), 0 8px 16px rgba(4, 8, 16, 0.28);
}

.calendar-day.has-tasks .day-number {
  font-weight: 600;
}

.calendar-day.all-completed {
  box-shadow: none;
}

.calendar-day.has-tasks:not(.all-completed) {
  background: linear-gradient(
    135deg,
    rgba(248, 113, 113, 0.22),
    rgba(248, 113, 113, 0.05)
  );
}

.calendar-day.all-completed {
  background: linear-gradient(
    135deg,
    rgba(34, 197, 94, 0.24),
    rgba(34, 197, 94, 0.06)
  );
}

.calendar-day.today.selected {
  border-color: #ffffff;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.62), 0 0 0 3px rgba(255, 255, 255, 0.18);
}

.tf-root.theme-light .calendar-day {
  border-color: rgba(148, 163, 184, 0.45);
  background: rgba(15, 23, 42, 0.02);
}

.tf-root.theme-light .calendar-day.today {
  border-color: rgba(15, 23, 42, 0.72);
  box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.12);
}

.tf-root.theme-light .calendar-day.selected {
  border-color: rgba(59, 130, 246, 0.76);
  background: rgba(59, 130, 246, 0.12);
  box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.35);
}

.tf-root.theme-light .calendar-day.today.selected {
  border-color: rgba(29, 78, 216, 0.86);
  box-shadow: 0 0 0 1px rgba(29, 78, 216, 0.45);
}

.day-number {
  font-size: 13px;
  line-height: 26px;
  width: 26px;
  height: 26px;
  text-align: center;
  border-radius: 999px;
}

.day-indicator {
  position: absolute;
  bottom: 4px;
  right: 4px;
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 999px;
  background: rgba(15, 118, 110, 0.15);
}

.task-count {
  color: var(--success-color);
}

.world-strip {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: 4px;
  margin-top: 4px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.region-card {
  flex: 0 0 140px;
  min-width: 140px;
  max-width: 160px;
  padding: 6px 8px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: rgba(255, 255, 255, 0.02);
  font-size: 11px;
}

.region-card.unlocked {
  border-color: var(--accent-color);
}

.region-card.completed {
  border-color: var(--success-color);
  background: rgba(16, 185, 129, 0.12);
}

.region-name {
  font-weight: 600;
  margin-bottom: 4px;
}

.region-progress-bar {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.25);
  overflow: hidden;
  margin-bottom: 4px;
}

.region-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--accent-color), var(--success-color));
}

.region-meta {
  display: flex;
  justify-content: space-between;
}

.tf-tasks-panel {
  flex: 1;
}

.tasks-section {
  flex: 1;
  overflow: auto;
  min-width: 0;
}

.task-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.task-item {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--bg-highlight-light);
  min-width: 0;
}

.task-item.completed {
  opacity: 0.7;
  text-decoration: line-through;
}

.task-main {
  flex: 1;
  min-width: 0;
}

.task-title-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.task-title {
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.task-points {
  font-size: 11px;
  color: var(--success-color);
}

.task-meta-line {
  display: flex;
  gap: 8px;
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 2px;
}

.task-desc {
  margin-top: 2px;
  font-size: 11px;
  overflow-wrap: anywhere;
}

.task-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.btn-action {
  padding: 3px 6px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background: var(--input-background);
  font-size: 11px;
  cursor: pointer;
}

.btn-action.complete {
  border-color: var(--success-color);
}

.btn-action.delete {
  border-color: var(--error-color);
}

.btn-primary {
  padding: 5px 10px;
  border-radius: 8px;
  border: none;
  background: var(--accent-color);
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}

/* 让“添加任务”按钮在白色/浅色背景下也非常显眼 */
.tf-tasks-panel .btn-primary,
.empty-add-btn {
  background: #2563eb; /* 明亮蓝色 */
  color: #ffffff;
  border: none;
  box-shadow: 0 4px 10px rgba(37, 99, 235, 0.45);
}

/* 弹窗底部“保存”按钮也使用同样的亮蓝色样式 */
.tf-modal-footer .btn-primary {
  background: #2563eb;
  color: #ffffff;
  border: none;
  box-shadow: 0 4px 10px rgba(37, 99, 235, 0.45);
}

.empty-add-btn {
  margin-top: 10px;
  padding: 7px 14px;
}

.btn-secondary {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--input-background);
  font-size: 12px;
  cursor: pointer;
}

.empty-state {
  padding: 12px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}

.empty-state.small {
  padding: 8px;
}

.tf-secondary-panel {
  flex-shrink: 0;
}

.tf-secondary-columns {
  display: flex;
  gap: 10px;
}

.tf-secondary-col {
  flex: 1;
  min-width: 0;
}

.challenge-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.challenge-item {
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--bg-highlight-very-light);
  border: 1px solid var(--border-color);
  display: flex;
  gap: 8px;
  min-width: 0;
}

.challenge-item.completed {
  border-color: var(--success-color);
}

.challenge-item.claimed {
  background: rgba(16, 185, 129, 0.12);
}

.challenge-main {
  flex: 1;
  min-width: 0;
}

.challenge-title {
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.challenge-desc {
  font-size: 11px;
  color: var(--text-muted);
  overflow-wrap: anywhere;
}

.challenge-progress-bar {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.25);
  overflow: hidden;
  margin-top: 4px;
}

.challenge-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--accent-color), var(--success-color));
}

.challenge-meta {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  margin-top: 2px;
}

.challenge-meta .reward {
  color: var(--success-color);
}

.challenge-actions {
  display: flex;
  align-items: center;
}

.challenge-actions .btn-action.primary {
  border-color: var(--accent-color);
}

.history-list {
  max-height: 220px;
  overflow: auto;
  min-width: 0;
}

.history-group {
  margin-bottom: 8px;
}

.history-date {
  font-size: 11px;
  color: var(--text-muted);
  margin-bottom: 2px;
}

.history-item {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  min-width: 0;
}

.history-name {
  font-weight: 500;
  min-width: 0;
  overflow-wrap: anywhere;
}

.history-meta {
  color: var(--text-muted);
  margin-left: 8px;
  min-width: 0;
  overflow-wrap: anywhere;
}

/* 成就系统 */
.achievements-grid {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  padding-bottom: 4px;
  overflow-x: auto;
  overflow-y: hidden;
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.achievement-badge {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px;
  border-radius: 6px;
  border: 1px solid rgba(0, 255, 170, 0.3);
  background: rgba(0, 255, 170, 0.05);
  transition: all 0.3s ease;
  cursor: pointer;
  min-width: 80px;
}

.achievement-badge.unlocked {
  border-color: rgba(0, 255, 170, 0.5);
  background: rgba(0, 255, 170, 0.15);
  box-shadow: 0 0 8px rgba(0, 255, 170, 0.2);
}

.achievement-badge.unlocked:hover {
  transform: scale(1.05);
  box-shadow: 0 0 12px rgba(0, 255, 170, 0.4);
}

.achievement-badge.locked {
  opacity: 0.5;
  border-color: rgba(100, 100, 100, 0.2);
  background: rgba(100, 100, 100, 0.05);
}

.badge-icon {
  font-size: 24px;
}

.badge-label {
  font-size: 10px;
  font-weight: 600;
  color: #00ffaa;
  text-align: center;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.achievement-badge.locked .badge-label {
  color: rgba(100, 100, 100, 0.7);
}

.badge-requirement {
  font-size: 9px;
  color: rgba(100, 100, 100, 0.6);
  text-align: center;
}

.special-achievements {
  margin-top: 10px;
}

.special-title {
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.special-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.special-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px dashed rgba(148, 163, 184, 0.6);
  background: rgba(15, 23, 42, 0.45);
  font-size: 11px;
  min-width: 0;
}

.tf-root.theme-light .special-item {
  background: rgba(37, 99, 235, 0.06);
  border-color: rgba(59, 130, 246, 0.3);
}

.special-item.unlocked {
  border-style: solid;
  border-color: var(--accent-color);
  background: rgba(56, 189, 248, 0.14);
}

.special-icon {
  font-size: 16px;
}

.special-main {
  flex: 1;
  min-width: 0;
}

.special-label {
  font-weight: 600;
}

.special-desc {
  color: var(--text-muted);
  overflow-wrap: anywhere;
}

/* 任务弹窗 */
.tf-modal-overlay {
  position: fixed;
  inset: 0;
  /* 跟随全局主题的模态遮罩透明度（浅色略浅，深色更深） */
  background: var(--modal-overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
}

.tf-modal {
  width: 420px;
  max-width: calc(100% - 40px);
  border-radius: 12px;
  background: var(--modal-background);
  color: var(--text-color);
  border: 1px solid var(--border-color);
  box-shadow: 0 18px 45px rgba(0, 0, 0, 0.4);
  padding: 14px 16px;
}

.tf-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.tf-modal-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 10px;
}

.tf-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.form-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-row-inline {
  align-items: flex-start;
}

.form-label {
  font-size: 12px;
  color: var(--text-muted);
}

.form-input {
  border-radius: 8px;
  border: 1px solid var(--input-border);
  background: var(--input-background);
  padding: 5px 8px;
  font-size: 13px;
}

.form-input[type='time'] {
  color: var(--text-color);
  color-scheme: dark;
  padding-right: 34px;
}

.form-input[type='time']::-webkit-calendar-picker-indicator {
  opacity: 0;
  cursor: pointer;
}

.tf-root.theme-light .form-input[type='time'] {
  color-scheme: light;
}

.time-input-wrap {
  position: relative;
  width: 100%;
}

.time-input-wrap.small {
  width: auto;
}

.time-picker-btn {
  position: absolute;
  top: 50%;
  right: 6px;
  transform: translateY(-50%);
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: 1px solid rgba(214, 225, 241, 0.45);
  background: rgba(215, 226, 244, 0.16);
  color: #f4f8ff;
  font-size: 12px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.time-picker-btn:hover {
  filter: brightness(1.12);
}

.time-picker-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.tf-root.theme-light .time-picker-btn {
  border-color: rgba(71, 85, 105, 0.36);
  background: rgba(71, 85, 105, 0.08);
  color: #1e293b;
}

.form-input.small {
  max-width: 120px;
}

.form-inline-fields {
  display: flex;
  align-items: center;
  gap: 8px;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}

.autosize-textarea {
  resize: none;
  overflow: hidden;
}

.btn-close {
  border: none;
  background: transparent;
  cursor: pointer;
}

.priority-low {
  color: var(--text-muted);
}

.priority-medium {
  color: var(--warning-color);
}

.priority-high {
  color: var(--error-color);
}

@media (max-width: 900px) {
  .tf-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .tf-header-right {
    width: 100%;
    flex-wrap: wrap;
  }

  .tf-flow {
    grid-template-columns: 1fr;
  }
}

/* 任务日历在所有窗口宽度下保持单列布局，
   避免出现“全屏时反而更窄”的视觉差异。 */
</style>
