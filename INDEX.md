# WebOS Share - 项目文件导航手册

## 📚 文档导航

### 快速查找
- **我想快速开始** → [QUICKSTART.md](./QUICKSTART.md)
- **我想了解项目** → [README.md](./README.md)
- **我想进行开发** → [DEVELOPMENT.md](./DEVELOPMENT.md)
- **我想贡献代码** → [CONTRIBUTING.md](./CONTRIBUTING.md)
- **我想检查启动准备** → [STARTUP_CHECKLIST.md](./STARTUP_CHECKLIST.md)
- **我想看项目完成情况** → [COMPLETION_REPORT.md](./COMPLETION_REPORT.md)

---

## 📁 项目文件结构

### 根目录文件

```
WebOS/
├── 📄 package.json ...................... 项目依赖配置
├── 📄 index.html ....................... 页面入口
├── 📄 vite.config.js ................... 前端构建配置
├── 📄 electron-main.js ................. Electron 主进程
├── 📄 electron-builder.json ............ 打包配置
├── 📄 preload.js ....................... Electron 预加载脚本
├── 📄 run.bat .......................... Windows 启动脚本
├── 📄 run.sh ........................... macOS/Linux 脚本
├── 📄 .gitignore ....................... Git 忽略文件
├── 📄 .npmrc ........................... npm 配置
└── 📄 .env.example ..................... 环境变量示例
```

### 前端代码 (src/)

```
src/
├── 📄 main.js .......................... Vue 应用入口
├── 📄 App.vue .......................... 主应用组件
│
├── 📁 api/ ............................. API 通信层
│   └── 📄 client.js .................... 统一 API 客户端 ⭐
│
├── 📁 components/ ..................... 可复用组件
│   ├── 📄 FileExplorer.vue ........... 文件浏览器 ⭐
│   ├── 📄 FileEditor.vue ............. 文本编辑器 ⭐
│   └── 📄 Settings.vue ............... 设置面板 ⭐
│
└── 📁 assets/ .......................... 样式和资源
    └── 📄 styles.css .................. 全局样式
```

### 后端代码 (server/)

```
server/
├── 📄 index.js ......................... Express 主文件 ⭐
│
├── 📁 routes/ .......................... API 路由层
│   └── 📄 files.js .................... 文件操作 API ⭐
│
└── 📁 lib/ ............................ 工具库
    └── 📄 fileManager.js .............. 文件管理核心 ⭐
```

### 文档文件

```
├── 📘 README.md ........................ 完整项目文档
├── 📗 QUICKSTART.md ................... 快速开始指南
├── 📙 DEVELOPMENT.md .................. 开发指南
├── 📕 CONTRIBUTING.md ................. 贡献指南
├── 📓 COMPLETION_REPORT.md ............ 项目完成报告
├── 📔 STARTUP_CHECKLIST.md ............ 启动前检查
├── 📄 LICENSE .......................... MIT 许可证
└── 📄 INDEX.md ......................... 本文件
```

---

## 🎯 常见操作查询

### "我想做 X，应该看什么文件？"

#### 我想启动项目
1. 查看: [QUICKSTART.md](./QUICKSTART.md) 第一部分
2. 运行: `npm run dev:full` 或 `./run.bat`
3. 访问: http://localhost:5173

#### 我想修改前端界面
1. 编辑: `src/components/*.vue` 文件
2. 参考: [DEVELOPMENT.md](./DEVELOPMENT.md) - "添加新的组件"
3. Vite 会自动刷新

#### 我想添加新 API
1. 添加路由: `server/routes/files.js`
2. 添加客户端方法: `src/api/client.js`
3. 在组件中使用: `import { fileAPI } from '../api/client.js'`
4. 参考: [DEVELOPMENT.md](./DEVELOPMENT.md) - "添加新的 API 端点"

#### 我想改变共享文件夹
1. 电脑端: 菜单 "文件" → "选择共享文件夹"
2. 或编辑: `server/index.js` 默认路径

#### 我想打包成 EXE
1. 运行: `npm run build:exe`
2. 生成文件: `dist/WebOS Share Setup 1.0.0.exe`
3. 参考: [README.md](./README.md) - "生产模式"

#### 我想调试问题
1. 检查: 浏览器开发者工具 (F12)
2. 查看: 终端错误输出
3. 参考: [DEVELOPMENT.md](./DEVELOPMENT.md) - "调试"
4. 参考: [QUICKSTART.md](./QUICKSTART.md) - "常见问题"

#### 我想贡献代码
1. 阅读: [CONTRIBUTING.md](./CONTRIBUTING.md)
2. Fork 项目
3. 修改代码
4. 提交 Pull Request

#### 我想查看所有 API
1. 参考: [README.md](./README.md) - "API 文档" 部分
2. 查看: `server/routes/files.js` 源代码
3. 查看: `src/api/client.js` 客户端用法

#### 我想部署到云端
1. 构建: `npm run build`
2. 上传 dist/ 目录到服务器
3. 参考: [README.md](./README.md) - "八、开发与交付"

---

## 📊 文件类型速查

### Vue 文件 (.vue)
- 前端组件
- 包含 HTML、CSS、JavaScript
- 位置: `src/components/` 和 `src/App.vue`
- 编辑: VS Code + Vue 扩展

### JavaScript 文件 (.js)
- 逻辑代码
- 前端: `src/` 目录
- 后端: `server/` 目录

### 配置文件
- `package.json` - 依赖管理
- `vite.config.js` - 前端构建
- `electron-builder.json` - 打包配置

### 样式文件 (.css)
- 全局样式: `src/assets/styles.css`
- 组件样式: 在 `.vue` 文件中的 `<style scoped>`

---

## 🚀 核心文件深度阅读指南

### 必读（理解项目核心）
1. **[README.md](./README.md)** (10 分钟)
   - 项目概述
   - 快速开始
   - 功能列表

2. **[src/App.vue](./src/App.vue)** (10 分钟)
   - 主应用容器
   - 页面布局
   - 状态管理

3. **[server/index.js](./server/index.js)** (5 分钟)
   - 服务器配置
   - 中间件设置
   - 路由注册

### 推荐阅读（深入了解）
4. **[src/api/client.js](./src/api/client.js)** (5 分钟)
   - API 通信层设计
   - Axios 配置
   - 错误处理

5. **[server/lib/fileManager.js](./server/lib/fileManager.js)** (15 分钟)
   - 文件系统抽象
   - 安全验证
   - 事件监听

6. **[src/components/FileExplorer.vue](./src/components/FileExplorer.vue)** (15 分钟)
   - 文件上传/下载
   - 目录导航
   - 用户交互

### 进阶阅读（扩展功能）
7. **[DEVELOPMENT.md](./DEVELOPMENT.md)** (20 分钟)
   - 项目结构详解
   - 开发工作流
   - 性能优化

---

## 💡 开发流程参考

### 第一天：了解项目
```
1. 阅读 README.md → 了解项目目标
2. 阅读 QUICKSTART.md → 快速上手
3. 运行 npm run dev:full → 启动开发
4. 在浏览器中测试 → 熟悉功能
```

### 第二天：深入开发
```
1. 阅读 DEVELOPMENT.md → 了解架构
2. 查看源代码 → 理解实现
3. 进行本地修改 → 尝试功能开发
4. 调试问题 → 学习 API 和组件
```

### 第三天及以后：贡献代码
```
1. 选择任务 → 新功能或 Bug 修复
2. 阅读 CONTRIBUTING.md → 遵循规范
3. 编写代码 → 实现功能
4. 测试验证 → 确保功能正确
5. 提交 Pull Request → 贡献到项目
```

---

## 📞 查询速度表

| 我想知道 | 查看文件 | 位置 |
|---------|---------|------|
| 快速开始 | QUICKSTART.md | 项目根目录 |
| 使用说明 | README.md | 项目根目录 |
| 开发指南 | DEVELOPMENT.md | 项目根目录 |
| 贡献方式 | CONTRIBUTING.md | 项目根目录 |
| 前端主入口 | src/main.js | src/ |
| 主应用容器 | src/App.vue | src/ |
| 文件浏览器 | src/components/FileExplorer.vue | src/components/ |
| 后端主文件 | server/index.js | server/ |
| 文件 API | server/routes/files.js | server/routes/ |
| 文件管理器 | server/lib/fileManager.js | server/lib/ |
| API 客户端 | src/api/client.js | src/api/ |
| 项目配置 | package.json | 项目根目录 |
| 构建配置 | vite.config.js | 项目根目录 |
| 打包配置 | electron-builder.json | 项目根目录 |

---

## 🔗 文件之间的关系

```
用户界面
  ↓
前端(Vue)
  ├─ src/App.vue (主容器)
  ├─ src/components/*.vue (UI 组件)
  └─ src/api/client.js (API 通信)
      ↓
HTTP 请求 (Axios)
      ↓
后端 (Express)
  ├─ server/index.js (服务器)
  ├─ server/routes/files.js (API 路由)
  └─ server/lib/fileManager.js (文件操作)
      ↓
文件系统
  └─ 用户的共享文件夹
```

---

## 📋 完整文件清单

- ✅ 源代码文件: 10+ 个
- ✅ 配置文件: 6 个
- ✅ 文档文件: 8 个
- ✅ 总计: 24+ 个文件

---

## 🎓 学习路径建议

### 初级开发者
1. QUICKSTART.md - 快速上手
2. src/components/ - 学习 Vue 组件
3. 简单的 UI 修改练习

### 中级开发者
1. DEVELOPMENT.md - 了解架构
2. src/api/client.js - 学习 API 通信
3. server/routes/files.js - 学习后端开发
4. 实现小功能（如新的 API 端点）

### 高级开发者
1. 完整代码阅读和分析
2. 性能优化和重构
3. 新的架构设计
4. 项目维护和管理

---

## 🚀 快速启动命令

```bash
# 安装依赖
npm install

# 启动开发
npm run dev:full

# 构建生产版本
npm run build

# 打包 EXE
npm run build:exe

# 测试 Electron
npm run electron-dev
```

---

## 📞 需要帮助？

- 📖 查阅相应的文档
- 🔍 搜索相关的代码文件
- 💬 查看代码注释
- 🐛 使用浏览器开发者工具调试
- 📝 查阅 CONTRIBUTING.md 寻求社区帮助

---

**最后更新**: 2026-03-24
**版本**: 1.0.0
**项目状态**: ✅ 生产就绪

**祝您使用愉快！** 🎉 🚀
