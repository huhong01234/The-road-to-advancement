import { ref } from 'vue';

/** 全局 Toast：底部导航上方，深色背景，2 秒消失 */
const visible = ref(false);
const text = ref('');
let timer = null;

function showToast(message) {
  text.value = message;
  visible.value = true;
  clearTimeout(timer);
  timer = setTimeout(() => {
    visible.value = false;
  }, 2000);
}

export function useToast() {
  return { visible, text, showToast };
}
