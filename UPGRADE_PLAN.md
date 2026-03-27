# WebOS v2.0 升级计划 - 重大功能扩展

## 🎯 总体目标

将 WebOS 从基础文件共享系统升级为功能完整的个人云系统，具备：
- 🔐 **安全性** - 认证和权限管理
- 🔄 **实时性** - WebSocket 多设备同步
- 👁️ **易用性** - 在线预览，UI 重设计
- 📱 **多设备** - 统一的设备管理
- ⚡ **高级功能** - 搜索、回收站等

---

## 📦 功能模块详解

### 第一阶段：安全和实时通信（优先级：★★★★★）

#### 1.1 认证系统（登录功能）
**目标**：实现基于密码的简单认证

**实现内容**：
- [ ] 后端：密码护理和验证 (bcrypt)
- [ ] 后端：JWT token 生成和验证
- [ ] 前端：登录页面
- [ ] 前端：密码输入和显示/隐藏功能
- [ ] 前端：Token 本地存储
- [ ] API：所有路由添加认证中间件

**文件修改**：
- `server/index.js` - 添加认证中间件
- `server/routes/auth.js` - 新建认证路由
- `server/lib/auth.js` - 密码和 token 管理
- `src/views/LoginPage.vue` - 新建登录页面
- `src/api/client.js` - 添加 token 处理
- `package.json` - 添加 bcryptjs 和 jsonwebtoken

**默认密码**: `Simmy8311`

#### 1.2 二维码快速进入
**目标**：扫码自动登录，普通连接需要手动输入密码

**实现内容**：
- [ ] 后端：生成带 token 的二维码链接
- [ ] 前端：设置页面生成二维码
- [ ] 前端：识别 URL 中的 token 参数
- [ ] 逻辑：有 token 参数则自动登录，否则进入登录页

**文件修改**：
- `src/views/Settings.vue` - 添加二维码生成
- `src/main.js` - URL 参数解析逻辑
- `package.json` - 添加 qrcode.vue 或 html5-qrcode

#### 1.3 WebSocket 实时同步
**目标**：所有连接的设备实时同步文件变化

**实现内容**：
- [ ] 后端：WebSocket 服务器（使用 ws 或 socket.io）
- [ ] 前端：WebSocket 客户端连接
- [ ] 后端：文件事件广播（新建、修改、删除）
- [ ] 前端：接收事件自动刷新列表
- [ ] 后端：设备上线/离线事件

**文件修改**：
- `server/index.js` - WebSocket 服务器
- `server/lib/socketManager.js` - 新建连接管理
- `src/api/websocket.js` - 新建 WebSocket 客户端
- `src/stores/notification.js` - 新建通知管理

**事件类型**：
```
- file:created    - 新建文件
- file:modified   - 文件修改
- file:deleted    - 文件删除
- device:joined   - 设备连接
- device:left     - 设备断开
```

---

### 第二阶段：用户体验增强（优先级：★★★★☆）

#### 2.1 文件在线预览
**目标**：在浏览器中直接预览图片、音视频和 PDF

**实现内容**：
- [ ] 图片预览：.jpg, .png, .gif, .webp, .svg
- [ ] 视频预览：.mp4, .webm, .mov（使用 HTML5 `<video>`）
- [ ] 音频播放：.mp3, .wav, .flac（使用 HTML5 `<audio>`）
- [ ] PDF预览：.pdf（使用 PDF.js 或浏览器原生）
- [ ] 预览页面：全屏模式，支持进度条
- [ ] 预览模式：幻灯片切换（图片）

**文件修改**：
- `src/components/FilePreview.vue` - 新建预览组件
- `src/views/PreviewPage.vue` - 新建预览页面
- `src/utils/previewUtils.js` - 预览辅助函数
- `server/routes/files.js` - 添加媒体 MIME 类型

**依赖**：
- `pdfjs-dist` - PDF 预览

#### 2.2 设备管理列表
**目标**：显示所有连接的设备，提供详细信息

**实现内容**：
- [ ] 后端：跟踪连接设备
- [ ] 前端：设备列表显示
- [ ] 设备信息：设备名、浏览器、IP、连接时间
- [ ] 操作按钮：查看详情、远程操作（未来）
- [ ] 设备状态：在线/离线指示器

**文件修改**：
- `src/components/DeviceList.vue` - 新建设备列表
- `src/components/DeviceDetail.vue` - 新建设备详情
- `server/lib/deviceManager.js` - 新建设备追踪
- `src/stores/devices.js` - 新建设备状态管理

#### 2.3 macOS 风格通知系统
**目标**：在屏幕右上角显示系统通知

**实现内容**：
- [ ] 通知组件：右上角弹窗
- [ ] 通知类型：设备连接、文件操作、错误提示
- [ ] 自动消失：3-5 秒后淡出
- [ ] 通知队列：同时多个通知堆叠

**文件修改**：
- `src/components/NotificationCenter.vue` - 新建通知中心
- `src/stores/notification.js` - 通知状态管理

**通知示例**：
```
✨ 新设备连接: iPad (Safari)
📁 新文件上传: photo.jpg
🗑️ 文件已删除: old-doc.pdf
```

---

### 第三阶段：UI 和交互重设计（优先级：★★★★★）

#### 3.1 Win8.1 磁贴菜单设计
**目标**：主界面使用磁贴风格，适配所有屏幕

**设计思路**：
- 主屏幕是网格磁贴布局
- 每个应用/功能是一个圆角矩形磁贴
- 响应式布局：电脑 4 列，平板 3 列，手机 2 列
- 动画效果：悬停放大，点击涟漪效果

**磁贴列表**：
```
┌─────────────────────────┐
│  📁 文件浏览  │  📝 编辑器  │
├─────────────────────────┤
│  ⚙️ 设置    │  🗑️ 回收站  │
└─────────────────────────┘
```

**文件修改**：
- `src/views/Desktop.vue` - 新建主桌面
- `src/components/TileGrid.vue` - 新建磁贴组件
- `src/styles/tiles.css` - 磁贴样式和动画
- `src/App.vue` - 修改主布局

#### 3.2 Tab 栏系统
**目标**：浏览器风格的多标签页支持

**设计思路**：
- 顶部 Tab 栏显示所有打开的视图
- 每个 Tab 有独立状态（如编辑器编辑位置）
- 支持的 Tab 类型：
  - 桌面（主页）- 不可关闭
  - 文件浏览器 - 可多开
  - 编辑器 - 可多开，显示文件名
  - 设置 - 单例

**文件修改**：
- `src/components/TabBar.vue` - 新建 Tab 栏
- `src/stores/tabs.js` - 新建 Tab 状态管理
- `src/App.vue` - 修改主应用结构
- `src/router/index.js` - 路由配置（可选）

**Tab 状态管理**：
```javascript
{
  id: 'editor-1',
  type: 'editor',
  label: 'photo.jpg',
  icon: '📝',
  active: true,
  state: { filePath: '/photos/photo.jpg' }
}
```

---

### 第四阶段：高级功能（优先级：★★★☆☆）

#### 4.1 文件搜索
**目标**：快速查找文件

**实现内容**：
- [ ] 后端：递归搜索文件名和内容
- [ ] 前端：搜索输入框，实时搜索
- [ ] 搜索范围：当前目录及子目录
- [ ] 搜索类型：文件名、内容（文本文件）
- [ ] 搜索结果：显示路径和预览

**文件修改**：
- `src/components/SearchBox.vue` - 新建搜索框
- `server/routes/files.js` - 添加搜索端点
- `src/api/client.js` - 添加搜索 API

#### 4.2 缩略图显示
**目标**：文件列表中显示缩略图

**实现内容**：
- [ ] 后端：生成缩略图（使用 sharp）
- [ ] 后端：缓存缩略图
- [ ] 前端：图片列表模式
- [ ] 视图切换：列表/网格两种模式

**文件修改**：
- `src/components/FileGrid.vue` - 新建网格视图
- `server/lib/imageThumbnail.js` - 缩略图生成
- `package.json` - 添加 sharp 依赖

#### 4.3 回收站功能
**目标**：删除的文件暂存，可以恢复

**实现内容**：
- [ ] 后端：回收站目录 `.trash/`
- [ ] 逻辑：删除时移至回收站，而非永久删除
- [ ] 功能：查看回收站、恢复文件、永久删除
- [ ] 旧文件清理：30 天后自动删除
- [ ] 前端：回收站管理界面

**文件修改**：
- `src/components/Trash.vue` - 回收站视图
- `server/lib/trash.js` - 回收站管理
- `server/routes/files.js` - 添加回收站端点

---

## 🏗️ 项目结构变化

### 新增文件
```
server/
├── lib/
│   ├── auth.js                 # 认证管理
│   ├── socketManager.js        # WebSocket 连接管理
│   ├── deviceManager.js        # 设备追踪
│   ├── trash.js                # 回收站管理
│   └── imageThumbnail.js       # 缩略图生成
├── routes/
│   ├── auth.js                 # 认证路由
│   └── devices.js              # 设备管理路由
├── middleware/
│   └── auth.js                 # 认证中间件

src/
├── views/
│   ├── LoginPage.vue           # 登录页面
│   ├── Desktop.vue             # 主桌面（磁贴）
│   ├── PreviewPage.vue         # 文件预览页面
│   └── TrashPage.vue           # 回收站页面
├── components/
│   ├── TabBar.vue              # Tab 栏
│   ├── TileGrid.vue            # 磁贴网格
│   ├── FilePreview.vue         # 文件预览
│   ├── DeviceList.vue          # 设备列表
│   ├── DeviceDetail.vue        # 设备详情
│   ├── NotificationCenter.vue  # 通知中心
│   ├── SearchBox.vue           # 搜索框
│   ├── FileGrid.vue            # 网格视图
│   └── Trash.vue               # 回收站
├── api/
│   └── websocket.js            # WebSocket 客户端
├── stores/
│   ├── auth.js                 # 认证状态
│   ├── devices.js              # 设备状态
│   ├── tabs.js                 # Tab 状态
│   └── notification.js         # 通知状态
└── utils/
    ├── previewUtils.js         # 预览工具
    └── deviceDetect.js         # 设备检测
```

---

## 📊 实施时间线

| 阶段 | 任务 | 预计工时 | 优先级 |
|------|------|--------|-------|
| 第一 | 认证系统 | 4-6 小时 | ★★★★★ |
| 第一 | WebSocket 实时同步 | 6-8 小时 | ★★★★★ |
| 第一 | 二维码功能 | 2-3 小时 | ★★★★☆ |
| 第二 | 文件在线预览 | 4-5 小时 | ★★★★☆ |
| 第二 | 设备管理列表 | 3-4 小时 | ★★★★☆ |
| 第二 | 通知系统 | 2-3 小时 | ★★★☆☆ |
| 第三 | UI 重设计（磁贴） | 8-10 小时 | ★★★★★ |
| 第三 | Tab 栏系统 | 6-8 小时 | ★★★★☆ |
| 第四 | 文件搜索 | 3-4 小时 | ★★★☆☆ |
| 第四 | 缩略图 | 4-5 小时 | ★★★☆☆ |
| 第四 | 回收站 | 3-4 小时 | ★★★☆☆ |
| - | **总计** | **45-60 小时** | - |

---

## 🚀 实施策略

### 建议的实施顺序

1. **优先做认证系统** - 其他功能的基础
2. **然后 WebSocket** - 实现实时性的基础
3. **再做 UI 重设计** - 改善使用体验
4. **最后高级功能** - 可选的锦上添花功能

### 分阶段交付

- **v2.0-alpha**：认证 + WebSocket + 通知（核心功能）
- **v2.0-beta**：+ 文件预览 + UI 重设计（用户体验）
- **v2.0-rc**：+ Tab 系统 + 设备管理（完整功能）
- **v2.0**：+ 搜索 + 缩略图 + 回收站（最终版）

---

## 🔧 技术栈补充

### 后端新增依赖
```json
{
  "jsonwebtoken": "^9.1.2",           // JWT token
  "bcryptjs": "^2.4.3",               // 密码加密
  "ws": "^8.13.0",                    // WebSocket
  "sharp": "^0.32.0",                 // 图片处理（缩略图）
  "socket.io": "^4.7.2"               // 可选：WebSocket 替代品
}
```

### 前端新增依赖
```json
{
  "vue": "^3.3.4",                    // 已有
  "pinia": "^2.1.6",                  // 状态管理
  "pdfjs-dist": "^3.11.174",          // PDF 预览
  "qrcode.vue": "^3.3.4"              // 二维码生成
}
```

---

## 📝 开发建议

1. **模块化开发** - 每个功能作为独立模块
2. **版本控制** - 每完成一个功能提交一次
3. **充分测试** - 特别是认证和 WebSocket
4. **文档更新** - 同步更新 README 和使用指南
5. **性能监控** - WebSocket 连接数、内存使用

---

## ✅ 验收标准

- [ ] 所有认证流程正常工作
- [ ] 多设备实时同步工作正常
- [ ] 文件预览支持所有格式
- [ ] UI 在各种屏幕尺寸都好看
- [ ] Tab 系统支持多开和切换
- [ ] 通知系统及时显示
- [ ] 设备管理信息准确
- [ ] 性能可以接受（<200ms 响应）

---

**下一步**：确认实施顺序，我们开始第一阶段的开发！🚀
