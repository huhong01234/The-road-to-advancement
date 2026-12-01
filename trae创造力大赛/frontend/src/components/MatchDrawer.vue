<script setup>
import { computed, reactive, ref } from 'vue';
import { X } from 'lucide-vue-next';
import { matchJobs } from '../api';
import { useToast } from '../composables/useToast';
import RiskBadge from './RiskBadge.vue';

const props = defineProps({ open: Boolean });
const emit = defineEmits(['close', 'open-job']);
const { showToast } = useToast();

const DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const PERIODS = ['上午', '下午', '晚'];

const state = reactive({
  slots: [], // '周三-下午'
  skillInput: '',
  skills: [],
  loading: false,
  result: null,
  failed: false
});

const SKILL_CHIPS = ['英语', '教学', '沟通', '设计', '客服'];

function toggleSlot(day, period) {
  const key = `${day}-${period}`;
  const idx = state.slots.indexOf(key);
  if (idx >= 0) state.slots.splice(idx, 1);
  else state.slots.push(key);
}

function addSkill(chip) {
  if (!state.skills.includes(chip)) state.skills.push(chip);
}
function addInputSkill() {
  const v = state.skillInput.trim();
  if (v && !state.skills.includes(v)) state.skills.push(v);
  state.skillInput = '';
}

/** '周三-下午' → '周三09:00-12:00' 等可解析时段 */
function slotToRange(key) {
  const [day, period] = key.split('-');
  const range = { 上午: '09:00-12:00', 下午: '14:00-18:00', 晚: '19:00-22:00' }[period];
  return `${day}${range}`;
}

const canSubmit = computed(() => state.slots.length > 0 || state.skills.length > 0);

async function generate() {
  if (!canSubmit.value || state.loading) return;
  state.loading = true;
  state.failed = false;
  try {
    const data = await matchJobs({
      skills: state.skills,
      timeSlots: state.slots.map(slotToRange)
    });
    state.result = data;
  } catch (e) {
    state.failed = true; // 推荐暂不可用，保留已选条件
  } finally {
    state.loading = false;
  }
}

function openJob(job) {
  emit('open-job', job);
}
</script>

<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="open" class="drawer" role="dialog" aria-label="智能匹配">
        <header class="drawer-head">
          <span class="drawer-title">智能匹配</span>
          <button class="close-btn" aria-label="关闭智能匹配" @click="emit('close')">
            <X :size="20" :stroke-width="2" />
          </button>
        </header>

        <div class="drawer-body">
          <section class="form-block">
            <h4 class="block-title">空闲时间</h4>
            <div class="slot-grid">
              <div class="slot-day" v-for="day in DAYS" :key="day">
                <span class="day-label">{{ day }}</span>
                <button
                  v-for="p in PERIODS"
                  :key="`${day}-${p}`"
                  class="chip"
                  :class="{ active: state.slots.includes(`${day}-${p}`) }"
                  @click="toggleSlot(day, p)"
                >
                  {{ p }}
                </button>
              </div>
            </div>
          </section>

          <section class="form-block">
            <h4 class="block-title">技能</h4>
            <div class="skill-input-row">
              <input
                v-model="state.skillInput"
                placeholder="输入技能后回车添加"
                @keyup.enter="addInputSkill"
                aria-label="技能输入"
              />
            </div>
            <div class="chips">
              <button v-for="s in SKILL_CHIPS" :key="s" class="chip" :class="{ active: state.skills.includes(s) }" @click="addSkill(s)">{{ s }}</button>
              <button v-for="s in state.skills.filter(x => !SKILL_CHIPS.includes(x))" :key="s" class="chip active">{{ s }}</button>
            </div>
          </section>

          <button class="btn btn-primary generate-btn" :disabled="!canSubmit || state.loading" @click="generate">
            {{ state.loading ? '生成中...' : '生成推荐' }}
          </button>
          <p v-if="!canSubmit" class="text-muted guide">先选择空闲时间或技能，才能生成更准的推荐</p>

          <div v-if="state.failed" class="fail-tip">推荐暂不可用</div>

          <div v-if="state.result" class="match-result">
            <p class="result-count text-muted" v-if="state.result.items.length === 0">没有匹配到合适的兼职，试试放宽条件</p>
            <article v-for="job in state.result.items" :key="job.id" class="card match-item" @click="openJob(job)">
              <div class="match-head">
                <span class="match-title">{{ job.title }}</span>
                <RiskBadge :level="job.risk?.level || 'green'" />
              </div>
              <p class="match-reason">{{ job.reason }}</p>
              <p class="match-meta text-muted">{{ job.salary }} · {{ job.schedule }}</p>
            </article>
          </div>
        </div>
      </div>
    </Transition>
    <div v-if="open" class="drawer-mask" @click="emit('close')"></div>
  </Teleport>
</template>

<style scoped>
.drawer-head {
  flex: 0 0 auto;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
}
.drawer-title { font-size: 16px; font-weight: 700; }
.close-btn { width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; color: var(--text-secondary); }

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.block-title { font-size: 14px; font-weight: 600; margin-bottom: 8px; }

.slot-grid { display: flex; flex-direction: column; gap: 6px; }
.slot-day { display: flex; align-items: center; gap: 8px; }
.day-label { font-size: 12px; color: var(--text-secondary); width: 30px; flex: 0 0 auto; }

.skill-input-row { margin-bottom: 8px; }

.generate-btn { width: 100%; }
.guide { text-align: center; margin-top: 8px; }
.fail-tip { text-align: center; padding: 12px; color: var(--risk-red-text); background: var(--risk-red-bg); border-radius: 8px; font-size: 13px; }

.match-result { display: flex; flex-direction: column; gap: 10px; }
.result-count { padding: 12px 0; text-align: center; }
.match-item { padding: 12px; display: flex; flex-direction: column; gap: 6px; cursor: pointer; }
.match-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.match-title { font-size: 15px; font-weight: 600; }
.match-reason { font-size: 13px; color: var(--text-primary); }
.match-meta { font-size: 12px; }
</style>
