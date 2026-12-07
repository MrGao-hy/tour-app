import { createSSRApp } from 'vue';
import App from './App.vue';
import pinia from '@/store';
import lazy from '@/directives/lazy';

export function createApp() {
  const app = createSSRApp(App);

  app.use(pinia);
  app.directive('lazy', lazy);
  return {
    app,
  };
}
