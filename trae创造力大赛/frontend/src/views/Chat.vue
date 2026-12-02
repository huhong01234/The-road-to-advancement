<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Send } from 'lucide-vue-next';
import { getMessages, sendMessage, markConversationRead } from '../api';
import { useToast } from '../composables/useToast';

const route = useRoute();
const router = useRouter();
const { showToast } = useToast();

const conversation = ref(null);
const items = ref([]);
const loading = ref(true);
const failed = ref(false);
const sending = ref(false);
const draft = ref('');
const scroller = ref(null);

let timer = null;
let lastKey = '';

function scrollToBottom() {
  nextTick(() => {
    if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight;
  });
}

function nearBottom() {
  const el = scroller.value;
  if (!el) return true;
  return el.scrollHeight - el.scrollTop - el.clientHeight < 80;
}

async function load({ silent = false } = {}) {
  try {
    const data = await getMessages(route.params.id);
    const key = data.items.length ? `${data.items.length}:${data.items[data.items.length - 1].id}` : '0';
    const changed = key !== lastKey;
    const atBottom = nearBottom();

    conversation.value = data.conversation;
    if (changed) {
      items.value = data.items;
      lastKey = key;
      if (!silent || atBottom) scrollToBottom();
    }
    failed.value = false;
    await markConversationRead(route.params.id);
  } catch (e) {
    if (e.status === 401) return;
    if (!silent) failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function submit() {
  const content = draft.value.trim();
  if (!content || sending.value) return;
  sending.value = true;
  try {
    const msg = await sendMessage(route.params.id, content);
    draft.value = '';
    items.value = [...items.value, msg];
    lastKey = `${items.value.length}:${msg.id}`;
    scrollToBottom();
  } catch (e) {
    showToast(e.message || '发送失败，请重试');
  } finally {
    sending.value = false;
  }
}

function onKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    submit();
  }
}

onMounted(async () => {
  await load();
  scrollToBottom();
  timer = setInterval(() => load({ silent: true }), 3000);
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});
</script>

<template>
  <div class="chat-page">
    <header class="chat-head">
      <button class="icon-action" aria-label="返回" @click="router.back()">‹</button>
      <div class="chat-title">
        <strong>{{ conversation?.peerNickname || '站内沟通' }}</strong>
        <span>{{ conversation?.jobTitle || '' }}</span>
      </div>
      <span style="width: 44px"></span>
    </header>

    <div v-if="loading" class="chat-body">
      <div class="skeleton" style="height: 40px; width: 60%; border-radius: 12px"></div>
      <div class="skeleton" style="height: 40px; width: 45%; border-radius: 12px; margin-left: auto; margin-top: 12px"></div>
    </div>

    <div v-else-if="failed" class="chat-body empty">
      <p class="text-muted">消息加载失败</p>
      <button class="btn btn-secondary btn-sm" @click="load()">重新加载</button>
    </div>

    <div v-else ref="scroller" class="chat-body">
      <p class="chat-tip">请勿在此索要或发送转账、银行卡、验证码等信息。</p>

      <p v-if="items.length === 0" class="chat-empty text-muted">
        已开通站内沟通，先介绍一下自己或直接问工作细节吧。
      </p>

      <div v-for="m in items" :key="m.id" class="msg" :class="m.mine ? 'mine' : 'peer'">
        <div class="bubble">{{ m.content }}</div>
      </div>
    </div>

    <footer class="chat-footer">
      <input
        v-model="draft"
        maxlength="500"
        placeholder="输入消息，Enter 发送"
        aria-label="消息输入框"
        @keydown="onKeydown"
      />
      <button class="send-btn" :disabled="!draft.trim() || sending" aria-label="发送" @click="submit">
        <Send :size="18" :stroke-width="1.8" />
      </button>
    </footer>
  </div>
</template>

<style scoped>
.chat-page { height: 100vh; display: flex; flex-direction: column; background: var(--bg-page); }

.chat-head {
  flex: none;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 14px;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
}
.chat-title { min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 1px; }
.chat-title strong { font-size: 15px; font-weight: 600; }
.chat-title span {
  max-width: 220px;
  font-size: 11px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-body { flex: 1; overflow-y: auto; padding: 12px 14px 16px; display: flex; flex-direction: column; }
.chat-body.empty { align-items: center; justify-content: center; gap: 10px; }

.chat-tip {
  margin: 0 auto 12px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--surface-tint);
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.5;
  text-align: center;
}

.chat-empty { text-align: center; font-size: 13px; line-height: 1.6; margin: 24px 0; }

.msg { display: flex; margin-bottom: 10px; }
.msg.mine { justify-content: flex-end; }
.msg.peer { justify-content: flex-start; }
.bubble {
  max-width: 78%;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1.55;
  word-break: break-word;
  white-space: pre-wrap;
}
.msg.peer .bubble {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  border-bottom-left-radius: 4px;
}
.msg.mine .bubble {
  background: var(--action-primary);
  color: #fff;
  border-bottom-right-radius: 4px;
}

.chat-footer {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
  background: var(--bg-surface);
  border-top: 1px solid var(--border-subtle);
}
.chat-footer input {
  flex: 1;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  font-size: 14px;
}
.chat-footer input:focus { border-color: var(--action-primary); outline: none; }
.send-btn {
  flex: none;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--action-primary);
  color: #fff;
}
.send-btn:disabled { background: var(--disabled-bg); color: var(--disabled-text); cursor: not-allowed; }
</style>
