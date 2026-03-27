# WebOS Share - 个人共享操作系统

一个跑在电脑上的 Web 系统，打包成双击即用的桌面应用，电脑和手机通过局域网共享同一份文件。

## 功能特性 ✨

- 📁 **文件共享** - 电脑和手机实时共享同一套文件，无需云存储
- 📄 **在线编辑** - 直接在浏览器中编辑文本文件，支持多种格式
- 🌐 **局域网访问** - 手机通过输入电脑IP即可访问，无需安装 App
- 📱 **响应式设计** - 同一套界面完美适配电脑、平板、手机屏幕
- ⚡ **实时同步** - 文件变化实时显示在所有连接的设备上
- 🔧 **双击启动** - 打包成可执行文件，无需命令行操作
- 🔒 **本地存储** - 所有文件存在电脑本地，安全可控

## 快速开始

### 前置要求

- Node.js 14+
- npm 或 yarn

### 开发模式

1. **克隆/下载项目**
   ```bash
   cd WebOS
   ```

2. **安装依赖**
   ```bash
   npm install
   ```

3. **启动开发服务器**
   ```bash
   # 启动前端和后端
   npm run dev:full
   
   # 或者分别启动
   npm run dev           # 前端 (Vite, port 5173)
   npm run dev:server    # 后端 (Express, port 3000)
   ```

4. **在浏览器中访问**
   - 本地访问: http://localhost:5173
   - 局域网访问: http://你的电脑IP:3000

### 生产模式 - 打包成可执行文件

#### Windows (.exe)

```bash
# 构建并打包成 Windows 可执行文件
npm run build:exe

# 生成的文件位置: dist/WebOS Share Setup 1.0.0.exe
```

#### macOS (.app)

```bash
# 首先修改 package.json 中的 build 配置（或创建 electron-builder.json）
# 按照 Electron Builder 文档配置 macOS 打包参数

npm run electron-build
```

#### 手动测试 Electron

```bash
# 开发环境下测试 Electron
npm run electron-dev

# 或先构建再启动 Electron
npm run build
npm run electron
```

## 测试和调试

📋 **详见** [TESTING_GUIDE.md](./TESTING_GUIDE.md)

本指南包含：
- ✅ 功能测试清单（文件上传、下载、创建文件夹等）
- 📱 跨设备测试步骤（电脑和手机协作测试）
- 🐛 常见问题排查
- 📊 实时日志监控
- 🧪 高级测试场景

**快速命令**：
```bash
# 启动并查看实时日志
npm run dev:full

# 仅查看错误信息
npm run dev:full 2>&1 | grep -i "error"
```

## 使用指南

### 电脑端（主机）

1. **启动应用**
   - 双击 `WebOS Share.exe`（Windows）或 `WebOS.app`（macOS）
   - 应用会自动启动 Web 服务和文件共享

2. **选择共享文件夹**
   - 点击菜单 "文件" → "选择共享文件夹"
   - 或自动使用默认位置 `~/Documents/WebOS-Shared`

3. **查看访问信息**
   - 应用顶部显示当前电脑名称和 IP 地址
   - 会生成二维码供手机扫描

4. **文件操作**
   - 📤 上传：拖拽文件或点击上传按钮
   - ✏️ 编辑：双击文本文件进行编辑
   - ⬇️ 下载：点击下载按钮
   - 🗑️ 删除：点击删除按钮

### 手机端（客户端）

1. **连接到局域网**
   - 确保手机和电脑连接到同一个 WiFi 网络

2. **访问共享系统**
   - 打开浏览器，输入电脑IP：`http://192.168.1.100:3000`
   - 或扫描电脑端显示的二维码
   - 或使用计算机名：`http://computer.local:3000`

3. **使用体验**
   - 与电脑端完全相同
   - 支持浏览、上传、编辑、下载文件
   - 所有更改会实时同步

## 项目结构

```
WebOS/
├── index.html              # HTML 入口
├── package.json            # 项目依赖和脚本
├── vite.config.js          # Vite 构建配置
├── electron-main.js        # Electron 主进程
├── preload.js              # Electron 预加载脚本
│
├── src/                    # 前端源码
│   ├── main.js             # Vue 应用入口
│   ├── App.vue             # 主应用组件
│   ├── components/         # Vue 组件
│   │   ├── FileExplorer.vue   # 文件浏览器
│   │   ├── FileEditor.vue     # 文本编辑器
│   │   └── Settings.vue       # 设置页面
│   └── assets/
│       └── styles.css      # 全局样式
│
├── server/                 # 后端源码
│   ├── index.js            # Express 服务器主文件
│   ├── routes/
│   │   └── files.js        # 文件操作 API 路由
│   └── lib/
│       └── fileManager.js  # 文件管理器类
│
├── dist/                   # 构建输出目录
└── README.md              # 本文档
```

## API 文档

### 文件操作 API

所有 API 以 `/api/files/` 开头

#### 1. 列出目录
```
GET /api/files/list?path=/
返回: { files: [...] }
```

#### 2. 读取文件
```
GET /api/files/read?path=/document.txt
返回: { path, content, size }
```

#### 3. 写入/保存文件
```
POST /api/files/write
Body: { path: '/document.txt', content: '...' }
返回: { path, size, saved: true }
```

#### 4. 上传文件
```
POST /api/files/upload
FormData: file (文件), path (目录)
返回: { path, size, uploaded: true }
```

#### 5. 创建文件夹
```
POST /api/files/mkdir
Body: { path: '/', name: 'folder' }
返回: { path, created: true }
```

#### 6. 删除文件/文件夹
```
DELETE /api/files/delete
Body: { path: '/file.txt' }
返回: { path, deleted: true }
```

#### 7. 下载文件
```
GET /api/files/download?path=/file.txt
返回: 文件内容（二进制）
```

#### 8. 获取统计信息
```
GET /api/files/stats?path=/
返回: { path, name, type, size, modified, created }
```

#### 9. 监听文件变化 (SSE)
```
GET /api/files/watch
返回: 事件流，当文件变化时推送 { event, path, timestamp }
```

## 技术栈

### 前端
- **Vue 3** - 渐进式 JavaScript 框架
- **Vite** - 下一代前端工具链
- **Axios** - HTTP 客户端库

### 后端
- **Express** - Node.js Web 框架
- **Multer** - 文件上传中间件
- **Chokidar** - 文件系统监听库
- **CORS** - 跨域资源共享

### 打包
- **Electron** - 跨平台桌面应用框架
- **Electron Builder** - Electron 应用打包工具

## 常见问题

### Q: 电脑关机后手机还能访问吗？
**A:** 不能。这是设计特性，所有文件和服务都运行在电脑上。

### Q: 支持多少个设备同时访问？
**A:** 理论上支持局域网内任意数量的设备，但取决于您的网络和电脑性能。建议同时 2-5 个设备。

### Q: 文件会上传到云端吗？
**A:** 不会。所有文件都存储在电脑本地，完全离线，更安全。

### Q: 如何更改共享文件夹位置？
**A:** 电脑端菜单 "文件" → "选择共享文件夹"，或修改 `package.json` 中的默认路径。

### Q: 支持哪些文件格式编辑？
**A:** 支持所有文本文件：`.txt`, `.md`, `.json`, `.js`, `.ts`, `.html`, `.css`, `.py`, `.java` 等。

### Q: 如何设置开机自动启动？
**A:** Windows 用户可以将快捷方式放到 `C:\ProgramData\Microsoft\Windows\Start Menu\Programs\Startup`。

## 开发协议

本项目采用 MIT 许可证。任何个人或组织都可以自由使用、修改和分发。

## 功能规划

- [ ] 文件压缩/解压
- [ ] 图片预览和批量处理
- [ ] 代码语法高亮编辑
- [ ] Markdown 实时预览
- [ ] 用户认证和权限管理
- [ ] 文件版本历史
- [ ] 云端备份选项
- [ ] 移动应用（React Native/Flutter）
- [ ] 第三方同步服务集成

## 致谢

感谢所有开源库的贡献者，使这个项目得以实现。

## 支持

如有问题或建议，欢迎提交 Issue 或 Pull Request。

---

**最后修改**: 2026-03-24
**版本**: 1.0.0
