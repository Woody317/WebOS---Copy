<template>
  <div class="task-calendar-container">
    <!-- 日历头部 -->
    <div class="calendar-header">
      <button class="nav-btn" @click="prevMonth">
        <i class="fas fa-chevron-left"></i>
      </button>
      <h2 class="calendar-title">{{ monthYearStr }}</h2>
      <button class="nav-btn" @click="nextMonth">
        <i class="fas fa-chevron-right"></i>
      </button>
      <button class="today-btn" @click="goToday">
        <i class="fas fa-calendar-check"></i> 今天
      </button>
    </div>

    <!-- 日历网格 -->
    <div class="calendar-grid">
      <!-- 周天表头 -->
      <div class="calendar-weekheader">
        <div class="weekday" v-for="day in ['日', '一', '二', '三', '四', '五', '六']">{{ day }}</div>
      </div>

      <!-- 日期网格 -->
      <div class="calendar-days">
        <div
          v-for="(day, idx) in calendarDays"
          :key="idx"
          :class="[
            'calendar-day',
            {
              'is-today': day.isToday,
              'is-selected': day.isSelected,
              'is-other-month': day.isOtherMonth,
              'has-tasks': day.taskCount > 0,
              'all-completed': day.allCompleted
            }
          ]"
          @click="selectDate(day.date)"
        >
          <div class="day-number">{{ day.dayOfMonth }}</div>
          <div v-if="day.taskCount > 0" class="task-indicator">
            <span class="task-count">{{ day.taskCount }}</span>
            <div v-if="day.completedCount > 0" class="completion-bar">
              <div class="filled" :style="{ '--fill-scale': ((day.completedCount / day.taskCount) || 0).toFixed(4) }"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 选中日期的任务列表 -->
    <div class="tasks-view">
      <div class="tasks-header">
        <h3>{{ selectedDateStr }}</h3>
        <button class="add-task-btn" @click="openAddTaskModal">
          <i class="fas fa-plus"></i> 添加任务
        </button>
      </div>

      <!-- 任务列表 -->
      <div class="tasks-list">
        <div v-if="selectedDateTasks.length === 0" class="empty-state">
          <i class="fas fa-inbox"></i>
          <p>暂无任务</p>
        </div>

        <div
          v-for="(task, idx) in selectedDateTasks"
          :key="idx"
          :class="['task-item', { 'is-completed': task.completed }]"
        >
          <input
            type="checkbox"
            :checked="task.completed"
            @change="completeTask(selectedDate, idx)"
            class="task-checkbox"
          />
          <div class="task-content">
            <div class="task-title">{{ task.name }}</div>
            <div class="task-meta">
              <span :class="['priority', `priority-${priority[task.priority]}`]">
                {{ priorityName[task.priority] }}
              </span>
              <span v-if="task.deadline" class="deadline">
                <i class="fas fa-clock"></i> {{ task.deadline }}
              </span>
              <span class="points">
                <i class="fas fa-star"></i> {{ task.points }} xp
              </span>
            </div>
          </div>
          <button class="task-delete-btn" @click="deleteTask(selectedDate, idx)">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </div>
    </div>

    <!-- 添加任务模态框 -->
    <div v-if="showAddModal" class="modal-overlay" @click.self="closeAddTaskModal">
      <div class="modal">
        <div class="modal-header">
          <h3>添加任务</h3>
          <button class="close-btn" @click="closeAddTaskModal">×</button>
        </div>
        <form @submit.prevent="saveTask" class="modal-body">
          <div class="form-group">
            <label>任务名称</label>
            <input v-model="newTask.name" type="text" placeholder="输入任务名称" required />
          </div>
          <div class="form-group">
            <label>优先级</label>
            <select v-model.number="newTask.priority">
              <option value="0">低</option>
              <option value="1">中</option>
              <option value="2">高</option>
            </select>
          </div>
          <div class="form-group">
            <label>截止时间</label>
            <input v-model="newTask.deadline" type="time" />
          </div>
          <div class="form-group">
            <label>经验值</label>
            <input v-model.number="newTask.points" type="number" min="1" max="1000" />
          </div>
          <div class="form-actions">
            <button type="button" class="btn-secondary" @click="closeAddTaskModal">取消</button>
            <button type="submit" class="btn-primary">保存</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import { tasksAPI } from '../api/tasksAPI'
import { notificationController } from '../api/notificationController'

export default {
  name: 'TaskCalendar',
  setup() {
    const currentDate = ref(new Date())
    const selectedDate = ref(new Date())
    const tasks = ref({})
    const showAddModal = ref(false)
    const newTask = ref({
      name: '',
      priority: 1,
      deadline: '',
      points: 10,
      completed: false
    })

    const priorityName = ['低', '中', '高']
    const priority = ['low', 'medium', 'high']

    // 格式化日期为 YYYY-MM-DD
    const formatDate = (date) => {
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      return `${year}-${month}-${day}`
    }

    // 月年字符串
    const monthYearStr = computed(() => {
      return currentDate.value.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'long'
      })
    })

    // 选中日期字符串
    const selectedDateStr = computed(() => {
      return selectedDate.value.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long'
      })
    })

    // 生成日历日期
    const calendarDays = computed(() => {
      const year = currentDate.value.getFullYear()
      const month = currentDate.value.getMonth()
      const firstDay = new Date(year, month, 1)
      const lastDay = new Date(year, month + 1, 0)
      const firstDayOfWeek = firstDay.getDay()
      const daysInMonth = lastDay.getDate()

      const days = []

      // 上月的日期
      const prevMonthLastDay = new Date(year, month, 0).getDate()
      for (let i = firstDayOfWeek - 1; i >= 0; i--) {
        const date = new Date(year, month - 1, prevMonthLastDay - i)
        days.push({
          date: new Date(date),
          dayOfMonth: prevMonthLastDay - i,
          isOtherMonth: true,
          isToday: false,
          isSelected: false,
          taskCount: 0,
          completedCount: 0,
          allCompleted: false
        })
      }

      // 当月的日期
      const today = new Date()
      for (let i = 1; i <= daysInMonth; i++) {
        const date = new Date(year, month, i)
        const dateStr = formatDate(date)
        const dayTasks = tasks.value[dateStr] || []
        const completedCount = dayTasks.filter(t => t.completed).length

        days.push({
          date: new Date(date),
          dayOfMonth: i,
          isOtherMonth: false,
          isToday: formatDate(date) === formatDate(today),
          isSelected: formatDate(date) === formatDate(selectedDate.value),
          taskCount: dayTasks.length,
          completedCount: completedCount,
          allCompleted: dayTasks.length > 0 && completedCount === dayTasks.length
        })
      }

      // 下月的日期
      const nextMonthDays = 42 - days.length
      for (let i = 1; i <= nextMonthDays; i++) {
        const date = new Date(year, month + 1, i)
        days.push({
          date: new Date(date),
          dayOfMonth: i,
          isOtherMonth: true,
          isToday: false,
          isSelected: false,
          taskCount: 0,
          completedCount: 0,
          allCompleted: false
        })
      }

      return days
    })

    // 选中日期的任务
    const selectedDateTasks = computed(() => {
      const dateStr = formatDate(selectedDate.value)
      return tasks.value[dateStr] || []
    })

    // 加载任务数据
    const loadTasks = async () => {
      try {
        const response = await tasksAPI.getAllTasks()
        if (response.success) {
          tasks.value = response.data || {}
        }
      } catch (error) {
        notificationController.error('加载任务失败')
      }
    }

    // 上月
    const prevMonth = () => {
      currentDate.value = new Date(currentDate.value.getFullYear(), currentDate.value.getMonth() - 1)
    }

    // 下月
    const nextMonth = () => {
      currentDate.value = new Date(currentDate.value.getFullYear(), currentDate.value.getMonth() + 1)
    }

    // 今天
    const goToday = () => {
      const today = new Date()
      currentDate.value = new Date(today)
      selectedDate.value = new Date(today)
    }

    // 选择日期
    const selectDate = (date) => {
      selectedDate.value = new Date(date)
    }

    // 打开添加任务模态框
    const openAddTaskModal = () => {
      newTask.value = {
        name: '',
        priority: 1,
        deadline: '',
        points: 10,
        completed: false
      }
      showAddModal.value = true
    }

    // 关闭添加任务模态框
    const closeAddTaskModal = () => {
      showAddModal.value = false
    }

    // 保存任务
    const saveTask = async () => {
      if (!newTask.value.name.trim()) {
        notificationController.warning('请输入任务名称')
        return
      }

      try {
        const dateStr = formatDate(selectedDate.value)
        await tasksAPI.createTask(dateStr, {
          name: newTask.value.name,
          priority: newTask.value.priority,
          deadline: newTask.value.deadline,
          points: newTask.value.points,
          completed: false
        })

        notificationController.success('任务已添加')
        closeAddTaskModal()
        await loadTasks()
      } catch (error) {
        notificationController.error('添加任务失败')
      }
    }

    // 完成任务
    const completeTask = async (date, index) => {
      try {
        const dateStr = formatDate(date)
        await tasksAPI.completeTask(dateStr, index)
        notificationController.success('任务已完成！')
        await loadTasks()
      } catch (error) {
        notificationController.error('完成任务失败')
      }
    }

    // 删除任务
    const deleteTask = async (date, index) => {
      if (!confirm('确定要删除这个任务吗？')) return

      try {
        const dateStr = formatDate(date)
        await tasksAPI.deleteTask(dateStr, index)
        notificationController.success('任务已删除')
        await loadTasks()
      } catch (error) {
        notificationController.error('删除任务失败')
      }
    }

    onMounted(() => {
      loadTasks()
    })

    return {
      currentDate,
      selectedDate,
      tasks,
      showAddModal,
      newTask,
      monthYearStr,
      selectedDateStr,
      calendarDays,
      selectedDateTasks,
      priorityName,
      priority,
      prevMonth,
      nextMonth,
      goToday,
      selectDate,
      openAddTaskModal,
      closeAddTaskModal,
      saveTask,
      completeTask,
      deleteTask
    }
  }
}
</script>

<style scoped>
.task-calendar-container {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 20px;
  background: linear-gradient(135deg, rgba(15, 15, 35, 0.8), rgba(20, 20, 40, 0.8));
  border-radius: 12px;
  border: 1px solid rgba(0, 255, 170, 0.1);
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px;
  background: rgba(0, 255, 170, 0.05);
  border-radius: 8px;
  border: 1px solid rgba(0, 255, 170, 0.2);
}

.calendar-title {
  font-size: 18px;
  font-weight: 600;
  color: #00ffaa;
  flex: 1;
  text-align: center;
}

.nav-btn,
.today-btn {
  padding: 8px 12px;
  background: rgba(0, 255, 170, 0.1);
  border: 1px solid rgba(0, 255, 170, 0.3);
  border-radius: 6px;
  color: #00ffaa;
  cursor: pointer;
  transition: all 0.3s ease;
  font-size: 14px;
}

.nav-btn:hover,
.today-btn:hover {
  background: rgba(0, 255, 170, 0.2);
  border-color: rgba(0, 255, 170, 0.5);
}

.calendar-grid {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  padding: 10px;
  border: 1px solid rgba(0, 255, 170, 0.1);
}

.calendar-weekheader {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 5px;
  margin-bottom: 10px;
}

.weekday {
  text-align: center;
  font-weight: 600;
  color: #00ffaa;
  font-size: 12px;
  padding: 5px;
}

.calendar-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 5px;
}

.calendar-day {
  aspect-ratio: 1;
  padding: 5px;
  background: rgba(0, 255, 170, 0.05);
  border: 1px solid rgba(0, 255, 170, 0.2);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  font-size: 12px;
}

.calendar-day:hover {
  background: rgba(0, 255, 170, 0.15);
  border-color: rgba(0, 255, 170, 0.4);
}

.calendar-day.is-today {
  background: rgba(0, 255, 170, 0.2);
  border-color: rgba(0, 255, 170, 0.6);
  box-shadow: 0 0 10px rgba(0, 255, 170, 0.3);
}

.calendar-day.is-selected {
  background: rgba(0, 255, 170, 0.3);
  border-color: rgba(0, 255, 170, 0.8);
  box-shadow: 0 0 15px rgba(0, 255, 170, 0.4);
}

.calendar-day.is-other-month {
  opacity: 0.3;
  cursor: default;
  background: rgba(0, 255, 170, 0.02);
}

.calendar-day.is-other-month:hover {
  background: rgba(0, 255, 170, 0.02);
  border-color: rgba(0, 255, 170, 0.1);
}

.day-number {
  font-weight: 600;
  color: #00ffaa;
}

.task-indicator {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.task-count {
  font-size: 10px;
  background: rgba(255, 200, 0, 0.3);
  color: #ffcc00;
  padding: 2px 4px;
  border-radius: 3px;
  text-align: center;
}

.completion-bar {
  width: 100%;
  height: 2px;
  background: rgba(0, 255, 170, 0.2);
  border-radius: 1px;
  overflow: hidden;
}

.completion-bar .filled {
  width: 100%;
  height: 100%;
  background: #00ffaa;
  transform-origin: left center;
  transform: scaleX(var(--fill-scale, 0));
  transition: transform 0.3s ease;
  will-change: transform;
}

.calendar-day.all-completed .task-count {
  background: rgba(0, 255, 170, 0.3);
  color: #00ffaa;
}

.tasks-view {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.tasks-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px;
  background: rgba(0, 255, 170, 0.05);
  border-radius: 8px;
  border: 1px solid rgba(0, 255, 170, 0.2);
}

.tasks-header h3 {
  color: #00ffaa;
  font-size: 16px;
}

.add-task-btn {
  padding: 8px 15px;
  background: rgba(0, 255, 170, 0.2);
  border: 1px solid rgba(0, 255, 170, 0.4);
  border-radius: 6px;
  color: #00ffaa;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  gap: 5px;
}

.add-task-btn:hover {
  background: rgba(0, 255, 170, 0.3);
  border-color: rgba(0, 255, 170, 0.6);
}

.tasks-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 400px;
  overflow-y: auto;
  padding: 5px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px;
  color: rgba(0, 255, 170, 0.5);
  gap: 10px;
}

.empty-state i {
  font-size: 32px;
}

.task-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: rgba(0, 255, 170, 0.08);
  border: 1px solid rgba(0, 255, 170, 0.2);
  border-radius: 6px;
  transition: all 0.3s ease;
}

.task-item:hover {
  background: rgba(0, 255, 170, 0.15);
  border-color: rgba(0, 255, 170, 0.4);
}

.task-item.is-completed {
  opacity: 0.6;
  background: rgba(0, 255, 170, 0.05);
}

.task-checkbox {
  width: 18px;
  height: 18px;
  cursor: pointer;
  accent-color: #00ffaa;
}

.task-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.task-title {
  color: #00ffaa;
  font-weight: 500;
  word-break: break-word;
}

.task-item.is-completed .task-title {
  text-decoration: line-through;
  color: rgba(0, 255, 170, 0.5);
}

.task-meta {
  display: flex;
  gap: 10px;
  font-size: 12px;
  color: rgba(0, 255, 170, 0.7);
  flex-wrap: wrap;
}

.priority {
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 500;
}

.priority-low {
  background: rgba(0, 255, 170, 0.2);
  color: #00ffaa;
}

.priority-medium {
  background: rgba(255, 204, 0, 0.2);
  color: #ffcc00;
}

.priority-high {
  background: rgba(255, 71, 87, 0.2);
  color: #ff4757;
}

.task-delete-btn {
  padding: 6px;
  background: transparent;
  border: none;
  color: rgba(255, 71, 87, 0.7);
  cursor: pointer;
  transition: all 0.3s ease;
  border-radius: 4px;
}

.task-delete-btn:hover {
  background: rgba(255, 71, 87, 0.1);
  color: #ff4757;
}

/* 模态框样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: linear-gradient(135deg, rgba(20, 20, 40, 0.95), rgba(15, 15, 35, 0.95));
  border: 1px solid rgba(0, 255, 170, 0.3);
  border-radius: 12px;
  box-shadow: 0 10px 40px rgba(0, 255, 170, 0.2);
  max-width: 400px;
  width: 90%;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid rgba(0, 255, 170, 0.2);
}

.modal-header h3 {
  color: #00ffaa;
  font-size: 18px;
}

.close-btn {
  background: none;
  border: none;
  color: #00ffaa;
  font-size: 24px;
  cursor: pointer;
  transition: color 0.3s ease;
}

.close-btn:hover {
  color: #ffcc00;
}

.modal-body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.form-group label {
  color: #00ffaa;
  font-weight: 500;
  font-size: 14px;
}

.form-group input,
.form-group select {
  padding: 8px 12px;
  background: rgba(0, 255, 170, 0.05);
  border: 1px solid rgba(0, 255, 170, 0.3);
  border-radius: 6px;
  color: #00ffaa;
  font-size: 14px;
  transition: all 0.3s ease;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  background: rgba(0, 255, 170, 0.1);
  border-color: rgba(0, 255, 170, 0.6);
  box-shadow: 0 0 10px rgba(0, 255, 170, 0.2);
}

.form-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 10px;
}

.btn-primary,
.btn-secondary {
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
  transition: all 0.3s ease;
}

.btn-primary {
  background: rgba(0, 255, 170, 0.3);
  color: #00ffaa;
  border: 1px solid rgba(0, 255, 170, 0.5);
}

.btn-primary:hover {
  background: rgba(0, 255, 170, 0.4);
  border-color: rgba(0, 255, 170, 0.8);
}

.btn-secondary {
  background: rgba(100, 100, 120, 0.3);
  color: #aaa;
  border: 1px solid rgba(100, 100, 120, 0.5);
}

.btn-secondary:hover {
  background: rgba(100, 100, 120, 0.5);
  border-color: rgba(100, 100, 120, 0.8);
}
</style>
