import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useToolsStore = defineStore(
  'hy-tools',
  () => {
    const darkMode = ref('light');
    const themeColor = ref('#0EA5E9');

    return {
      darkMode,
      themeColor,
    };
  },
  { persist: true }
);
