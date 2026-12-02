<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Bookmark, RefreshCw } from 'lucide-vue-next';
import { getJob, getReviews, postReview, inspectJob, applyJob, unapplyJob, favoriteJob, unfavoriteJob, openConversation } from '../api';
import { useToast } from '../composables/useToast';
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
const credibility = ref(null);
const reviewsFailed = ref(false);
const showReviewForm = ref(false);
const reviewForm = reactive({ rating: 5, text: '', author: '' });
const submittingReview = ref(false);
const applying = ref(false);

const level = computed(() => job.value?.risk?.level || 'green');
const isOwner = computed(() => Boolean(job.value?.isOwner));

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
    credibility.value = data.credibility || null;
  } catch (e) {
    reviewsFailed.value = true;
  }
}

async function onInspect() {
  if (inspecting.value) return;
  inspecting.value = true;
  try {
    job.value.risk = await inspectJob(job.value.id);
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

async function contactPublisher() {
  if (!job.value) return;
  try {
    const conv = await openConversation(job.value.id);
    router.push(`/chat/${conv.id}`);
  } catch (e) {
    showToast(e.message || '暂时无法发起沟通');
  }
}

async function primaryAction() {
  const j = job.value;
  if (isOwner.value) { showToast('不能接取自己发布的订单'); return; }
  if (level.value === 'red') { router.push(`/report/${j.id}`); return; }
  if (level.value === 'yellow') return;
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
      showToast('已投递，等待岗位发布者响应');
    }
  } catch (e) {
    if (e.code === 'LOGIN_REQUIRED') return;
    if (e.code === 'CANNOT_APPLY_OWN_JOB') showToast('不能接取自己发布的订单');
    else showToast(e.status === 409 ? '已投递该岗位' : '操作未成功，请重试');
  } finally {
    applying.value = false;
  }
}

async function submitReview() {
  if (submittingReview.value) return;
  if (!reviewForm.text.trim()) { showToast('请填写评价内容'); return; }
  submittingReview.value = true;
  try {
    await postReview({ jobId: route.params.id, rating: reviewForm.rating, text: reviewForm.text, author: reviewForm.author });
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
  <!-- 职位详情：页头 / 岗位信息 / 风险体检 / 说明 / 评价 / 固定操作栏 -->
  <div class="detail-page">
    <header class="page-head">
      <button class="icon-action" aria-label="返回" @click="router.back()">‹</button>
      <h2>兼职详情</h2>
      <button class="icon-action" aria-label="收藏" @click="job && toggleFavorite()">
        <Bookmark :size="18" :stroke-width="1.8" :class="{ on: job?.favorite }" />
      </button>
    </header>

    <div class="app-scroll">
      <div class="page-content">
        <div v-if="loading" class="surface detail-skeleton">
          <div class="skeleton" style="width: 62%; height: 24px"></div>
          <div class="skeleton" style="width: 36%; height: 20px"></div>
          <div class="skeleton" style="width: 100%; height: 140px; margin-top: 12px"></div>
          <div class="skeleton" style="width: 90%; height: 14px; margin-top: 12px"></div>
          <div class="skeleton" style="width: 78%; height: 14px; margin-top: 8px"></div>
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
          <section class="surface">
            <h1 class="detail-title">{{ job.title }}</h1>
            <p class="detail-pay salary">{{ job.salary }}</p>
            <div class="meta-list">
              <span>发布者：{{ job.publisher }}</span>
              <span>地点：{{ job.location }}<template v-if="job.distance > 0"> · {{ job.distance }}m</template></span>
              <span>时间：{{ job.schedule }}</span>
            </div>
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

          <section class="surface description-section">
            <h3>工作内容</h3>
            <p>{{ job.description }}</p>
          </section>
          <section class="surface description-section">
            <h3>时间要求</h3>
            <p>{{ job.schedule }}</p>
          </section>
          <section class="surface description-section">
            <h3>地点说明</h3>
            <p>{{ job.location }}<template v-if="job.distance > 0">（距校内 {{ job.distance }}m）</template></p>
          </section>

          <section class="surface">
            <div class="review-head">
              <h3>学生评价<template v-if="reviewSummary && reviewSummary.count"> <span class="text-muted">（{{ reviewSummary.count }} 条 · 均分 {{ reviewSummary.average }}）</span></template></h3>
              <button class="btn btn-secondary btn-sm" @click="showReviewForm = !showReviewForm">写评价</button>
            </div>

            <div v-if="credibility && credibility.level !== 'none'" class="credibility" :class="'cred-' + credibility.level">
              <span class="cred-chip">{{ credibility.label }}</span>
              <span class="cred-text">{{ credibility.reason }}</span>
            </div>

            <form v-if="showReviewForm" class="review-form" @submit.prevent="submitReview">
              <div class="chips rating-row">
                <button v-for="n in 5" :key="n" type="button" class="chip" :class="{ selected: reviewForm.rating === n }" @click="reviewForm.rating = n">{{ n }} 分</button>
              </div>
              <input v-model="reviewForm.author" placeholder="昵称（选填，默认匿名同学）" maxlength="20" />
              <textarea v-model="reviewForm.text" rows="3" maxlength="300" placeholder="分享真实体验，帮助其他同学判断（300 字内）"></textarea>
              <button class="btn btn-primary btn-block" type="submit" :disabled="submittingReview">
                {{ submittingReview ? '提交中...' : '发布评价' }}
              </button>
            </form>

            <p v-if="reviewsFailed" class="text-muted reviews-error">评价加载失败，<button class="retry-link" @click="loadReviews">重试</button></p>
            <EmptyState v-else-if="reviews.length === 0" title="还没有学生评价" desc="投递后可以回来分享真实体验" />
            <article v-for="r in reviews" :key="r.id" class="review-item">
              <div class="review-item-head">
                <span class="review-author">{{ r.author }}</span>
                <span class="review-rating">{{ r.rating }} / 5</span>
              </div>
              <p class="review-text">{{ r.text }}</p>
              <p class="text-muted">{{ r.createdAt.slice(0, 10) }}</p>
            </article>
          </section>
        </template>
      </div>
    </div>

    <div v-if="job" class="fixed-actions">
      <template v-if="isOwner">
        <span class="own-hint">这是你发布的订单</span>
        <button class="btn btn-secondary" disabled>不可接单</button>
      </template>
      <template v-else>
        <button class="btn btn-secondary" @click="router.push(`/report/${job.id}`)">举报</button>
        <button v-if="job.applied && job.canChat" class="btn btn-secondary" @click="contactPublisher">联系发布者</button>
        <button v-if="level === 'green'" class="btn btn-primary" :disabled="applying" @click="primaryAction">
          {{ applying ? '提交中...' : (job.applied ? '已投递（点击撤销）' : '立即投递') }}
        </button>
        <button v-else-if="level === 'yellow'" class="btn btn-secondary" @click="showToast('建议先联系发布者核实信息，再决定是否投递')">先核实</button>
        <button v-else class="btn btn-danger" @click="primaryAction">举报该岗位</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.detail-page { min-height: 100vh; display: flex; flex-direction: column; }
.app-scroll { flex: 1; overflow-y: auto; }
.page-content { padding: 12px 12px 96px; display: flex; flex-direction: column; gap: 12px; }
.detail-skeleton { padding: 14px; display: flex; flex-direction: column; gap: 8px; }

.detail-title { margin: 0 0 4px; font-size: 20px; line-height: 1.3; font-weight: 700; }
.detail-pay { margin: 0 0 8px; font-size: 18px; line-height: 1.3; font-weight: 600; }
.meta-list { display: flex; flex-direction: column; gap: 5px; color: var(--text-secondary); font-size: 14px; }

.verdict-actions { display: flex; align-items: center; justify-content: space-between; padding: 0 2px 8px; }
.block-label { font-size: 14px; font-weight: 600; }

.description-section h3 { margin: 0 0 4px; font-size: 16px; line-height: 1.4; font-weight: 600; }
.description-section p { margin: 0; color: var(--text-secondary); font-size: 14px; line-height: 1.6; }

.review-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.review-head h3 { font-size: 16px; font-weight: 600; }
.credibility { display: flex; align-items: flex-start; gap: 8px; margin-top: 10px; }
.cred-chip {
  flex-shrink: 0;
  height: 24px;
  padding: 0 8px;
  border-radius: 8px;
  background: var(--surface-tint, #F1F2F0);
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 24px;
}
.cred-high .cred-chip { background: var(--action-primary-soft, #EAF1EE); color: var(--action-primary); }
.cred-text { font-size: 13px; line-height: 20px; color: var(--text-secondary); }
.review-form { display: flex; flex-direction: column; gap: 10px; margin-top: 12px; }
.rating-row { flex-wrap: nowrap; }
.rating-row .chip { height: 36px; }

.reviews-error { padding: 12px 0 0; }
.retry-link { color: var(--action-primary); font-weight: 600; }

.review-item { padding: 12px 0; border-top: 1px solid var(--border-subtle); margin-top: 10px; }
.review-item-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
.review-author { font-size: 13px; font-weight: 600; }
.review-rating { font-size: 12px; color: var(--risk-yellow-text); }
.review-text { font-size: 13px; color: var(--text-secondary); line-height: 1.6; margin-bottom: 4px; }

.own-hint { flex: none; font-size: 13px; color: var(--text-secondary); padding-left: 4px; }
</style>
