<script setup>
import { Search } from 'lucide-vue-next';

const props = defineProps({
  filters: {
    type: Object,
    required: true // { query, category, risk, distance }
  }
});
const emit = defineEmits(['update-filters']);

const CATEGORIES = ['全部', '家教', '校园大使', '餐饮', '促销', '客服', '线上'];
const RISKS = [
  { label: '全部', value: '' },
  { label: '可信', value: 'green' },
  { label: '存疑', value: 'yellow' },
  { label: '高危', value: 'red' }
];
const DISTANCES = [
  { label: '全部', value: '' },
  { label: '<500m', value: '500' },
  { label: '<1km', value: '1000' },
  { label: '<3km', value: '3000' }
];

function set(patch) {
  emit('update-filters', { ...props.filters, ...patch });
}
function onQueryInput(e) {
  set({ query: e.target.value });
}
</script>

<template>
  <!-- 常驻筛选区：搜索行 + 类型/风险/距离 chips（UI设计文档 §4.4） -->
  <div class="filter-dock">
    <div class="search-row">
      <Search :size="18" :stroke-width="2" class="search-icon" aria-hidden="true" />
      <input
        class="search-input"
        type="search"
        placeholder="搜索兼职、地点或关键词"
        :value="filters.query"
        @input="onQueryInput"
        aria-label="搜索兼职"
      />
    </div>
    <div class="chips">
      <button
        v-for="c in CATEGORIES"
        :key="`cat-${c}`"
        class="chip"
        :class="{ active: (filters.category || '全部') === c }"
        @click="set({ category: c === '全部' ? '' : c })"
      >
        {{ c }}
      </button>
    </div>
    <div class="chips">
      <button
        v-for="r in RISKS"
        :key="`risk-${r.value}`"
        class="chip"
        :class="{ active: (filters.risk || '') === r.value }"
        @click="set({ risk: r.value })"
      >
        {{ r.label }}
      </button>
      <span class="chip-sep" aria-hidden="true"></span>
      <button
        v-for="d in DISTANCES"
        :key="`dist-${d.value}`"
        class="chip"
        :class="{ active: (filters.distance || '') === d.value }"
        @click="set({ distance: d.value })"
      >
        {{ d.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.filter-dock {
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
  padding: 10px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.search-row { display: flex; align-items: center; gap: 8px; height: 40px; border: 1px solid var(--border-subtle); border-radius: 8px; background: var(--bg-surface); padding: 0 12px; }
.search-row:focus-within { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.search-icon { color: var(--text-muted); flex: 0 0 auto; }
.search-input { border: none; padding: 0; height: 100%; background: none; }
.search-input:focus-visible { outline: none; }
.chip-sep { width: 8px; flex: 0 0 auto; }
</style>
