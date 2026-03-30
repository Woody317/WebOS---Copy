<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="desktop-context-menu"
      :style="{ left: `${x}px`, top: `${y}px` }"
      @click.stop
    >
      <button class="menu-item" type="button" @click="$emit('select', 'refresh')">
        刷新
      </button>
      <button class="menu-item" type="button" @click="$emit('select', 'change-wallpaper')">
        更换壁纸
      </button>
    </div>
  </Teleport>
</template>

<script setup>
defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  x: {
    type: Number,
    default: 0
  },
  y: {
    type: Number,
    default: 0
  }
})

defineEmits(['select'])
</script>

<style scoped>
.desktop-context-menu {
  position: fixed;
  z-index: 120;
  min-width: 140px;
  padding: 6px;
  border-radius: 8px;
  background: rgba(30, 30, 40, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.menu-item {
  width: 100%;
  border: 0;
  border-radius: 6px;
  padding: 9px 10px;
  text-align: left;
  color: #ffffff;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  transition: background-color 0.2s ease;
}

.menu-item:hover {
  background: rgba(128, 180, 255, 0.24);
}
</style>
