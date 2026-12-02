<script setup>
import { computed, onMounted, ref } from 'vue';
import { RefreshCw } from 'lucide-vue-next';
import { getKnowledge } from '../api';
import EmptyState from '../components/EmptyState.vue';

const items = ref([]);
const loading = ref(true);
const failed = ref(false);
const filter = ref('全部');

const CATEGORY_MAP = {
  先交费: ['收费陷阱'],
  刷单: ['刷单返利'],
  高薪: ['高薪诱饵'],
  隐私: ['个人信息']
};

const filtered = computed(() => {
  if (filter.value === '全部') return items.value;
  const cats = CATEGORY_MAP[filter.value] || [];
  return items.value.filter((k) => cats.includes(k.category));
});

async function load() {
  failed.value = false;
  try {
    const data = await getKnowledge();
    items.value = data.items;
  } catch (e) {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <!-- 防骗知识库 -->
  <div class="knowledge-page">
    <header class="page-head">
      <h2>防骗知识库</h2>
      <span style="width: 44px"></span>
    </header>

    <div class="app-scroll">
      <div class="page-content">
        <div class="chips filters">
          <button class="chip" :class="{ selected: filter === '全部' }" @click="filter = '全部'">全部</button>
          <button v-for="(v, k) in CATEGORY_MAP" :key="k" class="chip" :class="{ selected: filter === k }" @click="filter = k">{{ k }}</button>
        </div>

        <div v-if="loading" class="skeleton" style="height: 140px; border-radius: 12px"></div>

        <EmptyState
          v-else-if="failed"
          :icon="RefreshCw"
          title="知识库加载失败"
          desc="请检查网络后重试"
          action-text="重新加载"
          @action="load"
        />

        <EmptyState v-else-if="filtered.length === 0" title="这个分类暂时没有内容" desc="看看其他分类的防骗知识" />

        <section v-else class="surface">
          <article v-for="k in filtered" :key="k.id" class="knowledge-card">
            <h3>{{ k.title }}</h3>
            <p>{{ k.description }}</p>
            <strong>避坑提示：{{ k.tip }}</strong>
          </article>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.knowledge-page { min-height: 100vh; display: flex; flex-direction: column; }
.app-scroll { flex: 1; overflow-y: auto; }
.page-content { padding: 12px 12px 88px; display: flex; flex-direction: column; gap: 12px; }

.filters { flex-wrap: nowrap; }
.filters .chip { height: 36px; padding: 0 12px; font-size: 13px; }

.surface { padding: 4px 14px; }
.knowledge-card { padding: 12px 0; border-bottom: 1px solid var(--border-subtle); }
.knowledge-card:last-child { border-bottom: 0; }
.knowledge-card h3 { margin: 0 0 5px; font-size: 16px; line-height: 1.4; font-weight: 600; }
.knowledge-card p { margin: 0 0 6px; color: var(--text-secondary); font-size: 14px; line-height: 1.55; }
.knowledge-card strong { color: var(--risk-red-text); font-size: 14px; }
</style>
