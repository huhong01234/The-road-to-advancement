<script setup>
import { computed } from 'vue';
import { Bookmark } from 'lucide-vue-next';
import RiskBadge from './RiskBadge.vue';

const props = defineProps({
  job: { type: Object, required: true }
});
const emit = defineEmits(['open', 'favorite', 'apply', 'report']);

const level = computed(() => props.job.risk?.level || 'green');
const distanceText = computed(() => {
  const d = Number(props.job.distance);
  if (!Number.isFinite(d) || d <= 0) return '远程';
  return `距 ${d}m`;
});

function onCardClick() {
  emit('open', props.job);
}
function toggleFavorite() {
  emit('favorite', props.job);
}
function primaryAction() {
  const j = props.job;
  if (level.value === 'red') emit('report', j);
  else if (level.value === 'yellow') emit('open', j);
  else if (j.applied) emit('open', j);
  else emit('apply', j);
}
</script>

<template>
  <!-- 兼职订单卡：标题/薪资锚点/风险徽标/简介/操作条（规格：UI设计文档 §4.1） -->
  <article class="card job-card">
    <div class="job-main" @click="onCardClick">
      <header class="job-title-row">
        <h3 class="job-title">{{ job.title }}</h3>
        <button
          class="fav-btn"
          :aria-label="job.favorite ? '取消收藏' : '收藏岗位'"
          @click.stop="toggleFavorite"
        >
          <Bookmark :size="20" :stroke-width="2" :fill="job.favorite ? 'currentColor' : 'none'" />
        </button>
      </header>
      <div class="job-salary-row">
        <span class="salary">{{ job.salary }}</span>
        <span class="job-meta time-meta">{{ distanceText }} · {{ job.schedule }}</span>
      </div>
      <div class="job-risk-row">
        <RiskBadge :level="level" />
        <span class="risk-tag" :data-level="level" v-if="job.risk?.tags?.[0]">{{ job.risk.tags[0] }}</span>
        <span class="risk-tag" :data-level="level" v-if="job.risk?.tags?.[1]">{{ job.risk.tags[1] }}</span>
        <span v-if="job.reported" class="report-flag">被举报</span>
      </div>
      <p class="job-desc">{{ job.description }}</p>
    </div>
    <footer class="job-action-row">
      <span class="job-pub text-muted">{{ job.publisher }} · {{ job.location }}</span>
      <button
        v-if="level === 'green'"
        class="btn btn-sm"
        :class="job.applied ? 'btn-secondary applied' : 'btn-primary'"
        @click.stop="primaryAction"
      >
        {{ job.applied ? '已接单' : '立即接单' }}
      </button>
      <button v-else-if="level === 'yellow'" class="btn btn-sm btn-secondary" @click.stop="primaryAction">先核实</button>
      <button v-else class="btn btn-sm btn-danger" @click.stop="primaryAction">举报该岗位</button>
    </footer>
  </article>
</template>

<style scoped>
.job-card { display: flex; flex-direction: column; }
.job-card:hover { border-color: color-mix(in srgb, var(--risk-red) 0%, var(--border-subtle) 100%); }
.job-main { padding: 14px 14px 0; display: flex; flex-direction: column; gap: 8px; cursor: pointer; }

.job-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.job-title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.fav-btn {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  margin: -14px -8px 0 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}
.fav-btn:hover { color: var(--text-primary); }
.fav-btn.on { color: var(--text-primary); }

.job-salary-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.salary { font-size: 17px; font-weight: 700; }
.job-meta { font-size: 12px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.job-risk-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.report-flag {
  font-size: 12px;
  line-height: 1;
  padding: 5px 8px;
  border-radius: 6px;
  background: var(--risk-red-bg);
  color: var(--risk-red-text);
  font-weight: 600;
}

.job-desc {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.job-action-row {
  margin-top: 12px;
  padding: 10px 14px;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.job-pub {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.btn.applied { color: var(--text-secondary); }
</style>
