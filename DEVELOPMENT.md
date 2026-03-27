# WebOS Share - 开发指南

本文档为想要参与 WebOS Share 开发的开发者提供指导。

## 开发环境设置

### 前置要求

- Node.js 14+
- npm 或 yarn
- Git

### 初始化项目

```bash
# 克隆或进入项目目录
cd WebOS

# 安装依赖
npm install

# 验证安装
node -v
npm -v
```

## 项目结构详解

```
WebOS/
├── src/                          # 前端源代码
│   ├── main.js                   # Vue 应用入口
│   ├── App.vue                   # 主应用容器
│   ├── api/
│   │   └── client.js             # API 客户端（推荐）
│   ├── components/
│   │   ├── FileExplorer.vue      # 文件浏览器组件
│   │   ├── FileEditor.vue        # 文本编辑器组件
│   │   └── Settings.vue          # 设置面板组件
│   └── assets/
│       └── styles.css            # 全局样式
│
├── server/                       # 后端源代码
│   ├── index.js                  # Express 主文件
│   ├── routes/
│   │   └── files.js              # 文件操作 API 路由
│   └── lib/
│       └── fileManager.js        # 文件管理核心库
│
├── index.html                    # HTML 模板
├── electron-main.js              # Electron 主进程
├── preload.js                    # Electron 预加载脚本
├── vite.config.js                # Vite 构建配置
├── electron-builder.json         # Electron 打包配置
└── package.json                  # 依赖和脚本配置
```

## 开发工作流

### 1. 启动开发服务

**全部一起启动：**
```bash
npm run dev:full
```

结果：
- 前端开发服务器: http://localhost:5173
- 后端服务器: http://localhost:3000 (已代理到前端)
- 文件监听服务: 自动重新加载

**分别启动：**
```bash
# 终端 1: 启动前端
npm run dev

# 终端 2: 启动后端
npm run dev:server
```

### 2. 在浏览器中开发

```
http://localhost:5173
```

Vite 会自动刷新代码变化。

### 3. 测试文件 API

使用 curl 或 Postman 测试：

```bash
# 列出文件
curl http://localhost:3000/api/files/list?path=/

# 读取文件
curl http://localhost:3000/api/files/read?path=/test.txt

# 写入文件
curl -X POST http://localhost:3000/api/files/write \
  -H "Content-Type: application/json" \
  -d '{"path":"/test.txt","content":"Hello"}'

# 创建文件夹
curl -X POST http://localhost:3000/api/files/mkdir \
  -H "Content-Type: application/json" \
  -d '{"path":"/","name":"newfolder"}'
```

## 常见开发任务

### 添加新的 API 端点

1. 在 `server/routes/files.js` 中添加路由：

```javascript
router.get('/new-endpoint', async (req, res, next) => {
  try {
    // 实现逻辑
    res.json({ result: 'success' })
  } catch (error) {
    next(error)
  }
})
```

2. 在 `src/api/client.js` 中添加对应的客户端方法：

```javascript
export const fileAPI = {
  // ...
  newEndpoint() {
    return apiClient.get('/files/new-endpoint')
  }
}
```

3. 在组件中使用：

```javascript
import { fileAPI } from '../api/client.js'

// 在 setup 中
const result = await fileAPI.newEndpoint()
```

### 添加新的组件

1. 在 `src/components/` 中创建 `MyComponent.vue`
2. 在 `App.vue` 中导入并使用

```vue
<script>
import MyComponent from './components/MyComponent.vue'

export default {
  components: {
    MyComponent
  }
}
</script>

<template>
  <MyComponent />
</template>
```

### 修改样式

- 全局样式: `src/assets/styles.css`
- 组件样式: 在 `.vue` 文件的 `<style scoped>` 中

### 调试

#### 前端调试

1. 打开浏览器开发者工具 (F12)
2. 在 Console 中查看错误
3. 在 Network 中查看 API 请求
4. 使用 Vue DevTools 浏览器扩展

#### 后端调试

```javascript
// 添加日志
console.log('调试信息:', variable)

// 使用断点（在支持的 IDE 中）
```

## 构建和打包

### 生产构建

```bash
# 构建前端
npm run build

# 输出目录: dist/
```

### 打包成可执行文件

#### Windows (.exe)
```bash
npm run build:exe
```

生成文件: `dist/WebOS Share Setup 1.0.0.exe`

#### macOS (.app)
```bash
npm run electron-build
```

（需要在 macOS 上运行）

#### 本地 Electron 测试

```bash
npm run electron-dev
```

## 代码规范

### JavaScript/Vue 规范

- 使用 ES6 模块导入
- 使用 async/await 处理异步操作
- 添加必要的错误处理
- 使用有意义的变量和函数名

### 文件命名

- 组件: PascalCase (e.g., `FileExplorer.vue`)
- 模块: camelCase (e.g., `fileManager.js`)
- API 文件: 保持小写 (e.g., `client.js`)

### 注释

```javascript
/**
 * 函数描述
 * @param {string} path - 文件路径
 * @returns {Promise} 返回值描述
 */
async function myFunction(path) {
  // 实现细节
}
```

## 性能优化

### 前端

- 使用 `v-show` 而不是 `v-if` 频繁切换的元素
- 使用计算属性缓存复杂计算
- 避免在模板中进行复杂运算

### 后端

- 使用多线程处理大文件上传
- 利用流式处理而非一次性加载
- 缓存常用的文件系统操作

## 测试

（可选功能）

```bash
# 添加单元测试
npm install -D vitest
npm test
```

## 常见问题

### 前端热更新不工作

解决方案：
```bash
# 重启 Vite 开发服务器
npm run dev
```

### 后端服务无法启动

检查：
1. 端口 3000 是否被占用
2. Node.js 版本是否满足要求
3. 依赖是否正确安装

```bash
# 重新安装依赖
npm install

# 检查 Node 版本
node -v  # 应该 >= 14.0.0
```

### 文件无法上传

检查：
1. 共享文件夹是否存在且有写权限
2. 文件大小是否超过限制 (500MB)
3. 磁盘空间是否充足

### Electron 无法打包

解决方案：
```bash
# 清理缓存
rm -rf dist/
rm -rf node_modules/

# 重新安装和构建
npm install
npm run build:exe
```

## 部署到生产环境

参考 [README.md](./README.md) 中的"生产模式"部分。

## 发布版本

```bash
# 更新版本号
npm version patch  # 1.0.0 -> 1.0.1
npm version minor  # 1.0.0 -> 1.1.0
npm version major  # 1.0.0 -> 2.0.0

# 构建并打包
npm run build:exe

# 上传到发布平台
```

## 获取帮助

- 检查 [README.md](./README.md)
- 查看代码注释
- 查阅 API 文档
- 检查浏览器开发者工具

## 贡献指南

1. Fork 此项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

---

**最后更新**: 2026-03-24
