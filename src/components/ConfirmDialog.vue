<template>
  <Transition name="dialog-fade">
    <div v-if="visible" class="dialog-overlay" @click="handleOverlayClick">
      <Transition name="dialog-scale">
        <div v-if="visible" class="dialog-container" @click.stop>
          <div class="dialog-header">
            <div class="dialog-icon" v-if="currentOptions.icon">{{ currentOptions.icon }}</div>
            <h3 class="dialog-title">{{ currentOptions.title }}</h3>
          </div>
          
          <div class="dialog-body">
            <p class="dialog-message">{{ currentOptions.message }}</p>
          </div>
          
          <div class="dialog-footer">
            <button 
              v-if="currentOptions.showCancel"
              class="dialog-button dialog-button-cancel" 
              @click="handleCancel"
            >
              {{ currentOptions.cancelText }}
            </button>
            <button 
              class="dialog-button dialog-button-confirm" 
              :class="{ 'dialog-button-danger': currentOptions.type === 'danger' }"
              @click="handleConfirm"
            >
              {{ currentOptions.confirmText }}
            </button>
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  title: {
    type: String,
    default: '确认'
  },
  message: {
    type: String,
    default: ''
  },
  confirmText: {
    type: String,
    default: '确认'
  },
  cancelText: {
    type: String,
    default: '取消'
  },
  showCancel: {
    type: Boolean,
    default: true
  },
  type: {
    type: String,
    default: 'default', // 'default' | 'danger'
    validator: (value) => ['default', 'danger'].includes(value)
  },
  icon: {
    type: String,
    default: ''
  }
})

const visible = ref(false)
const currentOptions = ref({
  title: props.title,
  message: props.message,
  confirmText: props.confirmText,
  cancelText: props.cancelText,
  showCancel: props.showCancel,
  type: props.type,
  icon: props.icon
})

let resolvePromise = null

const show = () => {
  visible.value = true
  return new Promise((resolve) => {
    resolvePromise = resolve
  })
}

const hide = () => {
  visible.value = false
}

const updateOptions = (options) => {
  currentOptions.value = { ...currentOptions.value, ...options }
}

const handleConfirm = () => {
  hide()
  if (resolvePromise) {
    resolvePromise(true)
    resolvePromise = null
  }
}

const handleCancel = () => {
  hide()
  if (resolvePromise) {
    resolvePromise(false)
    resolvePromise = null
  }
}

const handleOverlayClick = () => {
  if (currentOptions.value.showCancel) {
    handleCancel()
  }
}

defineExpose({
  show,
  hide,
  updateOptions
})
</script>

<style scoped>
.dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
}

.dialog-container {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(40px);
  -webkit-backdrop-filter: blur(40px);
  border-radius: 16px;
  box-shadow: 
    0 20px 60px rgba(0, 0, 0, 0.3),
    0 0 1px rgba(0, 0, 0, 0.1);
  width: 90%;
  max-width: 400px;
  padding: 24px;
  animation: dialogIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.dialog-icon {
  font-size: 28px;
  line-height: 1;
}

.dialog-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #1d1d1f;
  flex: 1;
}

.dialog-body {
  margin-bottom: 24px;
}

.dialog-message {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: #424245;
}

.dialog-footer {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.dialog-button {
  padding: 10px 24px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  outline: none;
}

.dialog-button-cancel {
  background: rgba(0, 0, 0, 0.06);
  color: #1d1d1f;
}

.dialog-button-cancel:hover {
  background: rgba(0, 0, 0, 0.1);
}

.dialog-button-cancel:active {
  transform: scale(0.96);
}

.dialog-button-confirm {
  background: linear-gradient(135deg, #007aff 0%, #0051d5 100%);
  color: white;
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.3);
}

.dialog-button-confirm:hover {
  box-shadow: 0 4px 12px rgba(0, 122, 255, 0.4);
  transform: translateY(-1px);
}

.dialog-button-confirm:active {
  transform: scale(0.96);
}

.dialog-button-danger {
  background: linear-gradient(135deg, #ff3b30 0%, #d32f2f 100%);
  box-shadow: 0 2px 8px rgba(255, 59, 48, 0.3);
}

.dialog-button-danger:hover {
  box-shadow: 0 4px 12px rgba(255, 59, 48, 0.4);
}

/* 过渡动画 */
.dialog-fade-enter-active,
.dialog-fade-leave-active {
  transition: opacity 0.25s ease;
}

.dialog-fade-enter-from,
.dialog-fade-leave-to {
  opacity: 0;
}

.dialog-scale-enter-active {
  transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.dialog-scale-leave-active {
  transition: all 0.2s ease;
}

.dialog-scale-enter-from {
  opacity: 0;
  transform: scale(0.9) translateY(-20px);
}

.dialog-scale-leave-to {
  opacity: 0;
  transform: scale(0.95);
}

@keyframes dialogIn {
  from {
    opacity: 0;
    transform: scale(0.9) translateY(-20px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* 深色模式适配 */
@media (prefers-color-scheme: dark) {
  .dialog-container {
    background: rgba(30, 30, 30, 0.95);
  }
  
  .dialog-title {
    color: #f5f5f7;
  }
  
  .dialog-message {
    color: #a1a1a6;
  }
  
  .dialog-button-cancel {
    background: rgba(255, 255, 255, 0.1);
    color: #f5f5f7;
  }
  
  .dialog-button-cancel:hover {
    background: rgba(255, 255, 255, 0.15);
  }
}
</style>
