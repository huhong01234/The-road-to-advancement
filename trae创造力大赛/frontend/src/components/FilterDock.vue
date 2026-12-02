<script setup>
import { Search } from 'lucide-vue-next';

const props = defineProps({ filters: { type: Object, required: true } });
const emit = defineEmits(['update-filters']);

const CATEGORIES = [
  { label: '全部', value: '' },
  { label: '家教', value: '家教' },
  { label: '校园', value: '校园大使' },
  { label: '餐饮', value: '餐饮' },
  { label: '线上', value: '线上' }
];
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
</script>

<template>
  <!-- 筛选区：搜索 44px + 类型/风险/距离三行 chips（新稿） -->
  <div class="phone-filter">
    <div class="search-field">
      <Search :size="18" :stroke-width="1.8" class="search-icon" aria-hidden="true" />
      <input
        type="search"
        placeholder="搜索兼职、地点或关键词"
        :value="filters.query"
        aria-label="搜索兼职、地点或关键词"
        @input="set({ query: $event.target.value })"
      />
    </div>

    <div class="chip-rails">
      <div class="chip-rail">
        <span class="group-label">类型</span>
        <button
          v-for="c in CATEGORIES"
          :key="c.label"
          class="chip"
          :class="{ selected: (filters.category || '') === c.value }"
          @click="set({ category: c.value })"
        >{{ c.label }}</button>
      </div>
      <div class="chip-rail">
        <span class="group-label">风险</span>
        <button
          v-for="r in RISKS"
          :key="r.label"
          class="chip"
          :class="{ selected: (filters.risk || '') === r.value }"
          @click="set({ risk: r.value })"
        >{{ r.label }}</button>
      </div>
      <div class="chip-rail">
        <span class="group-label">距离</span>
        <button
          v-for="d in DISTANCES"
          :key="d.label"
          class="chip"
          :class="{ selected: (filters.distance || '') === d.value }"
          @click="set({ distance: d.value })"
        >{{ d.label }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.phone-filter {
  padding: 12px 14px 14px;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
}
.search-field {
  height: 44px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  background: var(--bg-surface);
}
.search-field:focus-within { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.search-icon { color: var(--text-muted); flex: none; }
.search-field input { border: none; padding: 0; height: 100%; min-height: 0; background: none; font-size: 14px; }
.search-field input:focus-visible { outline: none; }

.chip-rails { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }
.chip-rail { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; }
.chip-rail::-webkit-scrollbar { display: none; }
.group-label {
  flex: none;
  align-self: center;
  min-width: 26px;
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 500;
}
</style>
