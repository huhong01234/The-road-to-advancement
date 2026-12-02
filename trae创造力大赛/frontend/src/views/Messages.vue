<script setup>
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { RefreshCw, MessageSquare } from 'lucide-vue-next';
import { getConversations } from '../api';
import EmptyState from '../components/EmptyState.vue';

const router = useRouter();
const loading = ref(true);
const failed = ref(false);
const items = ref([]);
const unreadTotal = ref(0);

function timeText(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

async function load() {
  failed.value = false;
  try {
    const data = await getConversations();
    items.value = data.items;
    unreadTotal.value = data.unreadTotal;
  } catch (e) {
    if (e.status !== 401) failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="messages-page">
    <header class="page-head">
      <button class="icon-action" aria-label="返回" @click="router.back()">‹</button>
      <h2>消息</h2>
      <span style="width: 44px"></span>
    </header>

    <div class="app-scroll">
      <div class="page-content">
        <div v-if="loading" class="skeleton" style="height: 72px; border-radius: 12px"></div>

        <EmptyState
          v-else-if="failed"
          :icon="RefreshCw"
          title="消息暂时无法加载"
          desc="请检查网络后重试"
          action-text="重新加载"
          @action="load"
        />

        <EmptyState
          v-else-if="items.length === 0"
          :icon="MessageSquare"
          title="还没有会话"
          desc="投递兼职后即可与发布者沟通工作细节"
          action-text="去首页看看"
          @action="router.push('/')"
        />

        <section v-else class="surface list-card">
          <button v-for="c in items" :key="c.id" class="conv-row" @click="router.push(`/chat/${c.id}`)">
            <span class="conv-avatar">{{ c.peerNickname.slice(0, 1) }}</span>
            <span class="conv-main">
              <span class="conv-top">
                <strong class="conv-name">{{ c.peerNickname }}</strong>
                <span class="conv-time">{{ timeText(c.lastMessageAt) }}</span>
              </span>
              <span class="conv-job">{{ c.jobTitle }}</span>
              <span class="conv-preview">{{ c.lastMessage || '已开通沟通，先打个招呼吧' }}</span>
            </span>
            <span v-if="c.unreadCount" class="conv-badge">{{ c.unreadCount > 99 ? '99+' : c.unreadCount }}</span>
          </button>
        </section>

        <p v-if="items.length" class="text-muted list-note">
          站内沟通不会暴露手机号。对方要求私下转账或加微信结算时，请提高警惕。
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.messages-page { min-height: 100vh; display: flex; flex-direction: column; background: var(--bg-page); }
.app-scroll { flex: 1; overflow-y: auto; }
.page-content { padding: 12px 12px 24px; display: flex; flex-direction: column; gap: 12px; }

.list-card { padding: 4px 14px; }
.conv-row {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
}
.conv-row:last-child { border-bottom: 0; }

.conv-avatar {
  width: 40px;
  height: 40px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--action-primary-soft);
  color: var(--action-primary);
  font-size: 15px;
  font-weight: 600;
}

.conv-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.conv-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.conv-name { font-size: 15px; font-weight: 600; }
.conv-time { flex: none; font-size: 11px; color: var(--text-muted); }
.conv-job { font-size: 12px; color: var(--text-secondary); }
.conv-preview {
  font-size: 13px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-badge {
  flex: none;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  margin-top: 9px;
  border-radius: 10px;
  background: var(--risk-red, #B8524A);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 20px;
  text-align: center;
}
.list-note { font-size: 12px; line-height: 1.6; padding: 0 4px; }
</style>
