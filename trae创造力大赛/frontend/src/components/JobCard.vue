<script setup>
import { computed } from 'vue';
import { Bookmark } from 'lucide-vue-next';
import RiskBadge from './RiskBadge.vue';

const props = defineProps({ job: { type: Object, required: true } });
const emit = defineEmits(['open', 'favorite', 'apply', 'report']);

const level = computed(() => props.job.risk?.level || 'green');
const isOwner = computed(() => Boolean(props.job.isOwner));
const metaText = computed(() => {
  const d = Number(props.job.distance);
  const dist = !Number.isFinite(d) || d <= 0 ? '距离不限' : `距 ${d}m`;
  return `${dist} · ${props.job.schedule}`;
});
const tags = computed(() => (props.job.risk?.tags || []).slice(0, 2));

function onCardClick() { emit('open', props.job); }
function toggleFavorite() { emit('favorite', props.job); }
function primaryAction() {
  const j = props.job;
  if (isOwner.value) return;
  if (level.value === 'red') emit('report', j);
  else if (level.value === 'yellow') emit('open', j);
  else if (j.applied) emit('open', j);
  else emit('apply', j);
}
</script>

<template>
  <!-- 兼职订单卡（新稿：16px 内边距 / 12 圆角 / 18px 薪资 / 44px 动作按钮） -->
  <article class="job-card">
    <div class="job-title-row">
      <h3 class="job-title" @click="onCardClick">{{ job.title }}</h3>
      <button class="bookmark-button" :class="{ selected: job.favorite }" :aria-label="job.favorite ? '取消收藏' : '收藏岗位'" @click.stop="toggleFavorite">
        <Bookmark :size="18" :stroke-width="1.8" />
      </button>
    </div>

    <div class="job-payrow" @click="onCardClick">
      <strong class="salary">{{ job.salary }}</strong>
      <span class="job-time-distance time-meta">{{ metaText }}</span>
    </div>

    <div class="badge-row" @click="onCardClick">
      <RiskBadge :level="level" />
      <span v-for="t in tags" :key="t" class="tag">{{ t }}</span>
      <span v-if="job.reported" class="tag reported">被举报</span>
      <span v-if="isOwner" class="tag own">我发布的</span>
    </div>

    <p class="job-summary" @click="onCardClick">{{ job.description }}</p>

    <div class="job-actions">
      <span class="publisher">{{ job.publisher }}<template v-if="job.publisherIdentity === 'realname_verified'"> · 已实名</template></span>
      <span class="card-actions">
        <button v-if="isOwner" class="btn btn-secondary" disabled>我发布的</button>
        <button v-else-if="level === 'green'" class="btn" :class="job.applied ? 'btn-secondary' : 'btn-primary'" @click.stop="primaryAction">
          {{ job.applied ? '已投递' : '立即接单' }}
        </button>
        <button v-else-if="level === 'yellow'" class="btn btn-secondary" @click.stop="primaryAction">先核实</button>
        <button v-else class="btn btn-danger" @click.stop="primaryAction">举报该岗位</button>
      </span>
    </div>
  </article>
</template>

<style scoped>
.job-card {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: var(--bg-surface);
  border: 1px solid #ECEFEC;
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  transition: transform 220ms ease-out, box-shadow 220ms ease-out, border-color 220ms ease-out;
}
@media (hover: hover) {
  .job-card:hover { transform: translateY(-1px); border-color: #DDE3DF; box-shadow: var(--shadow-hover); }
}
.job-title-row { display: flex; align-items: flex-start; gap: 8px; }
.job-title {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  line-height: 1.4;
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.bookmark-button {
  width: 44px;
  height: 44px;
  flex: none;
  margin: -8px -8px 0 0;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: var(--text-muted);
}
.bookmark-button.selected { background: var(--action-primary-soft); color: var(--action-primary); }
.bookmark-button.selected svg { fill: var(--action-primary); stroke: var(--action-primary); }

.job-payrow { display: flex; align-items: baseline; gap: 8px; cursor: pointer; }
.salary { flex: none; font-size: 18px; line-height: 1.3; font-weight: 600; color: var(--text-primary); }
.job-time-distance {
  min-width: 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.badge-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; cursor: pointer; }
.tag.reported { background: var(--risk-red-bg); border-color: var(--risk-red-border); color: var(--risk-red-text); font-weight: 600; }
.tag.own { background: var(--action-primary-soft); border-color: #D5E7E0; color: var(--action-primary); font-weight: 600; }

.job-summary {
  margin-top: 2px;
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  cursor: pointer;
}

.job-actions {
  margin-top: 2px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.publisher {
  min-width: 0;
  max-width: 55%;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-actions { flex: none; }
.card-actions .btn { min-height: 44px; padding: 0 16px; border-radius: 12px; font-size: 13px; }
</style>
