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
const loading = ref(true); // 初次加载（骨架屏）
const failed = ref(false);
const drawerOpen = ref(false);

let debounceTimer = null;
let requestSeq = 0;

async function loadJobs() {
  const seq = ++requestSeq;
  failed.value = false;
  try {
    const data = await getJobs(filters);
    if (seq !== requestSeq) return; // 丢弃过期响应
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

function onFiltersChange(next) {
  Object.assign(filters, next);
}

// 输入防抖 300ms；筛选 chips 即时生效
watch(
  () => ({ ...filters }),
  (next, prev) => {
    if (JSON.stringify(next) === JSON.stringify(prev)) return;
    clearTimeout(debounceTimer);
    if (next.query !== prev.query) {
      debounceTimer = setTimeout(loadJobs, 300);
    } else {
      loadJobs();
    }
  }
);

const hasFilter = computed(
  () => filters.query || filters.category || filters.risk || filters.distance
);
function clearFilters() {
  Object.assign(filters, { query: '', category: '', risk: '', distance: '' });
}

// ---- 卡片级动作：接口成功后再更新 UI，失败回滚并提示重试 ----
async function toggleFavorite(job) {
  const target = !job.favorite;
  try {
    if (target) await favoriteJob(job.id);
    else await unfavoriteJob(job.id);
    job.favorite = target;
  } catch (e) {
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
    showToast('已接单');
  } catch (e) {
    showToast(e.status === 409 ? '已投递该岗位' : '接单未成功，请重试');
  } finally {
    applying.delete(job.id);
  }
}

function openDetail(job) {
  router.push(`/job/${job.id}`);
}
function openReport(job) {
  router.push(`/report/${job.id}`);
}

onMounted(loadJobs);
onBeforeUnmount(() => clearTimeout(debounceTimer));
</script>

<template>
  <!-- 首页接单台：常驻筛选区 + 结果摘要 + 订单流（UI设计文档 §5.1） -->
  <div class="home">
    <div class="sticky-top">
      <FilterDock :filters="filters" @update-filters="onFiltersChange" />
    </div>

    <main class="page">
      <!-- 结果摘要行 -->
      <div v-if="summary" class="summary-row">
        <p class="summary-text count" v-if="summary.total > 0">
          {{ summary.total }} 个兼职 · <span class="s-green">可信 {{ summary.green }}</span> ·
          <span class="s-red">高危 {{ summary.red }}</span>
        </p>
        <p v-else class="text-muted">暂无兼职</p>
        <div class="summary-actions">
          <button class="btn btn-secondary btn-sm" @click="drawerOpen = true">智能匹配</button>
          <button class="btn btn-secondary btn-sm" @click="router.push('/inspect')">粘贴体检</button>
        </div>
      </div>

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

      <div v-else class="job-list">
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
    </main>

    <MatchDrawer
      :open="drawerOpen"
      @close="drawerOpen = false"
      @open-job="(job) => { drawerOpen = false; openDetail(job); }"
    />
  </div>
</template>

<style scoped>
.home { display: flex; flex-direction: column; min-height: calc(100vh - 124px); }
.sticky-top { position: sticky; top: 56px; z-index: 30; }
.summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.summary-text { font-size: 13px; color: var(--text-secondary); }
.s-green { color: var(--risk-green-text); }
.s-red { color: var(--risk-red-text); }
.summary-actions { display: flex; gap: 8px; }
.job-list { display: flex; flex-direction: column; gap: 12px; }
</style>
