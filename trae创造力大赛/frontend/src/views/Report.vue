<script setup>
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Flag, RefreshCw } from 'lucide-vue-next';
import { getJob, reportJob } from '../api';
import { useToast } from '../composables/useToast';
import RiskBadge from '../components/RiskBadge.vue';
import EmptyState from '../components/EmptyState.vue';

const route = useRoute();
const router = useRouter();
const { showToast } = useToast();

const job = ref(null);
const loading = ref(true);
const failed = ref(false);
const submitted = ref(false);

const REASONS = [
  { id: 'charge_fee', label: '要求先交费' },
  { id: 'high_pay', label: '高薪异常' },
  { id: 'rebate_scam', label: '刷单返利' },
  { id: 'overseas_referral', label: '境外高薪' },
  { id: 'private_deal', label: '私下转账' },
  { id: 'other', label: '其他' }
];
const selectedReason = ref('');
const note = ref('');
const submitting = ref(false);

async function loadJob() {
  failed.value = false;
  try {
    const data = await getJob(route.params.id);
    job.value = data;
  } catch (e) {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function submit() {
  if (!selectedReason.value || submitting.value) return;
  submitting.value = true;
  try {
    await reportJob(route.params.id, selectedReason.value, note.value);
    submitted.value = true;
  } catch (e) {
    showToast('举报未成功，请重试');
  } finally {
    submitting.value = false;
  }
}

onMounted(loadJob);
</script>

<template>
  <!-- 举报页：原因单选 + 补充说明 + 提交（UI设计文档 §5.3） -->
  <div class="report-page">
    <header class="sub-bar">
      <button class="back-btn" aria-label="返回" @click="router.back()">
        <ArrowLeft :size="20" :stroke-width="2" />
      </button>
      <span class="sub-title">举报兼职</span>
      <span class="back-btn"></span>
    </header>

    <main class="page">
      <div v-if="loading" class="skeleton card" style="height: 80px"></div>

      <EmptyState
        v-else-if="failed"
        :icon="RefreshCw"
        title="岗位加载失败"
        desc="请检查网络后重试"
        action-text="重新加载"
        @action="loadJob"
      />

      <!-- 成功态 -->
      <div v-else-if="submitted" class="success-block">
        <Flag :size="48" :stroke-width="2" class="success-icon" />
        <h2 class="success-title">举报已提交</h2>
        <p class="success-desc">我们会重新体检该岗位，并在列表中标记被举报</p>
        <button class="btn btn-primary back-btn-main" @click="router.push('/')">返回兼职列表</button>
      </div>

      <template v-else-if="job">
        <section class="card job-summary">
          <div class="summary-main">
            <p class="summary-title">{{ job.title }}</p>
            <p class="text-muted">{{ job.publisher }} · {{ job.salary }}</p>
          </div>
          <RiskBadge :level="job.risk?.level || 'green'" />
        </section>

        <section class="card reasons">
          <h2 class="block-title">举报原因</h2>
          <button
            v-for="r in REASONS"
            :key="r.id"
            class="reason-item"
            :class="{ active: selectedReason === r.id }"
            @click="selectedReason = r.id"
          >
            <span>{{ r.label }}</span>
            <span class="radio" aria-hidden="true"></span>
          </button>
        </section>

        <section class="card note-block">
          <h2 class="block-title">补充说明（选填）</h2>
          <textarea
            v-model="note"
            rows="4"
            maxlength="200"
            placeholder="补充可疑细节，如聊天记录中的关键话术（200 字内）"
          ></textarea>
          <p class="text-muted note-count count">{{ note.length }} / 200</p>
        </section>
      </template>
    </main>

    <footer v-if="job && !submitted" class="fixed-action-bar">
      <button class="btn btn-primary" :disabled="!selectedReason || submitting" @click="submit">
        {{ submitting ? '提交中...' : '提交举报' }}
      </button>
    </footer>
  </div>
</template>

<style scoped>
.report-page { min-height: 100vh; display: flex; flex-direction: column; }
.sub-bar {
  position: sticky;
  top: 0;
  z-index: 40;
  height: 56px;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px;
}
.sub-title { font-size: 16px; font-weight: 600; }
.back-btn { width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; }

.job-summary { padding: 12px 14px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.summary-title { font-size: 15px; font-weight: 600; margin-bottom: 2px; }

.reasons { padding: 14px; display: flex; flex-direction: column; gap: 4px; }
.block-title { font-size: 14px; font-weight: 600; margin-bottom: 8px; }
.reason-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 52px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 8px;
  font-size: 14px;
  text-align: left;
}
.reason-item.active { border-color: var(--border-strong); background: var(--bg-page); font-weight: 600; }
.radio {
  width: 18px;
  height: 18px;
  border: 2px solid var(--border-subtle);
  border-radius: 50%;
}
.reason-item.active .radio { border-color: var(--action-primary); background: radial-gradient(circle, var(--action-primary) 0 6px, transparent 6px); }

.note-block { padding: 14px; }
.note-count { text-align: right; margin-top: 6px; }

.success-block { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 80px 16px; text-align: center; }
.success-icon { color: var(--risk-green); }
.success-title { font-size: 20px; font-weight: 700; }
.success-desc { font-size: 14px; color: var(--text-secondary); }
.back-btn-main { margin-top: 12px; min-width: 160px; }
</style>
