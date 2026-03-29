/**
 * 每日挑战系统 API
 */

import express from 'express'
import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'

const router = express.Router()
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, '../data')
const CHALLENGES_FILE = path.join(DATA_DIR, 'daily-challenges.json')

// 所有可用的挑战列表
const CHALLENGE_POOL = [
  { id: 'c1', name: '晨间冲刺', desc: '完成3个任务', reward: 30, target: 3 },
  { id: 'c2', name: '夜间冲刺', desc: '完成5个任务', reward: 50, target: 5 },
  { id: 'c3', name: '高效完成', desc: '完成任务平均用时少于1小时', reward: 40, target: 1 },
  { id: 'c4', name: '优先处理', desc: '完成3个高优先级任务', reward: 45, target: 3 },
  { id: 'c5', name: '坚持打卡', desc: '连续签到7天', reward: 60, target: 7 },
  { id: 'c6', name: '任务大工', desc: '完成10个任务', reward: 80, target: 10 },
  { id: 'c7', name: '完美一天', desc: '完成的任务100%完成', reward: 55, target: 100 },
  { id: 'c8', name: '时间大师', desc: '所有任务均按时完成', reward: 50, target: 1 },
  { id: 'c9', name: '多面手', desc: '完成不同优先级的任务各1个', reward: 35, target: 3 },
  { id: 'c10', name: '连续完成', desc: '连续3天完成所有计划任务', reward: 70, target: 3 },
  { id: 'c11', name: '经验积累', desc: '单天获得100xp', reward: 50, target: 100 },
  { id: 'c12', name: '日日进步', desc: '比昨天完成更多任务', reward: 40, target: 1 }
]

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
}

function getTodayChallenges() {
  ensureDataDir()
  if (fs.existsSync(CHALLENGES_FILE)) {
    try {
      const data = fs.readFileSync(CHALLENGES_FILE, 'utf-8')
      const parsed = JSON.parse(data)
      const today = new Date().toDateString()
      
      if (parsed.date === today) {
        return parsed.challenges
      }
    } catch (error) {
      console.error('读取每日挑战失败:', error)
    }
  }

  // 如果没有今天的数据或数据已过期，产生新的每日挑战
  return generateDailyChallenges()
}

function generateDailyChallenges() {
  // 随机选择3个不重复的挑战
  const shuffled = [...CHALLENGE_POOL].sort(() => Math.random() - 0.5)
  const selected = shuffled.slice(0, 3).map(c => ({
    ...c,
    claimed: false,
    progress: 0
  }))

  // 保存到文件
  const data = {
    date: new Date().toDateString(),
    challenges: selected
  }

  ensureDataDir()
  fs.writeFileSync(CHALLENGES_FILE, JSON.stringify(data, null, 2), 'utf-8')

  return selected
}

// 获取今日挑战
router.get('/daily', (req, res) => {
  try {
    const challenges = getTodayChallenges()
    res.json({ success: true, data: challenges })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// 获取所有可用的挑战（用于选择）
router.get('/pool', (req, res) => {
  try {
    res.json({ success: true, data: CHALLENGE_POOL })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// 领取挑战奖励
router.post('/claim/:challengeId', (req, res) => {
  try {
    const challenges = getTodayChallenges()
    const challenge = challenges.find(c => c.id === req.params.challengeId)

    if (!challenge) {
      return res.status(404).json({ success: false, error: '挑战不存在' })
    }

    if (challenge.claimed) {
      return res.status(400).json({ success: false, error: '已领取过该挑战奖励' })
    }

    challenge.claimed = true

    const data = {
      date: new Date().toDateString(),
      challenges: challenges
    }

    ensureDataDir()
    fs.writeFileSync(CHALLENGES_FILE, JSON.stringify(data, null, 2), 'utf-8')

    res.json({ success: true, data: { reward: challenge.reward } })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

export default router
