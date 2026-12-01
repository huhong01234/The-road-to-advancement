<script setup>
const props = defineProps({
  icon: { type: Object, default: null }, // lucide 图标组件
  title: { type: String, required: true },
  desc: { type: String, default: '' },
  actionText: { type: String, default: '' }
});
const emit = defineEmits(['action']);
</script>

<template>
  <!-- 空状态统一结构（UI设计文档 §4.6） -->
  <div class="empty-state">
    <div class="empty-icon" v-if="icon"><component :is="icon" :size="48" :stroke-width="2" /></div>
    <p class="empty-title">{{ title }}</p>
    <p class="empty-desc" v-if="desc">{{ desc }}</p>
    <button v-if="actionText" class="btn btn-secondary btn-sm" @click="emit('action')">{{ actionText }}</button>
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 48px 16px;
  text-align: center;
}
.empty-icon { color: var(--text-muted); }
.empty-title { font-size: 16px; font-weight: 600; }
.empty-desc { font-size: 14px; color: var(--text-secondary); }
</style>
