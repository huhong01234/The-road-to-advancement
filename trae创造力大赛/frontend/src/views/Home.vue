<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { SearchX, RefreshCw } from 'lucide-vue-next';
import { getJobs, favoriteJob, unfavoriteJob, applyJob } from '../api';
import { useToast } from '../composables/useToast';
import FilterDock from '../components/FilterDock.vue';
import JobCard from '../components/JobCard.vue';
import JobListSkeleton from '../components/JobListSkeleton.vue';
import EmptyState from '../components/EmptyState.vue';
import MatchDrawer from '../components/MatchDrawer.vue';

const router = useRouter();
const { showToast } = useToast();

const filters = reactive({ query: '', category: '', risk: '', distance: '' });
const items = ref([]);
const summary = ref(null);
const loading = ref(true);
const failed = ref(false);
const drawerOpen = ref(false);

let debounceTimer = null;
let requestSeq = 0;

async function loadJobs() {
  const seq = ++requestSeq;
  failed.value = false;
  try {
    const data = await getJobs(filters);
    if (seq !== requestSeq) return;
    items.value = data.items;
    summary.value = data.summary;
  } catch (e) {
    if (seq !== requestSeq) return;
    failed.value = true;
    showToast('接口暂时不可用，请重试');
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

function onFiltersChange(next) { Object.assign(filters, next); }

watch(
  () => ({ ...filters }),
  (next, prev) => {
    if (JSON.stringify(next) === JSON.stringify(prev)) return;
    clearTimeout(debounceTimer);
    if (next.query !== prev.query) debounceTimer = setTimeout(loadJobs, 300);
    else loadJobs();
  }
);

function showHighRisk() {
  Object.assign(filters, { risk: 'red' });
}
function clearFilters() {
  Object.assign(filters, { query: '', category: '', risk: '', distance: '' });
}

async function toggleFavorite(job) {
  const target = !job.favorite;
  try {
    if (target) await favoriteJob(job.id);
    else await unfavoriteJob(job.id);
    job.favorite = target;
  } catch (e) {
    if (e.code === 'LOGIN_REQUIRED') return; // 已由 api 层提示并跳转登录
    showToast('收藏未成功，请重试');
  }
}

const applying = reactive(new Set());
async function onApply(job) {
  if (applying.has(job.id)) return;
  applying.add(job.id);
  try {
    await applyJob(job.id);
    job.applied = true;
    showToast('已投递，等待岗位发布者响应');
  } catch (e) {
    if (e.code === 'LOGIN_REQUIRED') return;
    if (e.code === 'CANNOT_APPLY_OWN_JOB') showToast('不能接取自己发布的订单');
    else showToast(e.status === 409 ? '已投递该岗位' : '接单未成功，请重试');
  } finally {
    applying.delete(job.id);
  }
}

function openDetail(job) { router.push(`/job/${job.id}`); }
function openReport(job) { router.push(`/report/${job.id}`); }

onMounted(loadJobs);
onBeforeUnmount(() => clearTimeout(debounceTimer));
</script>

<template>
  <!-- 首页接单台：常驻筛选 + 结果摘要 + 订单流 -->
  <div class="home">
    <div class="sticky-top">
      <FilterDock :filters="filters" @update-filters="onFiltersChange" />
    </div>

    <div class="app-scroll">
      <div v-if="summary" class="summary">
        <span class="summary-text">
          <span>{{ summary.total }} 个兼职 · <span class="ok-count">可信 {{ summary.green }}</span> · </span>
          <button class="risk-count" type="button" @click="showHighRisk">高危 {{ summary.red }}</button>
        </span>
        <div class="summary-actions">
          <button class="btn btn-secondary btn-sm" @click="drawerOpen = true">智能匹配</button>
        </div>
      </div>

      <div class="page">
        <JobListSkeleton v-if="loading" />

        <EmptyState
          v-else-if="failed"
          :icon="RefreshCw"
          title="接口暂时不可用"
          desc="请检查网络后重试"
          action-text="重新加载"
          @action="loadJobs"
        />

        <EmptyState
          v-else-if="items.length === 0"
          :icon="SearchX"
          title="没有找到匹配的兼职"
          desc="换个关键词或清除筛选试试"
          action-text="清除筛选"
          @action="clearFilters"
        />

        <div v-else class="order-list">
          <JobCard
            v-for="job in items"
            :key="job.id"
            :job="job"
            @open="openDetail"
            @favorite="toggleFavorite"
            @apply="onApply"
            @report="openReport"
          />
        </div>
      </div>
    </div>

    <MatchDrawer
      :open="drawerOpen"
      @close="drawerOpen = false"
      @open-job="(job) => { drawerOpen = false; openDetail(job); }"
    />
  </div>
</template>

<style scoped>
.home { display: flex; flex-direction: column; min-height: calc(100vh - 120px); }
.sticky-top { position: sticky; top: 56px; z-index: 30; }
.app-scroll { flex: 1; }
.summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px 8px;
  background: var(--bg-page);
}
.summary-text { font-size: 13px; font-weight: 500; color: var(--text-secondary); }
.ok-count { color: var(--text-secondary); }
.risk-count {
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--risk-red-text);
  font-size: 13px;
  font-weight: 600;
}
.summary-actions { flex: none; }
.summary-actions .btn { border-radius: 12px; font-size: 12px; }
.order-list { display: flex; flex-direction: column; gap: 12px; padding-bottom: 24px; }
</style>
