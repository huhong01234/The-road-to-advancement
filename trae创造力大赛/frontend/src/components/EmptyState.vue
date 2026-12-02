<script setup>
defineProps({
  icon: { type: Object, default: null },
  title: { type: String, required: true },
  desc: { type: String, default: '' },
  actionText: { type: String, default: '' }
});
const emit = defineEmits(['action']);
</script>

<template>
  <!-- 空状态：横向卡片（图标框 + 文案 + 可选动作按钮） -->
  <div class="empty">
    <div v-if="icon" class="empty-icon">
      <component :is="icon" :size="24" :stroke-width="1.8" />
    </div>
    <div class="empty-copy">
      <strong>{{ title }}</strong>
      <span v-if="desc">{{ desc }}</span>
    </div>
    <button v-if="actionText" class="btn btn-secondary btn-sm" @click="emit('action')">{{ actionText }}</button>
  </div>
</template>
