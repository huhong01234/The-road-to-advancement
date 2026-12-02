<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Check, Phone, ShieldCheck, AlertTriangle, RefreshCw } from 'lucide-vue-next';
import { getMe, publishJob, updateRole } from '../api';
import { useToast } from '../composables/useToast';

const router = useRouter();
const { showToast } = useToast();

const ROLES = [
  { key: 'student', label: '学生', cert: '学生认证' },
  { key: 'merchant', label: '商家', cert: '实名认证' },
  { key: 'parent', label: '家长', cert: '实名认证' },
  { key: 'venue', label: '场地方', cert: '实名认证' }
];
const CATEGORIES = ['家教', '校园大使', '餐饮', '促销', '客服', '线上'];
const SKILLS = ['沟通', '英语', '教学', '设计', '客服', '无经验要求'];
const LIMITS = { title: 60, salary: 40, location: 80, schedule: 80, description: 1000 };

const me = ref(null);
const loading = ref(true);
const failed = ref(false);
const switchingRole = ref(false);
const submitting = ref(false);
const blocked = ref(null); // { message }
const published = ref(null);

const form = reactive({
  title: '',
  category: '家教',
  salary: '',
  location: '',
  schedule: '',
  description: '',
  skills: []
});

const role = computed(() => me.value?.user.role || 'student');
const roleLabel = computed(() => me.value?.user.roleLabel || '学生');
const roleCert = computed(() => ROLES.find((r) => r.key === role.value)?.cert || '学生认证');
const loggedIn = computed(() => Boolean(me.value?.user?.loggedIn));
const hasPhone = computed(() => Boolean(me.value?.user.phoneMasked));
const identityOk = computed(() => {
  const status = me.value?.user.identityStatus;
  return role.value === 'student' ? status === 'student_verified' : status === 'realname_verified';
});
const missingCount = computed(() => (hasPhone.value ? 0 : 1) + (identityOk.value ? 0 : 1));
const ready = computed(() => hasPhone.value && identityOk.value);

const formFilled = computed(() =>
  form.title.trim() && form.salary.trim() && form.location.trim() && form.schedule.trim() && form.description.trim()
);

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

async function chooseRole(key) {
  if (key === role.value || switchingRole.value) return;
  switchingRole.value = true;
  try {
    const res = await updateRole(key);
    me.value.user.role = res.role;
    me.value.user.roleLabel = res.roleLabel;
    me.value.user.identityStatus = res.identityStatus;
    me.value.user.identityLabel = res.identityLabel;
    me.value.user.verified = res.verified;
  } catch (e) {
    showToast('切换身份未成功，请重试');
  } finally {
    switchingRole.value = false;
  }
}

function toggleSkill(skill) {
  const idx = form.skills.indexOf(skill);
  if (idx >= 0) form.skills.splice(idx, 1);
  else if (form.skills.length < 8) form.skills.push(skill);
}

function validate() {
  const rules = [
    ['title', '标题'],
    ['salary', '报酬'],
    ['location', '地点'],
    ['schedule', '时间'],
    ['description', '工作说明']
  ];
  for (const [key, label] of rules) {
    const value = form[key].trim();
    if (!value) { showToast(`请补全${label}`); return false; }
    if (value.length > LIMITS[key]) { showToast(`${label}不能超过 ${LIMITS[key]} 字`); return false; }
  }
  return true;
}

async function submit() {
  if (!ready.value || !formFilled.value || submitting.value) return;
  if (!validate()) return;
  submitting.value = true;
  blocked.value = null;
  try {
    const job = await publishJob({
      title: form.title.trim(),
      category: form.category,
      salary: form.salary.trim(),
      location: form.location.trim(),
      distance: 1000,
      schedule: form.schedule.trim(),
      description: form.description.trim(),
      publisher: `${roleLabel.value}发布`,
      skills: form.skills,
      timeSlots: []
    });
    published.value = job;
  } catch (e) {
    if (e.status === 403 && /PRECHECK_BLOCKED|高危/.test(`${e.message}`)) {
      blocked.value = { message: e.message };
    } else if (e.status === 403) {
      await loadMe(); // 电话/认证缺失 → 回到资料待办
    } else {
      showToast(e.message || '发布未成功，请重试');
    }
  } finally {
    submitting.value = false;
  }
}

function resetForm() {
  Object.assign(form, { title: '', category: '家教', salary: '', location: '', schedule: '', description: '', skills: [] });
  published.value = null;
  blocked.value = null;
}

onMounted(loadMe);
</script>

<template>
  <!-- 发布订单：资料待办 / 填写表单 / AI 预检拦截 / 成功 -->
  <div class="publish-page">
    <header class="publish-page-head">
      <button class="icon-action" aria-label="返回首页" @click="router.push('/')">‹</button>
      <h2>发布订单</h2>
      <span style="width: 44px"></span>
    </header>

    <div class="publish-scroll">
      <div class="publish-stack">
        <div v-if="loading" class="publish-surface">
          <div class="skeleton" style="width: 60%; height: 20px"></div>
          <div class="skeleton" style="width: 100%; height: 52px; margin-top: 12px"></div>
          <div class="skeleton" style="width: 100%; height: 52px; margin-top: 8px"></div>
        </div>

        <div v-else-if="failed" class="publish-surface">
          <p class="incomplete-title">发布资料暂时无法加载</p>
          <p class="incomplete-help">请检查网络后重试</p>
          <button class="btn btn-secondary btn-block" @click="loadMe">
            <RefreshCw :size="16" :stroke-width="1.8" /> 重新加载
          </button>
        </div>

        <template v-else>
          <!-- 未登录：先登录（游客只读） -->
          <section v-if="!loggedIn" class="publish-surface incomplete">
            <h3 class="incomplete-title">发布前请先登录</h3>
            <p class="incomplete-help">游客仅可浏览岗位与风险报告；登录账号后完善联系电话与认证即可发布。</p>
            <button class="btn btn-primary btn-block" @click="router.push('/login')">去登录</button>
            <button class="btn btn-secondary btn-block" style="margin-top: 8px" @click="router.push('/register')">注册新账号</button>
          </section>

          <template v-else>
          <!-- 发布者身份 -->
          <div class="role-row" role="tablist" aria-label="发布者身份">
            <button
              v-for="r in ROLES"
              :key="r.key"
              role="tab"
              :aria-selected="role === r.key"
              :class="{ selected: role === r.key }"
              :disabled="switchingRole"
              @click="chooseRole(r.key)"
            >{{ r.label }}</button>
          </div>

          <!-- 资料不完整 -->
          <section v-if="!ready" class="publish-surface incomplete">
            <h3 class="incomplete-title">发布前还差 <span>{{ missingCount }}</span> 项</h3>
            <p class="incomplete-help">完成以下资料后，即可提交岗位信息。</p>

            <div class="publish-todo" :class="{ done: hasPhone }">
              <span class="todo-text">
                <Phone :size="18" :stroke-width="1.8" />
                <span>联系电话待办：<em>{{ hasPhone ? '已填写' : '填写联系电话' }}</em></span>
              </span>
              <button type="button" class="todo-action" :disabled="hasPhone" @click="router.push('/me')">
                {{ hasPhone ? '已完成' : '去填写' }}
              </button>
            </div>

            <div class="publish-todo" :class="{ done: identityOk }">
              <span class="todo-text">
                <ShieldCheck :size="18" :stroke-width="1.8" />
                <span>{{ roleCert }}：<em>{{ identityOk ? '已认证' : '待认证' }}</em></span>
              </span>
              <button type="button" class="todo-action" :disabled="identityOk" @click="router.push('/me')">
                {{ identityOk ? '已完成' : '去认证' }}
              </button>
            </div>
          </section>

          <!-- 已完善资料 + 表单 -->
          <template v-else>
            <section class="publish-surface profile">
              <div class="profile-row">
                <span><strong>{{ roleLabel }}</strong> · <span class="badge green">已认证</span></span>
                <span class="subtle">{{ me.user.phoneMasked }}</span>
              </div>
            </section>

            <section v-if="published" class="publish-surface success">
              <div class="success-mark"><Check :size="24" :stroke-width="2" /></div>
              <h3 class="incomplete-title">订单已发布</h3>
              <p class="incomplete-help">「{{ published.title }}」已通过 AI 预检并进入首页订单流。</p>
              <button class="btn btn-primary btn-block" @click="router.push(`/job/${published.id}`)">查看岗位</button>
              <button class="btn btn-secondary btn-block" style="margin-top: 8px" @click="resetForm">继续发布</button>
            </section>

            <template v-else>
              <section v-if="blocked" class="blocked">
                <div class="verdict-head">
                  <strong>AI 风险拦截</strong>
                  <span class="badge red"><AlertTriangle :size="14" :stroke-width="1.8" />高危</span>
                </div>
                <p class="blocked-copy">{{ blocked.message }}</p>
                <p class="blocked-action">建议：删除风险要求，重新核对岗位信息。</p>
              </section>

              <section class="publish-surface form">
                <label class="publish-label" for="publish-title">订单标题</label>
                <input id="publish-title" v-model="form.title" class="publish-input" :maxlength="LIMITS.title" placeholder="例如：小学英语家教" />

                <span class="publish-label">岗位类型</span>
                <div class="chip-group">
                  <button v-for="c in CATEGORIES" :key="c" type="button" class="choice" :class="{ selected: form.category === c }" @click="form.category = c">{{ c }}</button>
                </div>

                <label class="publish-label" for="publish-pay">薪资或报酬</label>
                <input id="publish-pay" v-model="form.salary" class="publish-input" :maxlength="LIMITS.salary" placeholder="例如：120 元/次" />

                <label class="publish-label" for="publish-place">地点</label>
                <input id="publish-place" v-model="form.location" class="publish-input" :maxlength="LIMITS.location" placeholder="工作地点或线上" />

                <label class="publish-label" for="publish-time">时间安排</label>
                <input id="publish-time" v-model="form.schedule" class="publish-input" :maxlength="LIMITS.schedule" placeholder="例如：周三 16:00-18:00" />

                <label class="publish-label" for="publish-description">工作说明</label>
                <textarea id="publish-description" v-model="form.description" class="publish-textarea" :maxlength="LIMITS.description" placeholder="说明工作内容、要求和注意事项"></textarea>

                <span class="publish-label">技能要求</span>
                <div class="chip-group">
                  <button v-for="s in SKILLS" :key="s" type="button" class="choice" :class="{ selected: form.skills.includes(s) }" @click="toggleSkill(s)">{{ s }}</button>
                </div>

                <div class="phone-row">
                  <span>联系电话确认：<strong>{{ me.user.phoneMasked }}</strong></span>
                  <button type="button" class="btn btn-secondary btn-sm" @click="router.push('/me')">修改</button>
                </div>
              </section>

              <p v-if="!formFilled" class="subtle-note">请补全标题、报酬、地点、时间和工作说明。</p>
            </template>
          </template>
          </template>
        </template>
      </div>
    </div>

    <footer v-if="ready && !published" class="publish-footer">
      <button class="btn btn-primary btn-block" :disabled="!formFilled || submitting" @click="submit">
        {{ submitting ? 'AI 预检中...' : (formFilled ? '提交并发布' : '资料未完善，无法继续') }}
      </button>
    </footer>
  </div>
</template>

<style scoped>
.publish-page { min-height: 100vh; display: flex; flex-direction: column; }
.publish-page-head {
  height: 56px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
  position: sticky;
  top: 0;
  z-index: 30;
}
.publish-page-head h2 { font-size: 17px; font-weight: 600; }

.publish-scroll { flex: 1; overflow-y: auto; padding: 12px 12px 168px; }
.publish-stack { display: grid; gap: 12px; }

.role-row { display: flex; flex-wrap: wrap; gap: 8px; }
.role-row button {
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid #E5E7EB;
  border-radius: 8px;
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 14px;
}
.role-row button.selected {
  border-color: var(--action-primary);
  background: var(--action-primary);
  color: #fff;
  font-weight: 600;
}

.publish-surface {
  padding: 24px;
  border: 1px solid #E5E7EB;
  border-radius: 12px;
  background: #F8F9FA;
}
.publish-surface.form { display: flex; flex-direction: column; }

.incomplete-title { margin: 0; font-size: 16px; font-weight: 600; color: var(--text-primary); }
.incomplete-help { margin: 2px 0 14px; font-size: 13px; line-height: 1.55; color: #777; }

.publish-todo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 52px;
  padding: 8px 0;
  border-top: 1px solid var(--border-subtle);
}
.todo-text { display: flex; align-items: center; gap: 9px; min-width: 0; color: #555; font-size: 14px; line-height: 1.4; }
.todo-text :deep(svg) { flex: none; color: var(--action-primary); }
.todo-text em { font-style: normal; color: var(--text-primary); font-weight: 500; }
.publish-todo.done .todo-text :deep(svg) { color: #9AA5A0; }
.todo-action {
  flex: none;
  min-height: 36px;
  padding: 0 13px;
  border: 1px solid #CBD5E1;
  border-radius: 8px;
  background: var(--bg-surface);
  color: #444;
  font-size: 13px;
  font-weight: 500;
}
.todo-action:hover:not(:disabled) { border-color: var(--action-primary); color: var(--action-primary); }
.publish-todo.done .todo-action { border-color: #E5E7EB; color: #9AA5A0; }

.profile-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14px; }
.profile-row .badge.green {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--risk-green-bg);
  color: var(--risk-green-text);
  font-size: 12px;
  font-weight: 600;
}
.subtle { color: var(--text-muted); font-size: 12px; }

.publish-label { display: block; margin: 10px 0 4px; font-size: 13px; font-weight: 600; }
.publish-input, .publish-textarea {
  display: block;
  width: 100%;
  min-height: 44px;
  padding: 10px;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-surface);
  color: var(--text-primary);
}
.publish-textarea { min-height: 78px; }

.chip-group { display: flex; flex-wrap: wrap; gap: 6px; }
.choice {
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid #E5E7EB;
  border-radius: 8px;
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 14px;
}
.choice.selected { border-color: var(--action-primary); background: var(--action-primary); color: #fff; font-weight: 600; }

.phone-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px; margin-top: 14px; font-size: 13px; color: var(--text-secondary); }

.blocked {
  padding: 12px;
  border: 1px solid var(--risk-red);
  border-radius: 12px;
  background: var(--risk-red-bg);
  color: var(--risk-red-text);
}
.blocked .verdict-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.blocked-copy { margin: 8px 0 0; font-size: 14px; line-height: 1.5; font-weight: 500; }
.blocked-action { margin: 8px 0 0; font-size: 14px; font-weight: 600; }

.success { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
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

.subtle-note { color: var(--text-secondary); font-size: 12px; padding: 0 2px; }

.publish-footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(64px + env(safe-area-inset-bottom));
  max-width: 430px;
  margin: 0 auto;
  padding: 10px 12px;
  background: var(--bg-surface);
  border-top: 1px solid var(--border-subtle);
  z-index: 35;
}
</style>
