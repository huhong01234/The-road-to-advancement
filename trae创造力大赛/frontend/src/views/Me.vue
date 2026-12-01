<script setup>
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Bookmark, Send, Flag, RefreshCw, UserRound, BadgeCheck } from 'lucide-vue-next';
import { getMe, verifyStudent, unfavoriteJob } from '../api';
import { useToast } from '../composables/useToast';
import JobCard from '../components/JobCard.vue';
import EmptyState from '../components/EmptyState.vue';

const router = useRouter();
const { showToast } = useToast();

const me = ref(null);
const loading = ref(true);
const failed = ref(false);
const verifying = ref(false);
const tab = ref('favorites'); // favorites | applications | reports

const TABS = [
  { key: 'favorites', label: '收藏', icon: Bookmark },
  { key: 'applications', label: '已投递', icon: Send },
  { key: 'reports', label: '举报记录', icon: Flag }
];

async function loadMe() {
  failed.value = false;
  try {
    me.value = await getMe();
  } catch (e) {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function doVerify() {
  if (verifying.value) return;
  verifying.value = true;
  try {
    await verifyStudent();
    me.value.user.verified = true;
    showToast('认证成功');
  } catch (e) {
    showToast('认证未成功，请重试');
  } finally {
    verifying.value = false;
  }
}

async function toggleFavorite(job) {
  const target = !job.favorite;
  try {
    if (target) {
      // 收藏页只做取消收藏
    } else {
      await unfavoriteJob(job.id);
      me.value.favorites = me.value.favorites.filter((f) => f.id !== job.id);
    }
  } catch (e) {
    showToast('操作未成功，请重试');
  }
}

function openDetail(job) {
  router.push(`/job/${job.id}`);
}
function openReport(record) {
  if (record.jobId) router.push(`/job/${record.jobId}`);
}

const STATUS_TEXT = { applied: '已投递', cancelled: '已撤销' };

onMounted(loadMe);
</script>

<template>
  <!-- 我的：用户卡 + 认证 + 收藏/投递/举报记录（UI设计文档 §5.6） -->
  <div class="page">
    <div v-if="loading" class="skeleton card" style="height: 110px"></div>

    <EmptyState
      v-else-if="failed"
      :icon="RefreshCw"
      title="个人信息暂时无法加载"
      desc="请检查网络后重试"
      action-text="重新加载"
      @action="loadMe"
    />

    <template v-else-if="me">
      <section class="card user-card">
        <div class="user-info">
          <span class="avatar"><UserRound :size="28" :stroke-width="2" /></span>
          <div>
            <p class="user-name">校园用户</p>
            <p class="text-muted">{{ me.user.verified ? '本校学生身份已验证' : '未完成学生认证' }}</p>
          </div>
          <span v-if="me.user.verified" class="verified-badge">
            <BadgeCheck :size="14" :stroke-width="2" /> 已认证
          </span>
        </div>
        <button v-if="!me.user.verified" class="btn btn-primary" :disabled="verifying" @click="doVerify">
          {{ verifying ? '认证中...' : '模拟学生认证' }}
        </button>
      </section>

      <nav class="tabs">
        <button
          v-for="t in TABS"
          :key="t.key"
          class="tab"
          :class="{ active: tab === t.key }"
          @click="tab = t.key"
        >
          <component :is="t.icon" :size="16" :stroke-width="2" />
          <span>{{ t.label }}</span>
          <span class="count text-muted">
            {{ t.key === 'favorites' ? me.favorites.length : t.key === 'applications' ? me.applications.filter(a => a.applied).length : me.reports.length }}
          </span>
        </button>
      </nav>

      <!-- 收藏列表 -->
      <template v-if="tab === 'favorites'">
        <EmptyState v-if="me.favorites.length === 0" title="还没有收藏兼职" desc="看到想去的岗位先收藏，方便对比" />
        <JobCard
          v-for="job in me.favorites"
          :key="job.id"
          :job="job"
          @open="openDetail"
          @favorite="toggleFavorite"
          @apply="openDetail"
          @report="(j) => router.push(`/report/${j.id}`)"
        />
      </template>

      <!-- 投递记录 -->
      <template v-else-if="tab === 'applications'">
        <EmptyState v-if="me.applications.length === 0" title="还没有投递记录" desc="去首页接单台看看靠谱兼职" />
        <article v-for="a in me.applications" :key="a.id" class="card app-item" @click="openDetail(a.job)">
          <div class="app-main">
            <p class="app-title">{{ a.job.title }}</p>
            <p class="text-muted">{{ a.job.salary }} · {{ a.job.publisher }}</p>
          </div>
          <span class="app-status" :data-status="a.status">{{ STATUS_TEXT[a.status] || a.status }}</span>
        </article>
      </template>

      <!-- 举报记录 -->
      <template v-else>
        <EmptyState v-if="me.reports.length === 0" title="还没有举报记录" desc="发现可疑岗位时果断举手" />
        <article v-for="r in me.reports" :key="r.id" class="card app-item" @click="openReport(r)">
          <div class="app-main">
            <p class="app-title">{{ r.jobTitle || '已下架岗位' }}</p>
            <p class="text-muted">举报原因：{{ r.reason }}<template v-if="r.note"> · {{ r.note }}</template></p>
          </div>
          <span class="app-status submitted">已提交</span>
        </article>
      </template>
    </template>
  </div>
</template>

<style scoped>
.user-card { padding: 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.user-info { display: flex; align-items: center; gap: 12px; }
.avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--bg-page);
  border: 1px solid var(--border-subtle);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
}
.user-name { font-size: 16px; font-weight: 600; }
.verified-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--risk-green-bg);
  color: var(--risk-green-text);
  font-size: 12px;
  font-weight: 600;
}

.tabs { display: flex; gap: 8px; }
.tab {
  flex: 1;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-secondary);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-surface);
}
.tab.active { background: var(--action-primary); border-color: var(--action-primary); color: #fff; }

.app-item { padding: 12px 14px; display: flex; align-items: center; justify-content: space-between; gap: 8px; cursor: pointer; }
.app-title { font-size: 14px; font-weight: 600; margin-bottom: 2px; }
.app-status {
  flex: 0 0 auto;
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 6px;
  line-height: 1;
}
.app-status[data-status='applied'] { background: var(--action-primary); color: #fff; font-weight: 600; }
.app-status[data-status='cancelled'] { background: var(--bg-page); color: var(--text-muted); }
.app-status.submitted { background: var(--risk-red-bg); color: var(--risk-red-text); }
</style>
