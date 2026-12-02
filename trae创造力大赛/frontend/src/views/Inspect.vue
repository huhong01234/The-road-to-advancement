<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { RefreshCw, Copy, X } from 'lucide-vue-next';
import { inspectText } from '../api';
import { useToast } from '../composables/useToast';
import RiskVerdictPanel from '../components/RiskVerdictPanel.vue';
import EmptyState from '../components/EmptyState.vue';

const router = useRouter();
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
    failed.value = true;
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
  <!-- 自由文本体检 -->
  <div class="checkup-page">
    <header class="page-head">
      <h2>自由文本体检</h2>
      <button class="icon-action" aria-label="返回首页" @click="router.push('/')">
        <X :size="18" :stroke-width="1.8" />
      </button>
    </header>

    <div class="app-scroll">
      <div class="page-content">
        <section class="surface">
          <label class="field-label" for="ad-text">兼职广告内容</label>
          <textarea id="ad-text" v-model="text" class="textarea ad-textarea" maxlength="2000" placeholder="粘贴兼职广告、群消息或朋友圈文案"></textarea>
          <div class="example-chips">
            <button v-for="s in SAMPLES" :key="s.label" class="chip" @click="text = s.text">{{ s.label }}</button>
          </div>
        </section>

        <button class="btn btn-primary btn-block" :disabled="!canInspect" @click="inspect">
          {{ inspecting ? '体检中...' : '开始体检' }}
        </button>

        <EmptyState
          v-if="failed"
          :icon="RefreshCw"
          title="暂无法体检，请稍后重试"
          action-text="重新体检"
          @action="inspect"
        />

        <template v-if="result">
          <RiskVerdictPanel :risk="result" />
          <button class="btn btn-secondary btn-block" @click="copyResult">
            <Copy :size="16" :stroke-width="1.8" /> 复制结果
          </button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.checkup-page { min-height: 100vh; display: flex; flex-direction: column; }
.app-scroll { flex: 1; overflow-y: auto; }
.page-content { padding: 12px 12px 88px; display: flex; flex-direction: column; gap: 12px; }

.surface { padding: 14px; }
.field-label { display: block; margin: 0 0 6px; font-size: 14px; font-weight: 600; }
.ad-textarea { min-height: 160px; }
.example-chips { display: flex; gap: 6px; overflow-x: auto; margin-top: 8px; scrollbar-width: none; }
.example-chips::-webkit-scrollbar { display: none; }
.example-chips .chip { height: 32px; padding: 0 10px; font-size: 12px; }
</style>
