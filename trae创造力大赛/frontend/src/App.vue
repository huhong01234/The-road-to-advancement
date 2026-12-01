<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ClipboardCheck, Briefcase, ShieldCheck, BookOpen, User } from 'lucide-vue-next';
import { useToast } from './composables/useToast';

const route = useRoute();
const router = useRouter();
const { visible, text } = useToast();

// 子页面（详情/举报）不显示 App Bar 与底部导航，由页面自带返回栏与操作栏
const isTabPage = computed(() => Boolean(route.meta.tab));
const activeTab = computed(() => route.meta.tab);

const TABS = [
  { key: 'jobs', label: '兼职', icon: Briefcase, to: '/' },
  { key: 'inspect', label: '体检', icon: ShieldCheck, to: '/inspect' },
  { key: 'knowledge', label: '知识', icon: BookOpen, to: '/knowledge' },
  { key: 'me', label: '我的', icon: User, to: '/me' }
];
</script>

<template>
  <!-- 顶部 App Bar：产品名 + 粘贴体检入口（UI设计文档 §3.1） -->
  <header v-if="isTabPage" class="app-bar">
    <span class="brand">兼职避雷针</span>
    <button class="inspect-entry" @click="router.push('/inspect')" aria-label="粘贴体检">
      <ClipboardCheck :size="20" :stroke-width="2" />
      <span>粘贴体检</span>
    </button>
  </header>

  <router-view />

  <!-- 底部导航：兼职 / 体检 / 知识 / 我的 -->
  <nav v-if="isTabPage" class="bottom-nav">
    <router-link
      v-for="tab in TABS"
      :key="tab.key"
      :to="tab.to"
      class="nav-item"
      :class="{ active: activeTab === tab.key }"
    >
      <component :is="tab.icon" :size="20" :stroke-width="2" />
      <span>{{ tab.label }}</span>
    </router-link>
  </nav>

  <Transition name="toast">
    <div v-if="visible" class="toast" role="status">{{ text }}</div>
  </Transition>
</template>

<style scoped>
.app-bar {
  height: 56px;
  flex: 0 0 auto;
  background: var(--bg-surface);
  border-bottom: 2px solid var(--border-strong);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  position: sticky;
  top: 0;
  z-index: 40;
}
.brand { font-size: 17px; font-weight: 700; }
.inspect-entry {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
  padding: 8px;
  margin: -8px;
}
.inspect-entry:hover { color: var(--text-primary); }

.bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  max-width: 430px;
  margin: 0 auto;
  height: calc(68px + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--bg-surface);
  border-top: 1px solid var(--border-subtle);
  display: flex;
  z-index: 40;
}
.nav-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 11px;
  color: var(--text-muted);
  position: relative;
}
.nav-item.active { color: var(--action-primary); font-weight: 600; }
.nav-item.active::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 24px;
  height: 3px;
  background: var(--action-primary);
}
</style>
