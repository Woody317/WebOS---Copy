<template>
  <section class="checklist-app" :class="themeClass">
    <header class="checklist-header">
      <div class="header-main">
        <span class="header-eyebrow">FLIGHT STYLE</span>
        <h2 class="header-title">Checklist</h2>
      </div>
      <label class="reset-toggle" title="开启后，下次打开应用会自动取消已勾选条目">
        <input
          type="checkbox"
          :checked="state.settings.resetCheckedOnOpen"
          @change="updateResetSetting"
        >
        <span>下次打开时取消已勾选</span>
      </label>
    </header>

    <div class="checklist-layout">
      <aside class="file-pane">
        <div class="file-pane-head">
          <h3>文件列表</h3>
          <span>{{ state.files.length }} 个</span>
        </div>

        <div class="new-file-row">
          <input
            v-model.trim="newFileName"
            type="text"
            class="text-input"
            placeholder="新建文件名"
            @keydown.enter.prevent="createFile"
          >
          <button class="btn-primary" type="button" @click="createFile">新建</button>
        </div>

        <ul class="file-list">
          <li
            v-for="file in state.files"
            :key="file.id"
            class="file-item"
            :class="{ active: file.id === state.activeFileId }"
          >
            <button class="file-select" type="button" @click="selectFile(file.id)">
              <template v-if="renamingFileId !== file.id">
                <span class="file-name" @dblclick.stop="beginRenameFile(file)">{{ file.name }}</span>
              </template>
              <input
                v-else
                v-model="renameDraft"
                class="rename-input"
                type="text"
                @click.stop
                @keydown.enter.prevent="commitRenameFile(file)"
                @keydown.esc.prevent="cancelRenameFile"
                @blur="commitRenameFile(file)"
              >
              <span class="file-meta">{{ file.items.length }} 条</span>
            </button>
            <button class="btn-ghost" type="button" @click.stop="beginRenameFile(file)">重命名</button>
          </li>
        </ul>
      </aside>

      <section v-if="activeFile" class="editor-pane">
        <div class="editor-head">
          <h3>{{ activeFile.name }}</h3>
          <span class="editor-meta">{{ completedCount }} / {{ activeFile.items.length }} 已完成</span>
        </div>

        <div class="new-item-row">
          <input
            v-model.trim="newItemText"
            type="text"
            class="text-input"
            placeholder="添加检查条目"
            @keydown.enter.prevent="addItem"
          >
          <button class="btn-primary" type="button" @click="addItem">添加条目</button>
        </div>

        <ul v-if="activeFile.items.length" class="item-list">
          <li
            v-for="item in activeFile.items"
            :key="item.id"
            class="item-row"
            :class="{ done: item.checked }"
          >
            <label class="item-check">
              <input type="checkbox" :checked="item.checked" @change="toggleItem(item)">
              <span class="check-dot"></span>
            </label>

            <input
              class="item-input"
              :class="{ done: item.checked }"
              :value="item.text"
              @input="updateItemText(item, $event.target.value)"
              @blur="commitItemEdit(item)"
              @keydown.enter.prevent="commitItemEdit(item, $event)"
            >

            <button class="btn-danger" type="button" @click="removeItem(item.id)">删除</button>
          </li>
        </ul>

        <div v-else class="empty-state">
          还没有条目，先添加第一条检查项。
        </div>
      </section>
    </div>
  </section>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useTheme } from '../api/theme.js'

const STORAGE_KEY = 'webos_checklist_state_v1'

const makeId = (prefix = 'ck') =>
  `${prefix}-${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 6)}`

const nowIso = () => new Date().toISOString()

const createChecklistFile = (name = '检查单 1') => ({
  id: makeId('file'),
  name,
  items: [],
  createdAt: nowIso(),
  updatedAt: nowIso()
})

const createDefaultState = () => {
  const file = createChecklistFile('检查单 1')
  return {
    version: 1,
    settings: {
      resetCheckedOnOpen: false
    },
    files: [file],
    activeFileId: file.id
  }
}

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const normalizeState = (raw) => {
  const fallback = createDefaultState()
  if (!isPlainObject(raw)) return fallback

  const files = Array.isArray(raw.files)
    ? raw.files
      .filter((file) => isPlainObject(file))
      .map((file, fileIndex) => {
        const name = typeof file.name === 'string' && file.name.trim()
          ? file.name.trim()
          : `检查单 ${fileIndex + 1}`

        const items = Array.isArray(file.items)
          ? file.items
            .filter((item) => isPlainObject(item))
            .map((item, itemIndex) => ({
              id: item.id || makeId(`item-${fileIndex}-${itemIndex}`),
              text: typeof item.text === 'string' && item.text.trim() ? item.text : '未命名条目',
              checked: !!item.checked,
              createdAt: item.createdAt || nowIso(),
              updatedAt: item.updatedAt || nowIso()
            }))
          : []

        return {
          id: file.id || makeId('file'),
          name,
          items,
          createdAt: file.createdAt || nowIso(),
          updatedAt: file.updatedAt || nowIso()
        }
      })
    : []

  const safeFiles = files.length > 0 ? files : fallback.files
  const hasActive = safeFiles.some((file) => file.id === raw.activeFileId)

  return {
    version: 1,
    settings: {
      resetCheckedOnOpen: !!raw?.settings?.resetCheckedOnOpen
    },
    files: safeFiles,
    activeFileId: hasActive ? raw.activeFileId : safeFiles[0].id
  }
}

const loadState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultState()
    return normalizeState(JSON.parse(raw))
  } catch (error) {
    return createDefaultState()
  }
}

const state = reactive(loadState())
const newFileName = ref('')
const newItemText = ref('')
const renamingFileId = ref(null)
const renameDraft = ref('')

const { theme } = useTheme()
const themeClass = computed(() => (theme.value === 'light' ? 'theme-light' : 'theme-dark'))

const persistState = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

const clearCheckedItemsIfNeeded = () => {
  if (!state.settings.resetCheckedOnOpen) return

  let changed = false
  state.files.forEach((file) => {
    file.items.forEach((item) => {
      if (!item.checked) return
      item.checked = false
      item.updatedAt = nowIso()
      changed = true
    })
  })

  if (changed) {
    persistState()
  }
}

clearCheckedItemsIfNeeded()

const activeFile = computed(() => state.files.find((file) => file.id === state.activeFileId) || state.files[0] || null)

const completedCount = computed(() => {
  if (!activeFile.value) return 0
  return activeFile.value.items.filter((item) => item.checked).length
})

const selectFile = (fileId) => {
  state.activeFileId = fileId
  renamingFileId.value = null
  renameDraft.value = ''
  persistState()
}

const createFileName = () => {
  const custom = newFileName.value.trim()
  if (custom) return custom
  return `检查单 ${state.files.length + 1}`
}

const createFile = () => {
  const file = createChecklistFile(createFileName())
  state.files.push(file)
  state.activeFileId = file.id
  newFileName.value = ''
  persistState()
}

const beginRenameFile = (file) => {
  renamingFileId.value = file.id
  renameDraft.value = file.name
}

const cancelRenameFile = () => {
  renamingFileId.value = null
  renameDraft.value = ''
}

const commitRenameFile = (file) => {
  if (renamingFileId.value !== file.id) return
  const nextName = renameDraft.value.trim() || file.name
  if (nextName !== file.name) {
    file.name = nextName
    file.updatedAt = nowIso()
    persistState()
  }
  cancelRenameFile()
}

const updateResetSetting = (event) => {
  state.settings.resetCheckedOnOpen = !!event.target?.checked
  persistState()
}

const addItem = () => {
  const file = activeFile.value
  const text = newItemText.value.trim()
  if (!file || !text) return

  file.items.push({
    id: makeId('item'),
    text,
    checked: false,
    createdAt: nowIso(),
    updatedAt: nowIso()
  })
  file.updatedAt = nowIso()
  newItemText.value = ''
  persistState()
}

const toggleItem = (item) => {
  item.checked = !item.checked
  item.updatedAt = nowIso()
  if (activeFile.value) {
    activeFile.value.updatedAt = nowIso()
  }
  persistState()
}

const updateItemText = (item, value) => {
  item.text = value
}

const commitItemEdit = (item, event) => {
  const normalized = (item.text || '').trim() || '未命名条目'
  item.text = normalized
  item.updatedAt = nowIso()
  if (activeFile.value) {
    activeFile.value.updatedAt = nowIso()
  }
  if (event?.target instanceof HTMLElement) {
    event.target.blur()
  }
  persistState()
}

const removeItem = (itemId) => {
  const file = activeFile.value
  if (!file) return67
  .

  file.items = file.items.filter((item) => item.id !== itemId)
  file.updatedAt = nowIso()
  persistState()
}
</script>

<style scoped>
.checklist-app {
  --cl-bg: linear-gradient(160deg, rgba(9, 17, 30, 0.95), rgba(13, 26, 48, 0.88));
  --cl-pane-bg: rgba(13, 22, 38, 0.82);
  --cl-pane-border: rgba(164, 204, 255, 0.25);
  --cl-text: #e8f3ff;
  --cl-muted: rgba(215, 232, 255, 0.7);
  --cl-input-bg: rgba(9, 16, 28, 0.88);
  --cl-input-border: rgba(137, 180, 255, 0.28);
  --cl-primary: #3b9bff;
  --cl-primary-hover: #5aafff;
  --cl-danger: #d45a5a;

  width: 100%;
  height: 100%;
  border-radius: 12px;
  border: 1px solid rgba(173, 213, 255, 0.2);
  background: var(--cl-bg);
  color: var(--cl-text);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
}

.checklist-app.theme-light {
  --cl-bg: linear-gradient(160deg, rgba(246, 250, 255, 0.97), rgba(235, 244, 255, 0.95));
  --cl-pane-bg: rgba(255, 255, 255, 0.88);
  --cl-pane-border: rgba(16, 33, 61, 0.14);
  --cl-text: #1a2b42;
  --cl-muted: rgba(36, 53, 79, 0.72);
  --cl-input-bg: rgba(255, 255, 255, 0.96);
  --cl-input-border: rgba(67, 111, 177, 0.22);
  --cl-primary: #2d7eea;
  --cl-primary-hover: #1e6ed8;
  --cl-danger: #b44444;
}

.checklist-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border: 1px solid var(--cl-pane-border);
  background: var(--cl-pane-bg);
  border-radius: 10px;
  padding: 10px 12px;
}

.header-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.header-eyebrow {
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--cl-muted);
}

.header-title {
  margin: 0;
  font-size: 22px;
  letter-spacing: 0.04em;
}

.reset-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--cl-muted);
}

.checklist-layout {
  min-height: 0;
  flex: 1;
  display: grid;
  grid-template-columns: minmax(240px, 300px) 1fr;
  gap: 12px;
}

.file-pane,
.editor-pane {
  border: 1px solid var(--cl-pane-border);
  background: var(--cl-pane-bg);
  border-radius: 12px;
  min-height: 0;
}

.file-pane {
  display: flex;
  flex-direction: column;
  padding: 10px;
  gap: 10px;
}

.file-pane-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: var(--cl-muted);
}

.file-pane-head h3 {
  margin: 0;
  font-size: 15px;
  color: var(--cl-text);
}

.new-file-row,
.new-item-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
}

.text-input,
.rename-input,
.item-input {
  width: 100%;
  border: 1px solid var(--cl-input-border);
  background: var(--cl-input-bg);
  color: var(--cl-text);
  border-radius: 8px;
  min-height: 34px;
  padding: 0 10px;
  outline: none;
}

.text-input:focus,
.rename-input:focus,
.item-input:focus {
  border-color: color-mix(in srgb, var(--cl-primary) 60%, transparent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--cl-primary) 25%, transparent);
}

.file-list,
.item-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.file-list {
  min-height: 0;
  flex: 1;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.file-item {
  display: flex;
  gap: 6px;
  padding: 6px;
  border: 1px solid transparent;
  border-radius: 10px;
}

.file-item.active {
  border-color: color-mix(in srgb, var(--cl-primary) 45%, transparent);
  background: color-mix(in srgb, var(--cl-primary) 14%, transparent);
}

.file-select {
  border: none;
  background: transparent;
  color: inherit;
  flex: 1;
  min-width: 0;
  text-align: left;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.file-name {
  font-size: 14px;
  color: var(--cl-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.file-meta {
  font-size: 11px;
  color: var(--cl-muted);
}

.rename-input {
  min-height: 30px;
}

.editor-pane {
  display: flex;
  flex-direction: column;
  padding: 12px;
  gap: 10px;
}

.editor-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.editor-head h3 {
  margin: 0;
  font-size: 18px;
}

.editor-meta {
  font-size: 12px;
  color: var(--cl-muted);
}

.item-list {
  min-height: 0;
  flex: 1;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.item-row {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 8px;
  align-items: center;
  border: 1px solid var(--cl-input-border);
  background: var(--cl-input-bg);
  border-radius: 10px;
  padding: 6px 8px;
}

.item-row.done {
  opacity: 0.9;
}

.item-check {
  position: relative;
  width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
}

.item-check input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.check-dot {
  width: 16px;
  height: 16px;
  border-radius: 5px;
  border: 1px solid var(--cl-input-border);
  background: rgba(255, 255, 255, 0.05);
  transition: all 0.2s ease;
}

.item-check input:checked + .check-dot {
  background: var(--cl-primary);
  border-color: var(--cl-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--cl-primary) 24%, transparent);
}

.item-input {
  min-height: 36px;
}

.item-input.done {
  text-decoration: line-through;
  color: var(--cl-muted);
}

.empty-state {
  min-height: 0;
  flex: 1;
  display: grid;
  place-items: center;
  border: 1px dashed var(--cl-input-border);
  border-radius: 10px;
  color: var(--cl-muted);
  font-size: 13px;
}

.btn-primary,
.btn-ghost,
.btn-danger {
  border-radius: 8px;
  border: 1px solid transparent;
  min-height: 32px;
  padding: 0 10px;
  cursor: pointer;
  transition: filter 0.2s ease;
}

.btn-primary {
  background: var(--cl-primary);
  color: #ffffff;
}

.btn-ghost {
  background: rgba(255, 255, 255, 0.06);
  border-color: var(--cl-input-border);
  color: var(--cl-text);
}

.btn-danger {
  background: transparent;
  border-color: color-mix(in srgb, var(--cl-danger) 45%, transparent);
  color: var(--cl-danger);
}

.btn-primary:hover,
.btn-ghost:hover,
.btn-danger:hover {
  filter: brightness(1.08);
}

@media (max-width: 900px) {
  .checklist-layout {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(220px, 32%) 1fr;
  }
}

@media (max-width: 680px) {
  .checklist-app {
    padding: 10px;
  }

  .checklist-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .new-file-row,
  .new-item-row {
    grid-template-columns: 1fr;
  }

  .btn-primary,
  .btn-ghost,
  .btn-danger {
    width: 100%;
  }

  .item-row {
    grid-template-columns: auto 1fr;
  }

  .btn-danger {
    grid-column: 1 / -1;
  }
}
</style>
