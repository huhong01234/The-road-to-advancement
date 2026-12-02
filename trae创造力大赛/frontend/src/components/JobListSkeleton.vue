<script setup>
// 3 张订单卡骨架（新稿圆角/内边距）
</script>

<template>
  <div class="skeleton-list">
    <article v-for="i in 3" :key="i" class="sk-card">
      <div class="sk-row">
        <div class="skeleton" style="width: 55%; height: 18px"></div>
        <div class="skeleton" style="width: 20px; height: 20px"></div>
      </div>
      <div class="skeleton" style="width: 38%; height: 20px"></div>
      <div class="sk-row">
        <div class="skeleton" style="width: 64px; height: 24px"></div>
        <div class="skeleton" style="width: 56px; height: 24px"></div>
      </div>
      <div class="skeleton" style="width: 92%; height: 13px"></div>
      <div class="skeleton" style="width: 76%; height: 13px"></div>
      <div class="sk-footer">
        <div class="skeleton" style="width: 40%; height: 13px"></div>
        <div class="skeleton" style="width: 92px; height: 44px; border-radius: 12px"></div>
      </div>
    </article>
  </div>
</template>

<style scoped>
.skeleton-list { display: flex; flex-direction: column; gap: 12px; }
.sk-card {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--bg-surface);
  border: 1px solid #ECEFEC;
  border-radius: 12px;
  box-shadow: var(--shadow-card);
}
.sk-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.sk-footer { display: flex; justify-content: space-between; align-items: center; padding-top: 6px; }
</style>
