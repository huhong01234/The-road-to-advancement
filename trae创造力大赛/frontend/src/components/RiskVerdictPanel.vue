<script setup>
import RiskBadge from './RiskBadge.vue';

const props = defineProps({
  risk: { type: Object, default: null } // { level, tags, reason, advice }
});

const LEVEL_TEXT = { red: '高危', yellow: '存疑', green: '可信' };
</script>

<template>
  <!-- Risk Verdict Panel 风险判读区：等级 → 标签 → 理由 → 建议 → 免责声明 -->
  <section v-if="risk" class="verdict card" :data-level="risk.level">
    <header class="verdict-head">
      <span class="verdict-title">AI 风险体检</span>
      <RiskBadge :level="risk.level" />
    </header>
    <p class="verdict-level">{{ LEVEL_TEXT[risk.level] || '可信' }}</p>
    <div class="risk-tags" v-if="risk.tags && risk.tags.length">
      <span v-for="tag in risk.tags.slice(0, 3)" :key="tag" class="risk-tag" :data-level="risk.level">{{ tag }}</span>
    </div>
    <p class="verdict-reason">{{ risk.reason }}</p>
    <p class="verdict-advice">{{ risk.advice }}</p>
    <p class="verdict-disclaimer">AI 结论为辅助参考，不构成法律意见</p>
  </section>
</template>

<style scoped>
.verdict {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-radius: 8px;
}
.verdict[data-level='red'] { background: var(--risk-red-bg); border-color: var(--risk-red); }
.verdict[data-level='yellow'] { background: var(--risk-yellow-bg); border-color: var(--risk-yellow); }
.verdict[data-level='green'] { background: var(--risk-green-bg); border-color: var(--risk-green); }

.verdict-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.verdict-title { font-size: 12px; font-weight: 600; color: var(--text-secondary); }
.verdict-level {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
}
.verdict[data-level='red'] .verdict-level { color: var(--risk-red-text); }
.verdict[data-level='yellow'] .verdict-level { color: var(--risk-yellow-text); }
.verdict[data-level='green'] .verdict-level { color: var(--risk-green-text); }

.verdict-reason { font-size: 15px; font-weight: 500; line-height: 1.6; }
.verdict-advice { font-size: 14px; font-weight: 600; }
.verdict[data-level='red'] .verdict-advice { color: var(--risk-red-text); }
.verdict[data-level='yellow'] .verdict-advice { color: var(--risk-yellow-text); }
.verdict[data-level='green'] .verdict-advice { color: var(--risk-green-text); }
.verdict-disclaimer { font-size: 12px; color: var(--text-muted); }
</style>
