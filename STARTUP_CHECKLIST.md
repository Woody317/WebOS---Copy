# 项目启动前清单

在启动 WebOS Share 项目开发前，请按照以下清单进行检查：

## ✅ 环境检查

### 必需工具
- [ ] Node.js 14+ 已安装
  ```bash
  node -v  # 应该显示 v14.0.0 或更高
  ```
- [ ] npm 已安装
  ```bash
  npm -v   # 应该显示 6.0.0 或更高
  ```
- [ ] Git 已安装（可选，用于版本控制）
  ```bash
  git -v
  ```

### 编辑器建议
- [ ] 推荐 Visual Studio Code
  - 扩展: Vue - Official
  - 扩展: Prettier - Code formatter
  - 扩展: ESLint

## ✅ 项目初始化

### 第一次运行
```bash
# 进入项目目录
cd WebOS

# 安装依赖（首次需要，可能需要 5-10 分钟）
npm install

# 验证安装成功
npm -v
node_modules/.bin/vite --version
```

### 快速启动
```bash
# Windows: 双击 run.bat
# macOS/Linux: 运行 ./run.sh

# 或者手动启动
npm run dev:full
```

## ✅ 文件结构验证

确保以下文件/文件夹存在：

```
WebOS/
├── src/
│   ├── main.js
│   ├── App.vue
│   ├── api/
│   │   └── client.js
│   ├── components/
│   │   ├── FileExplorer.vue
│   │   ├── FileEditor.vue
│   │   └── Settings.vue
│   └── assets/
│       └── styles.css
|
├── server/
│   ├── index.js
│   ├── routes/
│   │   └── files.js
│   └── lib/
│       └── fileManager.js
│
├── index.html
├── package.json
├── vite.config.js
├── electron-main.js
├── preload.js
├── electron-builder.json
│
├── run.bat
├── run.sh
│
├── README.md
├── QUICKSTART.md
├── DEVELOPMENT.md
├── CONTRIBUTING.md
├── COMPLETION_REPORT.md
├── LICENSE
├── .gitignore
├── .npmrc
└── .env.example
```

## ✅ 常见问题排查

### 问题 1: npm install 失败
**解决方案**：
```bash
# 清除 npm 缓存
npm cache clean --force

# 删除 node_modules 和 package-lock.json
rm -rf node_modules package-lock.json

# 重新安装
npm install
```

### 问题 2: 端口 5173 或 3000 被占用
**检查占用的进程**：
```bash
# Windows - 查看端口占用
netstat -ano | findstr :5173

# macOS/Linux - 查看端口占用
lsof -i :5173
```

**解决方案**：
- 关闭占用的程序
- 或修改 vite.config.js 中的端口

### 问题 3: 前端无法连接到后端
**检查清单**：
- [ ] 后端服务是否运行（检查 http://localhost:3000）
- [ ] 防火墙是否阻止
- [ ] 代理配置是否正确（vite.config.js）

## ✅ 首次运行测试

### 前端测试
```bash
# 1. 访问 http://localhost:5173
# 2. 应该看到主界面，包括：
#    - 文件浏览器
#    - 左侧菜单
#    - 顶部导航栏
```

### 后端测试
```bash
# 1. 访问 http://localhost:3000
# 2. 应该被重定向到前端

# 3. 测试 API
curl http://localhost:3000/api/server-info
# 返回: {"ip": "...", "port": 3000, "hostname": "..."}
```

### 文件操作测试
```bash
# 1. 上传一个文件
#    - 点击上传区域或拖拽文件

# 2. 验证文件出现在列表

# 3. 下载文件
#    - 点击下载按钮

# 4. 编辑文本文件
#    - 双击 .txt 文件
#    - 进行编辑
#    - 按 Ctrl+S 保存
```

## ✅ 手机访问测试

```bash
# 1. 电脑和手机连接到同一个 WiFi
# 2. 记下电脑 IP（显示在应用顶部）
# 3. 在手机浏览器输入：http://192.168.x.x:3000
# 4. 验证可以访问和操作
```

## ✅ 开发工作流准备

### VS Code 设置
1. 打开项目文件夹
2. 安装推荐的扩展
3. 打开集成终端

### 推荐的工作方式
- 左侧：编辑器
- 右下：集成终端（运行 npm run dev:full）
- 左下：浏览器 (http://localhost:5173)
- 右下：另一个浏览器标签页 (http://localhost:3000/api/...)

### 快捷键配置（可选）
在 `.vscode/settings.json` 中添加：
```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "[vue]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  }
}
```

## ✅ 打包前准备

### 构建前检查
```bash
# 清理旧构建
rm -rf dist/

# 运行生产构建
npm run build

# 验证输出
ls -la dist/
```

### 打包成 EXE
```bash
# 完整的打包流程
npm run build:exe

# 验证生成的文件
ls -la dist/
# 应该看到 WebOS Share Setup 1.0.0.exe
```

## ✅ 性能检查

### 前端性能
```bash
npm run build

# 检查输出大小
du -h dist/
```

### 后端性能
- 收集 API 响应时间
- 监控内存使用
- 检查文件操作延迟

## ✅ 文档检查

确保所有文档存在且最新：

- [ ] README.md - 项目概览
- [ ] QUICKSTART.md - 快速开始
- [ ] DEVELOPMENT.md - 开发指南
- [ ] CONTRIBUTING.md - 贡献指南
- [ ] COMPLETION_REPORT.md - 项目完成情况
- [ ] LICENSE - MIT 许可证

## 🔧 故障排除脚本

如果遇到问题，可以运行以下脚本来重置项目：

```bash
# 完全重置项目
npm cache clean --force
rm -rf dist/
rm -rf node_modules/
rm package-lock.json
npm install
```

## 📋 启动命令速查表

| 操作 | 命令 |
|------|------|
| 安装依赖 | `npm install` |
| 启动开发 | `npm run dev:full` |
| 构建文件 | `npm run build` |
| 打包 EXE | `npm run build:exe` |
| 测试 Electron | `npm run electron-dev` |
| 清理缓存 | `npm cache clean --force` |

## 🎯 下一步

完成以上检查后，您可以：

1. **开发** → 修改代码并实时预览
2. **测试** → 在各个浏览器/设备上测试
3. **打包** → 生成 EXE 文件
4. **分享** → 分享给他人使用

## 📞 需要帮助？

- 查看 [README.md](./README.md)
- 查看 [DEVELOPMENT.md](./DEVELOPMENT.md)
- 检查浏览器开发者工具 (F12)
- 查看终端错误输出

---

**最后检查**: 2026-03-24
**预计耗时**: 5-10 分钟（包括 npm install）
**状态**: ✅ 准备就绪

**祝您使用愉快！** 🚀
