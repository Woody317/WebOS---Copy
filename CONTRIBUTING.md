# 贡献指南

感谢您对 WebOS Share 的关注！我们欢迎任何形式的贡献。

## 贡献方式

### 1. 报告 Bug

如果您发现 Bug，请：
1. 检查是否已有相同的 Issue
2. 提供详细的重现步骤
3. 包含系统和 Node.js 版本信息
4. 附加任何错误日志或截图

**示例格式：**
```
标题: [BUG] 文件上传失败

系统: Windows 10
Node.js 版本: 16.0.0

重现步骤:
1. 打开文件浏览器
2. 上传大于 100MB 的文件
3. 观察...

期望: 文件上传成功
实际: 上传超时

错误日志: ...
```

### 2. 功能请求

想要新功能？请：
1. 清晰地描述功能
2. 解释为什么需要这个功能
3. 提供使用场景

**示例：**
```
标题: [FEATURE] 添加文件搜索功能

描述: 当前需要手动浏览找文件，建议添加全局搜索功能

使用场景: 共享文件夹有很多文件时，快速查找特定文件

实现思路: 在顶部添加搜索框，支持文件名和内容搜索
```

### 3. 提交代码

#### 准备工作

1. Fork 项目
2. Clone 到本地
3. 安装依赖：`npm install`
4. 创建特性分支：`git checkout -b feature/XXX`

#### 开发规范

- **编码风格**
  - 使用 ES6+ 语法
  - 代码缩进 2 个空格
  - 使用有意义的变量名
  - 为复杂逻辑添加注释

- **文件组织**
  - 新组件放在 `src/components/`
  - 新 API 路由放在 `server/routes/`
  - 新工具函数放在 `server/lib/`

- **命名规范**
  - 组件: PascalCase (e.g., `FileUpload.vue`)
  - 函数/变量: camelCase (e.g., `uploadFile`)
  - 常量: CONSTANT_CASE (e.g., `MAX_FILE_SIZE`)

#### 提交要求

- 编写清晰的提交信息
- 遵循 Git 提交规范

**提交信息格式：**
```
feat: 添加文件搜索功能
- 支持文件名搜索
- 支持内容搜索（文本文件）
- 搜索结果实时更新

fixes #123
```

**提交类型：**
- `feat`: 新功能
- `fix`: Bug 修复
- `docs`: 文档更新
- `refactor`: 代码重构
- `perf`: 性能优化
- `test`: 测试相关

#### 测试

在提交前，请：
1. 测试新功能
2. 确保现有功能可用
3. 在多个浏览器/设备上测试

```bash
# 运行开发服务器测试
npm run dev:full

# 在不同设备上测试
# - 电脑浏览器
# - 手机浏览器
# - 平板设备
```

#### 性能检查

- 前端：使用浏览器开发者工具的性能分析
- 后端：检查 API 响应时间

```bash
# 构建生产版本检查大小
npm run build
```

### 4. Pull Request

1. **基础信息**
   - 清晰的 PR 标题
   - 详细的描述
   - 关联相关的 Issue

2. **PR 模板**
```markdown
## 描述
[简要说明这个 PR 做了什么]

## 类型
- [ ] 新功能
- [ ] Bug 修复
- [ ] 文档更新
- [ ] 其他

## 测试
- [ ] 在本地测试过
- [ ] 在不同浏览器测试过
- [ ] 在移动设备测试过

## 相关 Issue
Fixes #123

## 更改清单
- [ ] 更新了文档
- [ ] 添加了必要的注释
- [ ] 没有破坏现有功能
```

3. **Review 过程**
   - 至少两个维护者的批准
   - 通过所有自动化检查
   - 遵循项目编码规范

### 5. 文档贡献

改进文档同样重要：
- 发现错别字或不清楚的说明，欢迎修正
- 创建新的教程或指南
- 翻译文档

## 开发工作流

```bash
# 1. 创建分支
git checkout -b feature/my-feature

# 2. 进行开发
npm run dev:full

# 3. 提交代码
git add .
git commit -m "feat: add my feature"

# 4. 推送到 Fork
git push origin feature/my-feature

# 5. 在 GitHub 创建 Pull Request
```

## 项目结构导引

```
WebOS/
├── src/                    # 前端代码
│   ├── components/         # Vue 组件
│   ├── api/               # API 客户端
│   └── assets/            # 样式和资源
├── server/                # 后端代码
│   ├── routes/            # API 路由
│   └── lib/               # 工具库
├── docs/                  # 文档
└── README.md              # 项目说明
```

## 常见贡献场景

### 场景 1: 修复一个 Bug

```bash
# 1. 根据 Issue 编号创建分支
git checkout -b fix/bug-123

# 2. 修复 Bug
# ...编辑代码...

# 3. 测试修复
npm run dev:full

# 4. 提交和推送
git commit -m "fix: resolve issue #123"
git push origin fix/bug-123

# 5. 创建 Pull Request
```

### 场景 2: 实现新功能

```bash
# 1. 创建特性分支
git checkout -b feature/search

# 2. 实现功能
# - 在 src/components 中创建组件
# - 在 server/routes 中添加 API
# - 在 src/api/client.js 中添加客户端方法

# 3. 测试功能
npm run dev:full

# 4. 提交和推送
git commit -m "feat: add file search"
git push origin feature/search

# 5. 创建 Pull Request
```

### 场景 3: 优化性能

```bash
# 1. 创建 refactor 分支
git checkout -b perf/optimize-api

# 2. 优化代码
# ...编辑代码...

# 3. 性能测试
npm run build

# 4. 提交和推送
git commit -m "perf: optimize API response time"
git push origin perf/optimize-api

# 5. 创建 Pull Request
```

## 代码审查清单

在 Review 代码时，检查：

- [ ] 代码符合项目风格
- [ ] 有适当的错误处理
- [ ] 没有硬编码的值
- [ ] 有必要的注释和文档
- [ ] 功能已经过测试
- [ ] 没有不必要的依赖添加
- [ ] 性能没有明显下降
- [ ] 移动端友好

## 许可证

通过提交代码，您同意将其放在 MIT 许可证下。

## 问题排查

如果遇到问题：

1. 检查 [DEVELOPMENT.md](./DEVELOPMENT.md) 开发指南
2. 查看现有的 Issue 和讨论
3. 在本地调试代码
4. 提交 Issue 寻求帮助

## 维护者

项目的主要维护者：
- [@xxxxx] - 总体架构和指导

## 致谢

感谢所有贡献者的支持！🙏

每一个 Issue、PR、建议都帮助我们让 WebOS Share 变得更好。

---

**最后更新**: 2026-03-24
