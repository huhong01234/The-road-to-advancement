<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { RefreshCw, UserRound, ShieldCheck, Phone, BadgeCheck, MessageSquare } from 'lucide-vue-next';
import { getMe, saveContact, updateRole, verifyIdentity, unfavoriteJob, logoutAccount } from '../api';
import { useToast } from '../composables/useToast';
import JobCard from '../components/JobCard.vue';
import RiskBadge from '../components/RiskBadge.vue';
import EmptyState from '../components/EmptyState.vue';

const router = useRouter();
const { showToast } = useToast();

const ROLES = [
  { key: 'student', label: '学生' },
  { key: 'merchant', label: '商家' },
  { key: 'parent', label: '家长' },
  { key: 'venue', label: '场地方' }
];

const me = ref(null);
const loading = ref(true);
const failed = ref(false);
const verifying = ref(false);
const switching = ref(false);
const savingPhone = ref(false);
const loggingOut = ref(false);
const editingPhone = ref(false);
const phoneInput = ref('');
const tab = ref('favorites');

const TABS = [
  { key: 'favorites', label: '收藏' },
  { key: 'applications', label: '已投递' },
  { key: 'reports', label: '举报记录' },
  { key: 'myJobs', label: '我的发布' }
];

const role = computed(() => me.value?.user.role || 'student');
const roleLabel = computed(() => me.value?.user.roleLabel || '学生');
const certLabel = computed(() => (role.value === 'student' ? '学生认证' : '实名认证'));
const identityOk = computed(() => me.value?.user.identityStatus && me.value.user.identityStatus !== 'none');
const phoneMasked = computed(() => me.value?.user.phoneMasked || '');

const STATUS_TEXT = { applied: '已投递', cancelled: '已撤销' };

async function loadMe() {
  failed.value = false;
  try {
    me.value = await getMe();
    phoneInput.value = '';
    editingPhone.value = !me.value.user.phoneMasked;
  } catch (e) {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function doSavePhone() {
  if (savingPhone.value) return;
  savingPhone.value = true;
  try {
    const res = await saveContact(phoneInput.value.trim());
    me.value.user.phoneMasked = res.phoneMasked;
    editingPhone.value = false;
    phoneInput.value = '';
    showToast('联系电话已保存');
  } catch (e) {
    showToast(e.message || '保存失败，请检查手机号');
  } finally {
    savingPhone.value = false;
  }
}

async function doLogout() {
  if (loggingOut.value) return;
  loggingOut.value = true;
  try {
    await logoutAccount();
    await loadMe();
    showToast('已退出登录');
  } catch (e) {
    showToast('退出失败，请重试');
  } finally {
    loggingOut.value = false;
  }
}

async function chooseRole(key) {
  if (key === role.value || switching.value) return;
  switching.value = true;
  try {
    const res = await updateRole(key);
    me.value.user.role = res.role;
    me.value.user.roleLabel = res.roleLabel;
    me.value.user.identityStatus = res.identityStatus;
    me.value.user.identityLabel = res.identityLabel;
    me.value.user.verified = res.verified;
    showToast(`已切换为${res.roleLabel}`);
  } catch (e) {
    showToast('切换身份未成功，请重试');
  } finally {
    switching.value = false;
  }
}

async function doVerify() {
  if (verifying.value) return;
  verifying.value = true;
  try {
    await verifyIdentity(role.value === 'student' ? 'student' : 'realname');
    await loadMe();
    showToast(`${certLabel.value}成功`);
  } catch (e) {
    showToast('认证未成功，请重试');
  } finally {
    verifying.value = false;
  }
}

async function toggleFavorite(job) {
  try {
    await unfavoriteJob(job.id);
    me.value.favorites = me.value.favorites.filter((f) => f.id !== job.id);
  } catch (e) {
    showToast('操作未成功，请重试');
  }
}

function openDetail(job) { router.push(`/job/${job.id}`); }
function openReport(job) { router.push(`/report/${job.id}`); }

onMounted(loadMe);
</script>

<template>
  <!-- 我的：用户资料 / 电话与认证 / 收藏·投递·举报·发布 -->
  <div class="me-page">
    <header class="page-head">
      <h2>我的</h2>
      <span style="width: 44px"></span>
    </header>

    <div class="app-scroll">
      <div class="page-content">
        <div v-if="loading" class="skeleton" style="height: 120px; border-radius: 12px"></div>

        <EmptyState
          v-else-if="failed"
          :icon="RefreshCw"
          title="个人信息暂时无法加载"
          desc="请检查网络后重试"
          action-text="重新加载"
          @action="loadMe"
        />

        <template v-else-if="me">
          <section class="surface account-card">
            <div class="account-row">
              <div class="account-info">
                <strong>{{ me.user.loggedIn ? me.user.nickname : '未登录' }}</strong>
                <div class="text-muted">
                  {{ me.user.loggedIn ? me.user.accountMasked : '登录后可跨设备同步记录' }}
                </div>
              </div>
              <button v-if="me.user.loggedIn" class="btn btn-secondary btn-sm" :disabled="loggingOut" @click="doLogout">
                {{ loggingOut ? '退出中...' : '退出登录' }}
              </button>
              <div v-else class="account-actions">
                <button class="btn btn-secondary btn-sm" @click="router.push('/login')">登录</button>
                <button class="btn btn-primary btn-sm" @click="router.push('/register')">注册</button>
              </div>
            </div>
          </section>

          <template v-if="me.user.loggedIn">
          <button class="surface entry-row" @click="router.push('/messages')">
            <span class="entry-icon"><MessageSquare :size="18" :stroke-width="1.8" /></span>
            <span class="entry-main">
              <strong>我的消息</strong>
              <span class="text-muted">与发布者或投递者沟通工作细节</span>
            </span>
            <span class="entry-arrow">›</span>
          </button>

          <section class="surface">
            <div class="user-profile">
              <div class="avatar"><UserRound :size="24" :stroke-width="1.8" /></div>
              <div class="user-info">
                <strong>{{ roleLabel }}</strong>
                <div class="text-muted">
                  <template v-if="identityOk">{{ me.user.identityLabel }}已完成</template>
                  <template v-else>{{ certLabel }}待完成</template>
                </div>
              </div>
              <span v-if="identityOk" class="verified-badge"><BadgeCheck :size="14" :stroke-width="1.8" /> 已认证</span>
            </div>

            <div class="role-row">
              <button
                v-for="r in ROLES"
                :key="r.key"
                class="role-chip"
                :class="{ selected: role === r.key }"
                :disabled="switching"
                @click="chooseRole(r.key)"
              >{{ r.label }}</button>
            </div>
          </section>

          <section class="surface">
            <h3 class="section-heading">联系电话</h3>
            <div v-if="!editingPhone && phoneMasked" class="phone-saved">
              <span class="phone-value"><Phone :size="16" :stroke-width="1.8" /> {{ phoneMasked }}</span>
              <button class="btn btn-secondary btn-sm" @click="editingPhone = true">修改</button>
            </div>
            <template v-else>
              <input v-model="phoneInput" type="tel" inputmode="numeric" maxlength="11" placeholder="请输入 11 位手机号" />
              <button class="btn btn-primary btn-block phone-save" :disabled="savingPhone || phoneInput.trim().length !== 11" @click="doSavePhone">
                {{ savingPhone ? '保存中...' : '保存联系电话' }}
              </button>
            </template>
            <p class="text-muted phone-tip">仅用于岗位对接，对外展示时自动脱敏。</p>
          </section>

          <section class="surface">
            <h3 class="section-heading">{{ certLabel }}</h3>
            <div v-if="identityOk" class="cert-done">
              <span class="badge green"><BadgeCheck :size="14" :stroke-width="1.8" /> 已认证</span>
              <span class="text-muted">{{ me.user.identityLabel }}</span>
            </div>
            <template v-else>
              <p class="text-secondary cert-desc">
                {{ role === 'student' ? '发布与投递前需完成本校学生认证（演示环境模拟认证）。' : '校外发布者需完成实名认证（演示环境模拟认证）。' }}
              </p>
              <button class="btn btn-primary btn-block" :disabled="verifying" @click="doVerify">
                <ShieldCheck :size="16" :stroke-width="1.8" />
                {{ verifying ? '认证中...' : `模拟${certLabel}` }}
              </button>
            </template>
          </section>

          <nav class="tabs">
            <button v-for="t in TABS" :key="t.key" class="tab" :class="{ active: tab === t.key }" @click="tab = t.key">
              <span>{{ t.label }}</span>
              <span class="tab-count">
                {{ t.key === 'favorites' ? me.favorites.length : t.key === 'applications' ? me.applications.filter(a => a.applied).length : t.key === 'reports' ? me.reports.length : me.myJobs.length }}
              </span>
            </button>
          </nav>

          <template v-if="tab === 'favorites'">
            <EmptyState v-if="me.favorites.length === 0" title="还没有收藏兼职" desc="看到想去的岗位先收藏，方便对比" />
            <JobCard
              v-for="job in me.favorites"
              :key="job.id"
              :job="job"
              @open="openDetail"
              @favorite="toggleFavorite"
              @apply="openDetail"
              @report="openReport"
            />
          </template>

          <template v-else-if="tab === 'applications'">
            <EmptyState v-if="me.applications.length === 0" title="还没有投递记录" desc="去首页接单台看看靠谱兼职" />
            <section v-else class="surface list-card">
              <button v-for="a in me.applications" :key="a.id" class="list-row" @click="openDetail(a.job)">
                <span class="row-main">
                  <span class="row-title">{{ a.job.title }}</span>
                  <span class="text-muted">{{ a.job.salary }} · {{ a.job.publisher }}</span>
                </span>
                <span class="status-pill" :data-status="a.status">{{ STATUS_TEXT[a.status] || a.status }}</span>
              </button>
            </section>
          </template>

          <template v-else-if="tab === 'reports'">
            <EmptyState v-if="me.reports.length === 0" title="还没有举报记录" desc="发现可疑岗位时果断举手" />
            <section v-else class="surface list-card">
              <button v-for="r in me.reports" :key="r.id" class="list-row" @click="r.jobId && router.push(`/job/${r.jobId}`)">
                <span class="row-main">
                  <span class="row-title">{{ r.jobTitle || '已下架岗位' }}</span>
                  <span class="text-muted">原因：{{ r.reason }}<template v-if="r.note"> · {{ r.note }}</template></span>
                </span>
                <span class="status-pill reported">已提交</span>
              </button>
            </section>
          </template>

          <template v-else>
            <EmptyState v-if="me.myJobs.length === 0" title="还没有发布过订单" desc="到发布页发布第一份校园兼职" action-text="去发布" @action="router.push('/publish')" />
            <section v-else class="surface list-card">
              <button v-for="job in me.myJobs" :key="job.id" class="list-row" @click="openDetail(job)">
                <span class="row-main">
                  <span class="row-title">{{ job.title }}</span>
                  <span class="text-muted">{{ job.salary }} · {{ job.schedule }}</span>
                </span>
                <RiskBadge :level="job.risk?.level || 'green'" />
              </button>
            </section>
          </template>
          </template>

          <EmptyState
            v-else
            :icon="UserRound"
            title="登录后解锁全部功能"
            desc="游客可浏览岗位与风险报告；收藏、投递、举报、评价、认证与发布需登录后使用"
            action-text="去登录"
            @action="router.push('/login')"
          />
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.me-page { min-height: 100vh; display: flex; flex-direction: column; }
.app-scroll { flex: 1; overflow-y: auto; }
.page-content { padding: 12px 12px 88px; display: flex; flex-direction: column; gap: 12px; }

.surface { padding: 14px; }
.section-heading { font-size: 16px; font-weight: 600; margin-bottom: 10px; }

.user-profile { display: flex; align-items: center; gap: 12px; }
.avatar {
  width: 48px;
  height: 48px;
  flex: none;
  display: grid;
  place-items: center;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-page);
  color: var(--text-secondary);
}
.user-info { flex: 1; min-width: 0; }
.user-info strong { font-size: 16px; }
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

.role-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.role-chip {
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid #E7EAE6;
  border-radius: 8px;
  background: var(--surface-tint);
  color: var(--text-secondary);
  font-size: 13px;
}
.role-chip.selected { background: var(--action-primary); border-color: var(--action-primary); color: #fff; font-weight: 600; }

.phone-saved { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.phone-value { display: inline-flex; align-items: center; gap: 6px; font-size: 15px; font-weight: 600; }
.phone-save { margin-top: 10px; }
.phone-tip { margin-top: 8px; }

.cert-done { display: flex; align-items: center; gap: 8px; }
.cert-desc { font-size: 13px; line-height: 1.6; margin-bottom: 10px; }

.tabs { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tab {
  flex: none;
  height: 40px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid #E7EAE6;
  border-radius: 8px;
  background: var(--surface-tint);
  color: var(--text-secondary);
  font-size: 13px;
}
.tab.active { background: var(--action-primary); border-color: var(--action-primary); color: #fff; font-weight: 600; }
.tab-count { font-size: 11px; opacity: .75; }

.list-card { padding: 4px 14px; }
.list-row {
  width: 100%;
  min-height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
}
.list-row:last-child { border-bottom: 0; }
.row-main { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.row-title { font-size: 14px; font-weight: 600; }
.status-pill {
  flex: none;
  padding: 3px 8px;
  border-radius: 6px;
  background: #EAECF0;
  color: var(--text-secondary);
  font-size: 12px;
  white-space: nowrap;
}
.status-pill[data-status='applied'] { background: var(--action-primary-soft); color: var(--action-primary); font-weight: 600; }
.status-pill[data-status='cancelled'] { background: #EAECF0; color: var(--text-muted); }
.status-pill.reported { background: var(--risk-red-bg); color: var(--risk-red-text); }

.account-card { padding: 14px; }
.account-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.account-info { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.account-actions { display: flex; gap: 8px; flex: none; }

.entry-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px;
  text-align: left;
}
.entry-icon {
  width: 36px;
  height: 36px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: var(--action-primary-soft);
  color: var(--action-primary);
}
.entry-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.entry-main strong { font-size: 14px; font-weight: 600; }
.entry-arrow { flex: none; color: var(--text-muted); font-size: 18px; line-height: 1; }
</style>
