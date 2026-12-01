<script setup>
// 3 张订单卡骨架（UI设计文档 §4.7：加载态不出现空白屏）
</script>

<template>
  <div class="skeleton-list">
    <article v-for="i in 3" :key="i" class="card sk-card">
      <div class="skeleton" style="width: 60%; height: 16px"></div>
      <div class="skeleton" style="width: 34%; height: 18px"></div>
      <div class="sk-row">
        <div class="skeleton" style="width: 64px; height: 24px"></div>
        <div class="skeleton" style="width: 56px; height: 24px"></div>
      </div>
      <div class="skeleton" style="width: 92%; height: 13px"></div>
      <div class="skeleton" style="width: 78%; height: 13px"></div>
      <div class="sk-footer">
        <div class="skeleton" style="width: 40%; height: 14px"></div>
        <div class="skeleton" style="width: 88px; height: 32px; border-radius: 8px"></div>
      </div>
    </article>
  </div>
</template>

<style scoped>
.skeleton-list { display: flex; flex-direction: column; gap: 12px; }
.sk-card { padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.sk-row { display: flex; gap: 8px; }
.sk-footer { display: flex; justify-content: space-between; align-items: center; margin-top: 4px; padding-top: 10px; border-top: 1px solid var(--border-subtle); }
</style>
