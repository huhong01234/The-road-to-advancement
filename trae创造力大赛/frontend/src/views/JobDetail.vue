<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Bookmark, Flag, RefreshCw, MessageSquarePlus } from 'lucide-vue-next';
import { getJob, getReviews, postReview, inspectJob, applyJob, unapplyJob, favoriteJob, unfavoriteJob } from '../api';
import { useToast } from '../composables/useToast';
import RiskBadge from '../components/RiskBadge.vue';
import RiskVerdictPanel from '../components/RiskVerdictPanel.vue';
import EmptyState from '../components/EmptyState.vue';

const route = useRoute();
const router = useRouter();
const { showToast } = useToast();

const job = ref(null);
const loading = ref(true);
const failed = ref(false);
const inspecting = ref(false);
const reviews = ref([]);
const reviewSummary = ref(null);
const reviewsFailed = ref(false);
const showReviewForm = ref(false);

const reviewForm = reactive({ rating: 5, text: '', author: '' });
const submittingReview = ref(false);

const level = computed(() => job.value?.risk?.level || 'green');

async function loadDetail() {
  failed.value = false;
  try {
    const data = await getJob(route.params.id);
    if (!data.id) throw new Error('not found');
    job.value = data;
    loadReviews();
  } catch (e) {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadReviews() {
  reviewsFailed.value = false;
  try {
    const data = await getReviews(route.params.id);
    reviews.value = data.items;
    reviewSummary.value = data.summary;
  } catch (e) {
    reviewsFailed.value = true;
  }
}

async function onInspect() {
  if (inspecting.value) return;
  inspecting.value = true;
  try {
    const risk = await inspectJob(job.value.id);
    job.value.risk = risk;
    showToast('体检完成');
  } catch (e) {
    showToast('暂无法体检，请稍后重试');
  } finally {
    inspecting.value = false;
  }
}

async function toggleFavorite() {
  const target = !job.value.favorite;
  try {
    if (target) await favoriteJob(job.value.id);
    else await unfavoriteJob(job.value.id);
    job.value.favorite = target;
  } catch (e) {
    showToast('收藏未成功，请重试');
  }
}

const applying = ref(false);
async function primaryAction() {
  const j = job.value;
  if (level.value !== 'green') {
    if (level.value === 'red') router.push(`/report/${j.id}`);
    return;
  }
  if (applying.value) return;
  applying.value = true;
  try {
    if (j.applied) {
      await unapplyJob(j.id);
      j.applied = false;
      showToast('已撤销投递');
    } else {
      await applyJob(j.id);
      j.applied = true;
      showToast('投递成功');
    }
  } catch (e) {
    showToast(e.status === 409 ? '已投递该岗位' : '操作未成功，请重试');
  } finally {
    applying.value = false;
  }
}

async function submitReview() {
  if (submittingReview.value) return;
  if (!reviewForm.text.trim()) {
    showToast('请填写评价内容');
    return;
  }
  submittingReview.value = true;
  try {
    await postReview({
      jobId: route.params.id,
      rating: reviewForm.rating,
      text: reviewForm.text,
      author: reviewForm.author
    });
    showReviewForm.value = false;
    reviewForm.text = '';
    reviewForm.author = '';
    showToast('评价已发布');
    loadReviews();
  } catch (e) {
    showToast(e.message || '评价未成功，请重试');
  } finally {
    submittingReview.value = false;
  }
}

onMounted(loadDetail);
</script>

<template>
  <!-- 职位详情：返回栏 / 岗位信息 / Risk Verdict Panel / 描述 / 评价 / 固定操作栏（UI设计文档 §5.2） -->
  <div class="detail-page">
    <header class="sub-bar">
      <button class="back-btn" aria-label="返回" @click="router.back()">
        <ArrowLeft :size="20" :stroke-width="2" />
      </button>
      <span class="sub-title">兼职详情</span>
      <button class="back-btn" aria-label="收藏" @click="job && toggleFavorite()">
        <Bookmark :size="20" :stroke-width="2" :fill="job?.favorite ? 'currentColor' : 'none'" :class="{ on: job?.favorite }" />
      </button>
    </header>

    <main class="page detail-main">
      <div v-if="loading" class="detail-skeleton card">
        <div class="skeleton" style="width: 70%; height: 20px"></div>
        <div class="skeleton" style="width: 40%; height: 18px"></div>
        <div class="skeleton" style="width: 100%; height: 120px; margin-top: 12px"></div>
        <div class="skeleton" style="width: 90%; height: 14px; margin-top: 12px"></div>
        <div class="skeleton" style="width: 80%; height: 14px; margin-top: 8px"></div>
      </div>

      <EmptyState
        v-else-if="failed"
        :icon="RefreshCw"
        title="岗位加载失败"
        desc="请检查网络后重试"
        action-text="重新加载"
        @action="loadDetail"
      />

      <template v-else-if="job">
        <section class="card job-head">
          <h1 class="job-title">{{ job.title }}</h1>
          <p class="job-salary salary">{{ job.salary }}</p>
          <p class="job-meta text-secondary">
            {{ job.publisher }} · {{ job.location }}<template v-if="job.distance > 0"> · 距 {{ job.distance }}m</template>
          </p>
          <p class="job-meta text-secondary time-meta">{{ job.schedule }}</p>
        </section>

        <section class="verdict-block">
          <div class="verdict-actions">
            <span class="block-label">AI 风险报告</span>
            <button class="btn btn-secondary btn-sm" :disabled="inspecting" @click="onInspect">
              {{ inspecting ? '体检中...' : '实时体检' }}
            </button>
          </div>
          <RiskVerdictPanel :risk="job.risk" />
        </section>

        <section class="card desc-card">
          <h2 class="block-title">工作内容</h2>
          <p class="desc-text">{{ job.description }}</p>
          <h2 class="block-title">时间要求</h2>
          <p class="desc-text">{{ job.schedule }}</p>
          <h2 class="block-title">地点说明</h2>
          <p class="desc-text">{{ job.location }}<template v-if="job.distance > 0">（距校内 {{ job.distance }}m）</template></p>
        </section>

        <section class="reviews-block">
          <div class="reviews-head">
            <h2 class="block-title-inline">
              学生评价
              <span v-if="reviewSummary && reviewSummary.count" class="count text-muted">（{{ reviewSummary.count }} 条 · 均分 {{ reviewSummary.average }}）</span>
            </h2>
            <button class="btn btn-secondary btn-sm" @click="showReviewForm = !showReviewForm">
              <MessageSquarePlus :size="14" :stroke-width="2" /> 写评价
            </button>
          </div>

          <form v-if="showReviewForm" class="card review-form" @submit.prevent="submitReview">
            <div class="rating-row">
              <button
                v-for="n in 5"
                :key="n"
                type="button"
                class="chip"
                :class="{ active: reviewForm.rating === n }"
                @click="reviewForm.rating = n"
              >
                {{ n }} 分
              </button>
            </div>
            <input v-model="reviewForm.author" placeholder="昵称（选填，默认匿名同学）" maxlength="20" />
            <textarea v-model="reviewForm.text" rows="3" maxlength="300" placeholder="分享真实体验，帮助其他同学判断（300 字内）"></textarea>
            <button class="btn btn-primary" type="submit" :disabled="submittingReview">
              {{ submittingReview ? '提交中...' : '发布评价' }}
            </button>
          </form>

          <p v-if="reviewsFailed" class="text-muted reviews-error">评价加载失败，<button class="retry-link" @click="loadReviews">重试</button></p>
          <EmptyState
            v-else-if="reviews.length === 0"
            title="还没有学生评价"
            desc="投递后可以回来分享真实体验"
          />
          <article v-for="r in reviews" :key="r.id" class="card review-item">
            <header class="review-head">
              <span class="review-author">{{ r.author }}</span>
              <span class="review-rating">{{ r.rating }} / 5</span>
            </header>
            <p class="review-text">{{ r.text }}</p>
            <p class="text-muted">{{ r.createdAt.slice(0, 10) }}</p>
          </article>
        </section>
      </template>
    </main>

    <footer v-if="job" class="fixed-action-bar">
      <button class="btn btn-secondary" @click="router.push(`/report/${job.id}`)">
        <Flag :size="16" :stroke-width="2" /> 举报
      </button>
      <button
        v-if="level === 'green'"
        class="btn btn-primary"
        :disabled="applying"
        @click="primaryAction"
      >
        {{ applying ? '提交中...' : (job.applied ? '已投递（点击撤销）' : '立即投递') }}
      </button>
      <button v-else-if="level === 'yellow'" class="btn btn-primary" @click="primaryAction">先核实再投递</button>
      <button v-else class="btn btn-danger" @click="primaryAction">举报该岗位</button>
    </footer>
  </div>
</template>

<style scoped>
.detail-page { min-height: 100vh; display: flex; flex-direction: column; }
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
.back-btn { width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; color: var(--text-primary); }
.back-btn .on { color: var(--text-primary); }
.detail-main { padding-bottom: 110px; }

.detail-skeleton { padding: 14px; display: flex; flex-direction: column; }

.job-head { padding: 14px; display: flex; flex-direction: column; gap: 6px; }
.job-title { font-size: 20px; font-weight: 700; line-height: 1.3; }
.job-salary { font-size: 18px; font-weight: 600; }
.job-meta { font-size: 13px; }

.verdict-actions { display: flex; align-items: center; justify-content: space-between; padding: 0 2px 8px; }
.block-label { font-size: 14px; font-weight: 600; }

.desc-card { padding: 14px; display: flex; flex-direction: column; gap: 6px; }
.block-title { font-size: 14px; font-weight: 600; margin-top: 8px; }
.block-title:first-child { margin-top: 0; }
.desc-text { font-size: 13px; color: var(--text-secondary); line-height: 1.6; }

.reviews-head { display: flex; align-items: center; justify-content: space-between; padding: 0 2px; }
.block-title-inline { font-size: 14px; font-weight: 600; }
.review-form { padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.rating-row { display: flex; gap: 8px; }
.reviews-error { padding: 12px 0; }
.retry-link { color: var(--focus-ring); font-weight: 600; }

.review-item { padding: 12px; display: flex; flex-direction: column; gap: 6px; }
.review-head { display: flex; justify-content: space-between; align-items: center; }
.review-author { font-size: 13px; font-weight: 600; }
.review-rating { font-size: 12px; color: var(--risk-yellow-text); }
.review-text { font-size: 13px; color: var(--text-secondary); }
</style>
