<script setup>
import { computed, ref } from 'vue';
import { RefreshCw, Copy } from 'lucide-vue-next';
import { inspectText } from '../api';
import { useToast } from '../composables/useToast';
import RiskVerdictPanel from '../components/RiskVerdictPanel.vue';
import EmptyState from '../components/EmptyState.vue';

const { showToast } = useToast();

const text = ref('');
const result = ref(null);
const inspecting = ref(false);
const failed = ref(false);

const SAMPLES = [
  { label: '押金骗局', text: '急招线上打字员，缴纳 288 元押金即可上岗，完工退还，日结 300 元。' },
  { label: '刷单返利', text: '足不出户，日赚百元，先垫付刷单本金，完成任务连单返利，多做多得。' },
  { label: '境外高薪', text: '高薪境外兼职，包机票住宿，带人一起赚，发展下线另有奖励。' },
  { label: '正常岗位', text: '星火教育招聘校内英语家教，120 元/次，周三周五下午辅导五年级学生英语。' }
];

const canInspect = computed(() => text.value.trim().length > 0 && !inspecting.value);

async function inspect() {
  if (!canInspect.value) return;
  inspecting.value = true;
  failed.value = false;
  try {
    result.value = await inspectText(text.value.trim());
  } catch (e) {
    failed.value = true; // 体检失败空态，输入文本保留
  } finally {
    inspecting.value = false;
  }
}

async function copyResult() {
  if (!result.value) return;
  const summary = `风险等级：${{ red: '高危', yellow: '存疑', green: '可信' }[result.value.level]}\n命中标签：${result.value.tags.join('、') || '无'}\nAI 结论：${result.value.reason}\n建议：${result.value.advice}`;
  try {
    await navigator.clipboard.writeText(summary);
    showToast('已复制体检结果');
  } catch (e) {
    showToast('复制失败，请手动选择文本');
  }
}
</script>

<template>
  <!-- 自由文本体检页（UI设计文档 §5.4） -->
  <div class="page inspect-page">
    <h1 class="page-title">自由文本体检</h1>

    <section class="card input-block">
      <textarea
        v-model="text"
        rows="7"
        maxlength="2000"
        placeholder="粘贴兼职广告、群消息或朋友圈文案"
        aria-label="待体检文本"
      ></textarea>
      <div class="chips sample-chips">
        <button v-for="s in SAMPLES" :key="s.label" class="chip" @click="text = s.text">{{ s.label }}</button>
      </div>
    </section>

    <button class="btn btn-primary inspect-btn" :disabled="!canInspect" @click="inspect">
      {{ inspecting ? '体检中...' : '开始体检' }}
    </button>

    <EmptyState
      v-if="failed"
      :icon="RefreshCw"
      title="暂无法体检，请稍后重试"
      action-text="重新体检"
      @action="inspect"
    />

    <section v-if="result" class="result-block">
      <RiskVerdictPanel :risk="result" />
      <button class="btn btn-secondary copy-btn" @click="copyResult">
        <Copy :size="16" :stroke-width="2" /> 复制结果
      </button>
    </section>
  </div>
</template>

<style scoped>
.page-title { font-size: 20px; font-weight: 700; }
.input-block { padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.sample-chips { flex-wrap: nowrap; }
.inspect-btn { width: 100%; }
.result-block { display: flex; flex-direction: column; gap: 10px; }
.copy-btn { width: 100%; }
</style>
