<script setup>
import { computed, onMounted, ref } from 'vue';
import { RefreshCw, Lightbulb } from 'lucide-vue-next';
import { getKnowledge } from '../api';
import EmptyState from '../components/EmptyState.vue';

const items = ref([]);
const loading = ref(true);
const failed = ref(false);
const filter = ref('全部');

// 顶部筛选 chips（UI设计文档 §5.7）映射到知识库分类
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
  <!-- 防骗知识库（UI设计文档 §5.7） -->
  <div class="page">
    <h1 class="page-title">防骗知识库</h1>

    <div class="chips filter-chips">
      <button class="chip" :class="{ active: filter === '全部' }" @click="filter = '全部'">全部</button>
      <button v-for="(v, k) in CATEGORY_MAP" :key="k" class="chip" :class="{ active: filter === k }" @click="filter = k">{{ k }}</button>
    </div>

    <div v-if="loading" class="skeleton card" style="height: 140px"></div>

    <EmptyState
      v-else-if="failed"
      :icon="RefreshCw"
      title="知识库加载失败"
      desc="请检查网络后重试"
      action-text="重新加载"
      @action="load"
    />

    <EmptyState v-else-if="filtered.length === 0" title="这个分类暂时没有内容" desc="看看其他分类的防骗知识" />

    <article v-for="k in filtered" :key="k.id" class="card knowledge-card">
      <p class="k-category">{{ k.category }}</p>
      <h2 class="k-title">{{ k.title }}</h2>
      <p class="k-desc">{{ k.description }}</p>
      <p class="k-tip">
        <Lightbulb :size="16" :stroke-width="2" />
        <span>避坑提示：{{ k.tip }}</span>
      </p>
    </article>
  </div>
</template>

<style scoped>
.page-title { font-size: 20px; font-weight: 700; }
.filter-chips { flex-wrap: nowrap; }
.knowledge-card { padding: 14px; display: flex; flex-direction: column; gap: 8px; }
.k-category {
  font-size: 12px;
  color: var(--text-muted);
  display: inline-flex;
  align-self: flex-start;
  padding: 4px 8px;
  background: var(--bg-page);
  border-radius: 6px;
  line-height: 1;
}
.k-title { font-size: 16px; font-weight: 600; line-height: 1.4; }
.k-desc { font-size: 13px; color: var(--text-secondary); }
.k-tip {
  display: flex;
  gap: 6px;
  font-size: 13px;
  color: var(--risk-yellow-text);
  background: var(--risk-yellow-bg);
  padding: 8px 10px;
  border-radius: 6px;
  line-height: 1.5;
}
</style>
