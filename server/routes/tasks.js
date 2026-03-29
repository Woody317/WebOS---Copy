/**
 * 任务管理 API 路由
 * 支持任务的增删改查和本地文件存储
 */

import express from 'express'
import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'

const router = express.Router()
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, '../data')
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json')
const PLAYER_FILE = path.join(DATA_DIR, 'player.json')

// 确保数据目录存在
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
}

// 读取任务数据
function readTasks() {
  ensureDataDir()
  if (fs.existsSync(TASKS_FILE)) {
    try {
      const data = fs.readFileSync(TASKS_FILE, 'utf-8')
      return JSON.parse(data)
    } catch (error) {
      console.error('读取任务数据失败:', error)
      return {}
    }
  }
  return {}
}

// 保存任务数据
function saveTasks(data) {
  ensureDataDir()
  fs.writeFileSync(TASKS_FILE, JSON.stringify(data, null, 2), 'utf-8')
}

// 读取玩家数据
function readPlayer() {
  ensureDataDir()
  if (fs.existsSync(PLAYER_FILE)) {
    try {
      const data = fs.readFileSync(PLAYER_FILE, 'utf-8')
      return JSON.parse(data)
    } catch (error) {
      console.error('读取玩家数据失败:', error)
      return getDefaultPlayer()
    }
  }
  return getDefaultPlayer()
}

// 保存玩家数据
function savePlayer(data) {
  ensureDataDir()
  fs.writeFileSync(PLAYER_FILE, JSON.stringify(data, null, 2), 'utf-8')
}

// 默认玩家数据
function getDefaultPlayer() {
  return {
    levelIndex: 0,
    levelSub: 0,
    exp: 0,
    totalExp: 0,
    consecutiveDays: 0,
    lastCheckin: '',
    lastAchievementCheck: {}
  }
}

// 获取所有任务
router.get('/all', (req, res) => {
  try {
    const tasks = readTasks()
    res.json({ success: true, data: tasks })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// 获取特定日期的任务
router.get('/date/:date', (req, res) => {
  try {
    const tasks = readTasks()
    const date = req.params.date
    res.json({ success: true, data: tasks[date] || [] })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// 创建任务
router.post('/create', (req, res) => {
  try {
    const { date, task } = req.body
    if (!date || !task) {
      return res.status(400).json({ success: false, error: '缺少必要参数' })
    }

    const tasks = readTasks()
    if (!tasks[date]) {
      tasks[date] = []
    }

    task.id = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    tasks[date].push(task)
    saveTasks(tasks)

    res.json({ success: true, data: task })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// 更新任务
router.post('/update', (req, res) => {
  try {
    const { date, index, task } = req.body
    if (!date || index === undefined || !task) {
      return res.status(400).json({ success: false, error: '缺少必要参数' })
    }

    const tasks = readTasks()
    if (!tasks[date] || !tasks[date][index]) {
      return res.status(404).json({ success: false, error: '任务不存在' })
    }

    tasks[date][index] = { ...tasks[date][index], ...task }
    saveTasks(tasks)

    res.json({ success: true, data: tasks[date][index] })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// 删除任务
router.post('/delete', (req, res) => {
  try {
    const { date, index } = req.body
    if (!date || index === undefined) {
      return res.status(400).json({ success: false, error: '缺少必要参数' })
    }

    const tasks = readTasks()
    if (!tasks[date] || !tasks[date][index]) {
      return res.status(404).json({ success: false, error: '任务不存在' })
    }

    tasks[date].splice(index, 1)
    if (tasks[date].length === 0) {
      delete tasks[date]
    }
    saveTasks(tasks)

    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// 完成任务
router.post('/complete', (req, res) => {
  try {
    const { date, index } = req.body
    if (!date || index === undefined) {
      return res.status(400).json({ success: false, error: '缺少必要参数' })
    }

    const tasks = readTasks()
    if (!tasks[date] || !tasks[date][index]) {
      return res.status(404).json({ success: false, error: '任务不存在' })
    }

    const task = tasks[date][index]
    task.completed = true
    task.completedDate = new Date().toISOString()
    saveTasks(tasks)

    res.json({ success: true, data: task })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// 获取玩家数据
router.get('/player', (req, res) => {
  try {
    const player = readPlayer()
    res.json({ success: true, data: player })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// 更新玩家数据
router.post('/player/update', (req, res) => {
  try {
    const playerUpdate = req.body
    const player = readPlayer()
    const updated = { ...player, ...playerUpdate }
    savePlayer(updated)

    res.json({ success: true, data: updated })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// 获取会话历史（用于个人中心）
router.get('/history', (req, res) => {
  try {
    const tasks = readTasks()
    const history = []

    // 遍历所有任务，找出已完成的任务
    Object.entries(tasks).forEach(([date, dayTasks]) => {
      dayTasks.forEach((task, index) => {
        if (task.completed) {
          history.push({
            date,
            taskIndex: index,
            name: task.name,
            points: task.points,
            priority: task.priority,
            completedDate: task.completedDate || date
          })
        }
      })
    })

    // 按日期排序（最新的在前）
    history.sort((a, b) => new Date(b.completedDate) - new Date(a.completedDate))

    res.json({ success: true, data: history })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

export default router
