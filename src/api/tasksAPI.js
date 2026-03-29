/**
 * 任务管理前端 API
 * 与后端任务 API 交互
 */

import axios from 'axios'
import { getAPIBase } from './client.js'

const API_BASE = getAPIBase()
const TASKS_API = `${API_BASE}/tasks`

export const tasksAPI = {
  /**
   * 获取所有任务
   */
  async getAllTasks() {
    try {
      const response = await axios.get(`${TASKS_API}/all`)
      return response.data
    } catch (error) {
      console.error('获取任务失败:', error)
      throw error
    }
  },

  /**
   * 获取特定日期的任务
   */
  async getTasksByDate(date) {
    try {
      const response = await axios.get(`${TASKS_API}/date/${date}`)
      return response.data
    } catch (error) {
      console.error('获取日期任务失败:', error)
      throw error
    }
  },

  /**
   * 创建任务
   */
  async createTask(date, task) {
    try {
      const response = await axios.post(`${TASKS_API}/create`, {
        date,
        task
      })
      return response.data
    } catch (error) {
      console.error('创建任务失败:', error)
      throw error
    }
  },

  /**
   * 更新任务
   */
  async updateTask(date, index, task) {
    try {
      const response = await axios.post(`${TASKS_API}/update`, {
        date,
        index,
        task
      })
      return response.data
    } catch (error) {
      console.error('更新任务失败:', error)
      throw error
    }
  },

  /**
   * 删除任务
   */
  async deleteTask(date, index) {
    try {
      const response = await axios.post(`${TASKS_API}/delete`, {
        date,
        index
      })
      return response.data
    } catch (error) {
      console.error('删除任务失败:', error)
      throw error
    }
  },

  /**
   * 完成任务
   */
  async completeTask(date, index) {
    try {
      const response = await axios.post(`${TASKS_API}/complete`, {
        date,
        index
      })
      return response.data
    } catch (error) {
      console.error('完成任务失败:', error)
      throw error
    }
  },

  /**
   * 获取玩家数据
   */
  async getPlayer() {
    try {
      const response = await axios.get(`${TASKS_API}/player`)
      return response.data
    } catch (error) {
      console.error('获取玩家数据失败:', error)
      throw error
    }
  },

  /**
   * 更新玩家数据
   */
  async updatePlayer(playerData) {
    try {
      const response = await axios.post(`${TASKS_API}/player/update`, playerData)
      return response.data
    } catch (error) {
      console.error('更新玩家数据失败:', error)
      throw error
    }
  },

  /**
   * 获取任务历史（用于个人中心）
   */
  async getHistory() {
    try {
      const response = await axios.get(`${TASKS_API}/history`)
      return response.data
    } catch (error) {
      console.error('获取任务历史失败:', error)
      throw error
    }
  }
}

export default tasksAPI
