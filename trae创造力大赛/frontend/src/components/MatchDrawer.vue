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
const PERIODS = ['上午', '下午', '晚上'];
const SKILL_CHIPS = ['英语', '教学', '沟通', '设计', '客服'];

const state = reactive({
  days: [],
  periods: [],
  skillInput: '',
  skills: [],
  loading: false,
  result: null,
  failed: false
});

function toggle(list, value) {
  const idx = list.indexOf(value);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(value);
}

function addSkill(chip) {
  if (!state.skills.includes(chip)) state.skills.push(chip);
}

function addInputSkill() {
  const v = state.skillInput.trim();
  if (v && !state.skills.includes(v) && state.skills.length < 8) state.skills.push(v);
  state.skillInput = '';
}

function slotToRange(day, period) {
  const range = { 上午: '09:00-12:00', 下午: '14:00-18:00', 晚上: '19:00-22:00' }[period];
  return `${day}${range}`;
}

const canSubmit = computed(() => (state.days.length && state.periods.length) || state.skills.length > 0);
const hintVisible = computed(() => !canSubmit.value);

async function generate() {
  if (!canSubmit.value || state.loading) return;
  state.loading = true;
  state.failed = false;
  const timeSlots = [];
  for (const d of state.days) for (const p of state.periods) timeSlots.push(slotToRange(d, p));
  try {
    state.result = await matchJobs({ skills: state.skills, timeSlots });
  } catch (e) {
    state.failed = true;
  } finally {
    state.loading = false;
  }
}

function openJob(job) { emit('open-job', job); }
</script>

<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="open" class="drawer" role="dialog" aria-label="智能匹配">
        <header class="drawer-header">
          <h2>智能匹配</h2>
          <button class="icon-action" aria-label="关闭" @click="emit('close')">
            <X :size="20" :stroke-width="1.8" />
          </button>
        </header>

        <div class="drawer-body">
          <section>
            <h3 class="section-heading">空闲时间</h3>
            <div class="chips day-row">
              <button
                v-for="d in DAYS"
                :key="d"
                class="chip"
                :class="{ selected: state.days.includes(d) }"
                @click="toggle(state.days, d)"
              >{{ d }}</button>
            </div>
            <div class="chips time-row">
              <button
                v-for="p in PERIODS"
                :key="p"
                class="chip"
                :class="{ selected: state.periods.includes(p) }"
                @click="toggle(state.periods, p)"
              >{{ p }}</button>
            </div>
          </section>

          <section>
            <label class="field-label" for="skill-input">技能</label>
            <input id="skill-input" v-model="state.skillInput" placeholder="输入你的技能，回车添加" @keyup.enter="addInputSkill" />
            <div class="chips skill-row">
              <button v-for="s in SKILL_CHIPS" :key="s" class="chip" :class="{ selected: state.skills.includes(s) }" @click="addSkill(s)">{{ s }}</button>
            </div>
          </section>

          <button class="btn btn-primary btn-block" :disabled="!canSubmit || state.loading" @click="generate">
            {{ state.loading ? '生成中...' : '生成推荐' }}
          </button>
          <p v-if="hintVisible" class="text-muted">先选择空闲时间或技能，才能生成更准的推荐</p>
          <p v-if="state.failed" class="fail-tip">推荐暂不可用，请稍后重试</p>

          <section v-if="state.result" class="results">
            <h3 class="section-heading">推荐结果</h3>
            <p v-if="state.result.items.length === 0" class="text-muted">没有匹配到合适的兼职，试试放宽条件</p>
            <button v-for="job in state.result.items" :key="job.id" class="recommend-item" @click="openJob(job)">
              <span class="rec-head">
                <strong>{{ job.title }} · {{ job.salary }}</strong>
                <RiskBadge :level="job.risk?.level || 'green'" />
              </span>
              <span class="rec-reason">{{ job.reason }}</span>
            </button>
          </section>
        </div>
      </div>
    </Transition>
    <div v-if="open" class="drawer-mask" @click="emit('close')"></div>
  </Teleport>
</template>

<style scoped>
.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px 14px calc(16px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.day-row, .time-row, .skill-row { gap: 6px; flex-wrap: nowrap; }
.day-row .chip, .time-row .chip, .skill-row .chip { height: 36px; padding: 0 12px; font-size: 13px; }
.time-row { margin-top: 6px; }
.skill-row { margin-top: 6px; }
.field-label { display: block; margin: 0 0 6px; font-size: 14px; font-weight: 600; }
.fail-tip { color: var(--risk-red-text); font-size: 13px; }

.results { display: flex; flex-direction: column; gap: 4px; }
.recommend-item {
  display: block;
  width: 100%;
  padding: 10px 0;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
}
.rec-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.rec-head strong { font-size: 14px; font-weight: 600; }
.rec-reason { display: block; margin-top: 2px; color: var(--text-secondary); font-size: 12px; line-height: 1.5; }
</style>
