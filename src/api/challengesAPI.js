/**
 * 每日挑战前端 API
 */

import axios from 'axios'
import { getAPIBase } from './client.js'

const API_BASE = getAPIBase()
const CHALLENGES_API = `${API_BASE}/challenges`

export const challengesAPI = {
  /**
   * 获取今日挑战
   */
  async getDailyChallenges() {
    try {
      const response = await axios.get(`${CHALLENGES_API}/daily`)
      return response.data
    } catch (error) {
      console.error('获取每日挑战失败:', error)
      throw error
    }
  },

  /**
   * 获取所有可用挑战
   */
  async getChallengePool() {
    try {
      const response = await axios.get(`${CHALLENGES_API}/pool`)
      return response.data
    } catch (error) {
      console.error('获取挑战列表失败:', error)
      throw error
    }
  },

  /**
   * 领取挑战奖励
   */
  async claimChallenge(challengeId) {
    try {
      const response = await axios.post(`${CHALLENGES_API}/claim/${challengeId}`)
      return response.data
    } catch (error) {
      console.error('领取挑战奖励失败:', error)
      throw error
    }
  }
}

export default challengesAPI
