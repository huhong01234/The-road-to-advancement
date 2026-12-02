<script setup>
import RiskBadge from './RiskBadge.vue';

defineProps({
  risk: { type: Object, default: null },
  title: { type: String, default: 'AI 风险体检' }
});

const LEVEL_TEXT = { red: '高危', yellow: '存疑', green: '可信' };
</script>

<template>
  <!-- Risk Verdict Panel：标题+徽标 → 等级 → 理由 → 标签 → 建议 → 免责声明 -->
  <section v-if="risk" class="verdict" :data-level="risk.level">
    <div class="verdict-head">
      <strong>{{ title }}</strong>
      <RiskBadge :level="risk.level" />
    </div>
    <div class="verdict-level">{{ LEVEL_TEXT[risk.level] || '可信' }}</div>
    <p class="verdict-copy">{{ risk.reason }}</p>
    <div v-if="risk.tags && risk.tags.length" class="verdict-tags">
      <span v-for="tag in risk.tags.slice(0, 4)" :key="tag" class="tag">{{ tag }}</span>
    </div>
    <p class="verdict-action">建议：{{ risk.advice }}</p>
    <p class="disclaimer">AI 结论为辅助参考，不构成法律意见</p>
  </section>
</template>

<style scoped>
.verdict {
  padding: 12px;
  border: 1px solid var(--risk-green);
  border-radius: 12px;
  background: var(--risk-green-bg);
}
.verdict[data-level='red'] { border-color: var(--risk-red); background: var(--risk-red-bg); }
.verdict[data-level='yellow'] { border-color: var(--risk-yellow); background: var(--risk-yellow-bg); }

.verdict-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.verdict-head strong { font-size: 16px; line-height: 1.4; font-weight: 600; }

.verdict-level { margin: 5px 0; font-size: 20px; line-height: 1.2; font-weight: 700; color: var(--risk-green-text); }
.verdict[data-level='red'] .verdict-level { color: var(--risk-red-text); }
.verdict[data-level='yellow'] .verdict-level { color: var(--risk-yellow-text); }

.verdict-copy { margin: 0; color: var(--text-primary); font-size: 15px; line-height: 1.5; }
.verdict-tags { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 8px; }

.verdict-action { margin: 8px 0 0; font-size: 14px; line-height: 1.4; font-weight: 600; color: var(--risk-green-text); }
.verdict[data-level='red'] .verdict-action { color: var(--risk-red-text); }
.verdict[data-level='yellow'] .verdict-action { color: var(--risk-yellow-text); }

.disclaimer {
  margin: 8px 0 0;
  padding-top: 7px;
  border-top: 1px solid rgba(23, 26, 22, .12);
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.5;
}
</style>
