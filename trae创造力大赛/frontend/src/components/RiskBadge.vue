<script setup>
import { computed } from 'vue';
import { ShieldCheck, AlertCircle, AlertTriangle } from 'lucide-vue-next';

const props = defineProps({ level: { type: String, required: true } });

const META = {
  green: { text: '可信', icon: ShieldCheck },
  yellow: { text: '存疑', icon: AlertCircle },
  red: { text: '高危', icon: AlertTriangle }
};
const meta = computed(() => META[props.level] || META.green);
</script>

<template>
  <!-- 风险徽标：图标 + 文字（新稿 24px / 圆角 8 / 字重 500） -->
  <span class="badge" :data-level="level">
    <component :is="meta.icon" :size="14" :stroke-width="1.8" />
    <span>{{ meta.text }}</span>
  </span>
</template>

<style scoped>
.badge {
  height: 24px;
  width: max-content;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
}
.badge[data-level='red'] { background: var(--risk-red-bg); border-color: var(--risk-red-border); color: var(--risk-red-text); }
.badge[data-level='yellow'] { background: var(--risk-yellow-bg); border-color: var(--risk-yellow-border); color: var(--risk-yellow-text); }
.badge[data-level='green'] { background: var(--risk-green-bg); border-color: var(--risk-green-border); color: var(--risk-green-text); }
</style>
