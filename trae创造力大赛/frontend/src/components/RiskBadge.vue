<script setup>
import { computed } from 'vue';
import { AlertTriangle, AlertCircle, ShieldCheck } from 'lucide-vue-next';

const props = defineProps({ level: { type: String, required: true } });

const META = {
  red: { text: '高危', icon: AlertTriangle },
  yellow: { text: '存疑', icon: AlertCircle },
  green: { text: '可信', icon: ShieldCheck }
};
const meta = computed(() => META[props.level] || META.green);
</script>

<template>
  <!-- 风险徽标：图标 + 文字，不以色块为唯一信号 -->
  <span class="risk-badge" :data-level="level">
    <component :is="meta.icon" :size="14" :stroke-width="2" />
    <span>{{ meta.text }}</span>
  </span>
</template>

<style scoped>
.risk-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
}
.risk-badge[data-level='red'] { background: var(--risk-red-bg); color: var(--risk-red-text); }
.risk-badge[data-level='yellow'] { background: var(--risk-yellow-bg); color: var(--risk-yellow-text); }
.risk-badge[data-level='green'] { background: var(--risk-green-bg); color: var(--risk-green-text); }
</style>
