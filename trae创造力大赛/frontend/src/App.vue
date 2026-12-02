<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ClipboardCheck, Briefcase, ShieldCheck, BookOpen, User, Plus } from 'lucide-vue-next';
import { useToast } from './composables/useToast';

const route = useRoute();
const router = useRouter();
const { visible, text } = useToast();

const isTabPage = computed(() => Boolean(route.meta.tab));
const activeTab = computed(() => route.meta.tab);

const TABS = [
  { key: 'jobs', label: '兼职', icon: Briefcase, to: '/' },
  { key: 'inspect', label: '体检', icon: ShieldCheck, to: '/inspect' },
  { key: 'publish', label: '发布', icon: Plus, to: '/publish', publish: true },
  { key: 'knowledge', label: '知识', icon: BookOpen, to: '/knowledge' },
  { key: 'me', label: '我的', icon: User, to: '/me' }
];
</script>

<template>
  <!-- App Bar：品牌 + 粘贴体检入口（新稿 18px 字重 600 / 1px 分割线） -->
  <header v-if="isTabPage" class="appbar">
    <strong class="brand">兼职避雷针</strong>
    <button class="icon-action" aria-label="粘贴体检" @click="router.push('/inspect')">
      <ClipboardCheck :size="18" :stroke-width="1.8" />
      <span>粘贴体检</span>
    </button>
  </header>

  <router-view />

  <!-- 底部导航：兼职 / 体检 / 发布（居中）/ 知识 / 我的 -->
  <nav v-if="isTabPage" class="bottom-nav">
    <router-link
      v-for="tab in TABS"
      :key="tab.key"
      :to="tab.to"
      class="nav-item"
      :class="{ active: activeTab === tab.key, 'publish-nav': tab.publish }"
      :aria-label="tab.label"
    >
      <span v-if="tab.publish" class="publish-icon">
        <component :is="tab.icon" :size="22" :stroke-width="1.8" />
      </span>
      <component :is="tab.icon" v-else :size="20" :stroke-width="1.8" />
      <span>{{ tab.label }}</span>
    </router-link>
  </nav>

  <Transition name="toast">
    <div v-if="visible" class="toast" role="status">{{ text }}</div>
  </Transition>
</template>

<style scoped>
.appbar {
  height: 56px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
  position: sticky;
  top: 0;
  z-index: 40;
}
.brand { font-size: 18px; line-height: 1.2; font-weight: 600; }
.appbar .icon-action { color: var(--text-muted); font-size: 11px; font-weight: 500; gap: 6px; }
.appbar .icon-action:hover { color: var(--text-primary); }

.bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  max-width: 430px;
  margin: 0 auto;
  height: calc(64px + env(safe-area-inset-bottom));
  padding: 4px 8px env(safe-area-inset-bottom);
  display: flex;
  justify-content: space-around;
  background: var(--bg-surface);
  border-top: 1px solid var(--border-subtle);
  z-index: 40;
}
.nav-item {
  position: relative;
  flex: 1;
  min-width: 44px;
  min-height: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 500;
}
.nav-item.active { color: var(--action-primary); font-weight: 600; }
.nav-item.active::before {
  content: '';
  position: absolute;
  top: -4px;
  width: 24px;
  height: 2px;
  border-radius: 2px;
  background: var(--action-primary);
}
.publish-nav .publish-icon {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 1px solid #D8E6EE;
  border-radius: 8px;
  background: #EAF3F8;
  color: #2D5C76;
  margin-top: -14px;
}
.publish-nav.active .publish-icon { background: var(--action-primary); border-color: var(--action-primary); color: #fff; }
</style>
