#!/usr/bin/env node

/**
 * WebOS 系统诊断脚本
 * 检查系统配置、依赖和网络连接
 */

import os from 'os'
import fs from 'fs'
import path from 'path'
import { exec } from 'child_process'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
}

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

function checkmark() {
  return `${colors.green}✓${colors.reset}`
}

function cross() {
  return `${colors.red}✗${colors.reset}`
}

async function runCommand(command, args = []) {
  return new Promise((resolve) => {
    const cmdLine = [command, ...args].join(' ').trim()

    exec(cmdLine, { windowsHide: true }, (error, stdout, stderr) => {
      const exitCode = typeof error?.code === 'number' ? error.code : (error ? 1 : 0)
      resolve({
        code: exitCode,
        output: String(stdout || ''),
        error: String(stderr || error?.message || '')
      })
    })
  })
}

async function diagnose() {
  log('\n╔═══════════════════════════════════════════════════════════╗', 'cyan')
  log('║          WebOS 文件共享系统 - 系统诊断工具               ║', 'cyan')
  log('╚═══════════════════════════════════════════════════════════╝\n', 'cyan')

  // 1. 检查 Node.js
  log('📋 检查系统环境...', 'blue')
  const nodeVersion = process.version
  log(`  ${checkmark()} Node.js: ${nodeVersion}`)

  const npmResult = await runCommand('npm', ['--version'])
  if (npmResult.code === 0) {
    log(`  ${checkmark()} npm: v${npmResult.output.trim()}`)
  } else {
    log(`  ${cross()} npm: 未找到`, 'red')
  }

  // 2. 检查项目目录
  log('\n📂 检查项目结构...', 'blue')
  const projectDir = __dirname
  const requiredFiles = [
    'package.json',
    'README.md',
    'index.html',
    'vite.config.js'
  ]

  const requiredDirs = [
    'src',
    'server'
  ]

  let projectValid = true

  requiredFiles.forEach(file => {
    const filePath = path.join(projectDir, file)
    if (fs.existsSync(filePath)) {
      log(`  ${checkmark()} ${file}`)
    } else {
      log(`  ${cross()} ${file}: 缺失`, 'red')
      projectValid = false
    }
  })

  requiredDirs.forEach(dir => {
    const dirPath = path.join(projectDir, dir)
    if (fs.existsSync(dirPath)) {
      log(`  ${checkmark()} ${dir}/`)
    } else {
      log(`  ${cross()} ${dir}/: 缺失`, 'red')
      projectValid = false
    }
  })

  // 3. 检查依赖
  log('\n📦 检查关键依赖...', 'blue')
  const packageJsonPath = path.join(projectDir, 'package.json')
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))

  const criticalDeps = [
    'vue',
    'express',
    'multer',
    'vite',
    'electron'
  ]

  const nodeModulesPath = path.join(projectDir, 'node_modules')
  if (!fs.existsSync(nodeModulesPath)) {
    log(`  ${cross()} node_modules: 未安装`, 'yellow')
    log('     运行 npm install 来安装依赖', 'yellow')
  } else {
    criticalDeps.forEach(dep => {
      const depPath = path.join(nodeModulesPath, dep)
      const installed = fs.existsSync(depPath)
      const symbol = installed ? checkmark() : cross()
      const version = packageJson.dependencies?.[dep] || packageJson.devDependencies?.[dep]
      log(`  ${symbol} ${dep}${version ? ` (${version})` : ''}`)
    })
  }

  // 4. 检查网络
  log('\n🌐 检查网络配置...', 'blue')
  const networkInterfaces = os.networkInterfaces()
  const ipv4Addresses = []

  Object.keys(networkInterfaces).forEach(iface => {
    networkInterfaces[iface].forEach(addr => {
      if (addr.family === 'IPv4' && addr.address !== '127.0.0.1') {
        ipv4Addresses.push(`${iface}: ${addr.address}`)
      }
    })
  })

  if (ipv4Addresses.length > 0) {
    log(`  ${checkmark()} IPv4 地址:`)
    ipv4Addresses.forEach(addr => {
      log(`      ${addr}`)
    })
  } else {
    log(`  ${cross()} 无 IPv4 地址配置`, 'yellow')
  }

  log(`  ${checkmark()} Localhost: http://127.0.0.1:5173`)

  // 5. 检查端口
  log('\n🔌 检查端口配置...', 'blue')
  const ports = {
    '5173': '前端 (Vite)',
    '3000': '后端 (Express)',
    '3001': '备用后端'
  }

  Object.entries(ports).forEach(([port, desc]) => {
    log(`  ⚪ 端口 ${port}: ${desc}`)
  })

  // 6. 检查权限
  log('\n🔐 检查文件权限...', 'blue')
  const sharedPath = path.join(os.homedir(), 'Documents', 'WebOS-Shared')
  if (fs.existsSync(sharedPath)) {
    log(`  ${checkmark()} 共享目录存在: ${sharedPath}`)
  } else {
    log(`  ⚪ 共享目录不存在: ${sharedPath}`)
    log('     启动应用时会自动创建', 'yellow')
  }

  // 7. 脚本检查
  log('\n⚙️  检查可用脚本...', 'blue')
  const scripts = packageJson.scripts || {}
  const importantScripts = [
    'dev',
    'dev:full',
    'dev:server',
    'build',
    'electron'
  ]

  importantScripts.forEach(script => {
    if (scripts[script]) {
      log(`  ${checkmark()} npm run ${script}`)
    } else {
      log(`  ${cross()} npm run ${script}: 未定义`, 'yellow')
    }
  })

  // 8. 建议
  log('\n💡 建议...', 'blue')
  
  if (!projectValid) {
    log('  ⚠️  项目目录结构不完整，请确保已正确下载项目文件', 'yellow')
  }

  if (!fs.existsSync(nodeModulesPath)) {
    log('  1️⃣  运行 npm install 安装依赖', 'yellow')
  }

  log('  2️⃣  运行 npm run dev:full 启动开发环境', 'yellow')
  log('  3️⃣  在浏览器打开 http://localhost:5173', 'yellow')
  log('  4️⃣  手机连接到同一网络，访问 http://[你的电脑IP]:5173', 'yellow')

  // 9. 快速命令
  log('\n🚀 快速开始...', 'blue')
  log(`
  # 安装依赖
  npm install

  # 启动开发环境
  npm run dev:full

  # 在另一个终端查看日志（PowerShell）
  npm run dev:full 2>&1 | Select-String -Pattern "list|upload|delete"

  # 在另一个终端查看日志（Bash）
  npm run dev:full 2>&1 | grep -i "list\\|upload\\|delete"

  # 打包成可执行文件
  npm run build:exe
`)

  // 10. 常见问题
  log('❓ 常见问题', 'blue')
  log(`
  Q: 手机无法上传文件？
  A: 检查手机连接的 IP 地址是否正确
     查看服务器日志中是否有 [UPLOAD] 字样

  Q: 看不到文件的列表？
  A: 刷新页面或使用 F12 查看浏览器控制台
     检查服务器是否正常运行

  Q: 文件夹创建失败？
  A: 检查文件夹名称是否包含斜杠 (/ 或 \\)
     查看终端是否有 [MKDIR] 错误日志

  Q: 大文件无法上传？
  A: 当前限制是 500MB
     修改 server/index.js 中的 limit 配置
`)

  log('\n' + '═'.repeat(60), 'cyan')
  log('诊断完成！请参考文档获取更多帮助。', 'green')
  log('相关文件：README.md, TESTING_GUIDE.md', 'cyan')
  log('═'.repeat(60) + '\n', 'cyan')
}

// 运行诊断
diagnose().catch(err => {
  log(`诊断错误: ${err.message}`, 'red')
  process.exit(1)
})
