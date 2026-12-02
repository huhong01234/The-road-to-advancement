<script setup>
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { loginAccount, registerAccount } from '../api';
import { useToast } from '../composables/useToast';

const route = useRoute();
const router = useRouter();
const { showToast } = useToast();

const mode = computed(() => (route.path === '/register' ? 'register' : 'login'));
const isRegister = computed(() => mode.value === 'register');

const form = reactive({ nickname: '', account: '', password: '', confirm: '' });
const submitting = ref(false);
const error = ref('');

const PHONE_RE = /^1\d{10}$/;

const formReady = computed(() => {
  const phoneOk = PHONE_RE.test(form.account.trim());
  const passwordOk = form.password.length >= 6 && form.password.length <= 32;
  if (!isRegister.value) return phoneOk && passwordOk;
  return phoneOk && passwordOk && form.confirm.length >= 6;
});

function validate() {
  if (!PHONE_RE.test(form.account.trim())) return '请输入正确的 11 位手机号';
  if (form.password.length < 6 || form.password.length > 32) return '密码长度需为 6–32 位';
  if (isRegister.value && form.password !== form.confirm) return '两次输入的密码不一致';
  if (isRegister.value && form.nickname.trim().length > 12) return '昵称不能超过 12 字';
  return '';
}

async function submit() {
  if (submitting.value) return;
  error.value = validate();
  if (error.value) return;

  submitting.value = true;
  try {
    if (isRegister.value) {
      await registerAccount({
        account: form.account.trim(),
        password: form.password,
        nickname: form.nickname.trim()
      });
      showToast('账号创建成功');
    } else {
      await loginAccount({ account: form.account.trim(), password: form.password });
      showToast('登录成功');
    }
    router.push('/me');
  } catch (e) {
    error.value = e.message || '操作失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}

function switchMode() {
  error.value = '';
  router.replace(isRegister.value ? '/login' : '/register');
}
</script>

<template>
  <div class="auth-page">
    <header class="page-head">
      <button class="icon-action" aria-label="返回" @click="router.back()">‹</button>
      <h2>{{ isRegister ? '创建账号' : '登录' }}</h2>
      <span style="width: 44px"></span>
    </header>

    <div class="app-scroll">
      <div class="page-content auth-content">
        <p class="auth-intro text-secondary">
          {{ isRegister ? '注册后可跨设备保留收藏、投递与发布记录' : '登录后同步你的收藏、投递与发布记录' }}
        </p>

        <form class="auth-form" @submit.prevent="submit">
          <label v-if="isRegister" class="field">
            <span class="field-label">昵称（选填）</span>
            <input v-model="form.nickname" maxlength="12" placeholder="默认：校园用户" autocomplete="nickname" />
          </label>

          <label class="field">
            <span class="field-label">手机号</span>
            <input
              v-model="form.account"
              type="tel"
              inputmode="numeric"
              maxlength="11"
              placeholder="11 位手机号"
              autocomplete="username"
            />
          </label>

          <label class="field">
            <span class="field-label">密码</span>
            <input
              v-model="form.password"
              type="password"
              maxlength="32"
              placeholder="6–32 位"
              :autocomplete="isRegister ? 'new-password' : 'current-password'"
            />
          </label>

          <label v-if="isRegister" class="field">
            <span class="field-label">确认密码</span>
            <input v-model="form.confirm" type="password" maxlength="32" placeholder="再输入一次" autocomplete="new-password" />
          </label>

          <p v-if="error" class="form-error" role="alert">{{ error }}</p>

          <button class="btn btn-primary btn-block auth-submit" type="submit" :disabled="submitting || !formReady">
            {{ submitting ? '处理中...' : isRegister ? '创建账号' : '登录' }}
          </button>

          <button class="switch-link" type="button" @click="switchMode">
            {{ isRegister ? '已有账号？去登录' : '还没有账号？去注册' }}
          </button>
        </form>

        <p class="auth-note">无需登录也可浏览岗位，登录仅用于同步个人记录</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-page { min-height: 100%; display: flex; flex-direction: column; background: var(--bg-page); }

/* 标题区：与返回箭头垂直居中，上下留白 */
.auth-page .page-head { height: 64px; padding-top: 8px; }
.auth-page .page-head h2 { font-size: 20px; font-weight: 600; color: #1D1D1F; }

.auth-content { padding-top: 24px; }

/* 三级信息：顶部说明（14px / 二级灰），与表单间隔 32px */
.auth-intro {
  margin: 0 0 32px;
  font-size: 14px;
  line-height: 1.6;
  color: #6E6E73;
}

.auth-form { display: flex; flex-direction: column; }

/* 标签与输入框 8px；相邻表单项 20px */
.field { display: flex; flex-direction: column; gap: 8px; }
.field + .field { margin-top: 20px; }
.field-label { font-size: 15px; font-weight: 400; color: #1D1D1F; }

.auth-form input {
  width: 100%;
  padding: 15px 14px;
  min-height: 50px;
  font-size: 15px;
  color: #1D1D1F;
  background: #FFFFFF;
  border: 1px solid #D2D2D7;
  border-radius: 12px;
  outline: none;
  transition: border-color 160ms ease-out;
}
.auth-form input::placeholder { color: #999999; }
.auth-form input:focus,
.auth-form input:focus-visible {
  border-color: var(--action-primary);
  outline: none;
}

.form-error { margin-top: 16px; font-size: 13px; color: var(--risk-red, #B8524A); }

/* 主按钮：与输入框同圆角，极淡柔和阴影，禁用态降透明 */
.auth-submit {
  margin-top: 32px;
  height: 50px;
  font-size: 15px;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(47, 122, 101, 0.16);
}
.auth-submit:disabled { opacity: 0.55; box-shadow: none; }

/* 注册/登录切换链接：同色系更浅，点击变深 */
.switch-link {
  margin-top: 20px;
  align-self: center;
  padding: 4px 0;
  background: none;
  border: 0;
  font-size: 15px;
  color: #4F8F7B;
  transition: color 160ms ease-out;
}
.switch-link:hover { color: #3B7A66; }
.switch-link:active { color: #255A4C; }

/* 四级信息：底部长句 13px，比顶部说明更弱但不至于看不清 */
.auth-note {
  margin-top: 24px;
  font-size: 13px;
  line-height: 1.6;
  text-align: center;
  color: #86868B;
}
</style>
