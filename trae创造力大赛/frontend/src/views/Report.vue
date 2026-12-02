<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { RefreshCw, Check } from 'lucide-vue-next';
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
const selectedReason = ref('');
const note = ref('');
const submitting = ref(false);

const REASONS = [
  { id: 'charge_fee', label: '要求先交费' },
  { id: 'high_pay', label: '高薪异常' },
  { id: 'rebate_scam', label: '刷单返利' },
  { id: 'overseas_referral', label: '境外高薪' },
  { id: 'private_deal', label: '私下转账' },
  { id: 'other', label: '其他' }
];

const canSubmit = computed(() => Boolean(selectedReason.value) && !submitting.value);

async function loadJob() {
  failed.value = false;
  try {
    job.value = await getJob(route.params.id);
  } catch (e) {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function submit() {
  if (!canSubmit.value) return;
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
  <!-- 举报页：岗位摘要 / 原因单选 / 补充说明 / 提交 -->
  <div class="report-page">
    <header class="page-head">
      <button class="icon-action" aria-label="返回" @click="router.back()">‹</button>
      <h2>举报兼职</h2>
      <span style="width: 44px"></span>
    </header>

    <div class="app-scroll">
      <div class="page-content">
        <div v-if="loading" class="skeleton" style="height: 88px; border-radius: 12px"></div>

        <EmptyState
          v-else-if="failed"
          :icon="RefreshCw"
          title="岗位加载失败"
          desc="请检查网络后重试"
          action-text="重新加载"
          @action="loadJob"
        />

        <section v-else-if="submitted" class="surface success-block">
          <div class="success-mark"><Check :size="24" :stroke-width="2" /></div>
          <h3 class="section-heading">举报已提交</h3>
          <p class="text-secondary">我们会重新体检该岗位，并在列表中标记被举报</p>
          <button class="btn btn-secondary btn-block" @click="router.push('/')">返回兼职列表</button>
        </section>

        <template v-else-if="job">
          <section class="surface">
            <div class="job-title-row">
              <h3 class="job-title">{{ job.title }}</h3>
              <RiskBadge :level="job.risk?.level || 'green'" />
            </div>
            <p class="text-muted">{{ job.salary }} · {{ job.publisher }} · {{ job.location }}</p>
          </section>

          <section class="surface">
            <h3 class="section-heading">举报原因</h3>
            <div class="reason-list">
              <label
                v-for="r in REASONS"
                :key="r.id"
                class="reason"
                :class="{ selected: selectedReason === r.id }"
              >
                <input v-model="selectedReason" type="radio" name="reason" :value="r.id" />
                <span>{{ r.label }}</span>
              </label>
            </div>
          </section>

          <section class="surface">
            <label class="field-label" for="report-note">补充说明（选填）</label>
            <textarea id="report-note" v-model="note" class="textarea" maxlength="200" placeholder="补充描述你遇到的情况"></textarea>
            <span class="counter">{{ note.length }}/200</span>
          </section>

          <p class="text-muted hint">请选择一个举报原因</p>
        </template>
      </div>
    </div>

    <div v-if="job && !submitted" class="fixed-actions">
      <button class="btn btn-primary" :disabled="!canSubmit" @click="submit">
        {{ submitting ? '提交中...' : '提交举报' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.report-page { min-height: 100vh; display: flex; flex-direction: column; }
.app-scroll { flex: 1; overflow-y: auto; }
.page-content { padding: 12px 12px 96px; display: flex; flex-direction: column; gap: 12px; }

.surface { padding: 14px; }
.job-title-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.job-title { font-size: 16px; font-weight: 600; line-height: 1.4; }

.section-heading { margin-bottom: 8px; }
.reason-list { display: flex; flex-direction: column; gap: 6px; }
.reason {
  min-height: 52px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-surface);
  color: var(--text-primary);
  cursor: pointer;
  font-size: 14px;
}
.reason.selected { border-color: var(--border-strong); background: var(--surface-tint); font-weight: 600; }
.reason input { width: auto; min-height: 0; padding: 0; accent-color: var(--action-primary); }

.field-label { display: block; margin: 0 0 6px; font-size: 14px; font-weight: 600; }
.textarea { min-height: 112px; }
.counter { display: block; text-align: right; color: var(--text-muted); font-size: 12px; margin-top: 4px; }
.hint { padding: 0 2px; }

.success-block { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 40px 16px; text-align: center; }
.success-mark {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  border: 1px solid var(--risk-green);
  border-radius: 8px;
  background: var(--risk-green-bg);
  color: var(--risk-green-text);
}
.success-block .btn { margin-top: 8px; }
</style>
