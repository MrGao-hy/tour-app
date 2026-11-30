import { defineConfig } from 'vite';
import { resolve } from 'path';
import uni from '@uni-helper/plugin-uni';
import UniPages from '@uni-helper/vite-plugin-uni-pages';
import { useUniPages } from './src/composables';
import UniKuRoot from '@uni-ku/root';

// https://vitejs.dev/config/
export default defineConfig({
    base: '/h5/',
    plugins: [UniPages(useUniPages), UniKuRoot(), uni()],
    optimizeDeps: {
        // uni-echarts 主入口（.vue）与 /shared（JS）必须共享同一份 shared-core，
        // 预构建会拆成两个模块实例导致 provide/inject 的 Symbol 对不上
        exclude: ['uni-echarts', 'uni-echarts/shared'],
    },
    resolve: {
        alias: {
            '@': resolve(__dirname, 'src'),
        },
    },
    server: {
        host: '0.0.0.0',
        proxy: {
            // tour-server 后端：剥离 /api 前缀后转发
            '/api': {
                target: 'http://127.0.0.1:8090',
                changeOrigin: true,
                rewrite: path => path.replace(/^\/api/, ''),
            },
            // DataV GeoJSON 同源反代（与生产 nginx /geo-api/ 一致）：
            // 地区页未本地化的市县级地图走此层，避免跨域直连外网
            '/geo-api': {
                target: 'https://geo.datav.aliyun.com',
                changeOrigin: true,
                rewrite: path => path.replace(/^\/geo-api/, '/areas_v3/bound'),
            },
        },
    },
    css: {
        preprocessorOptions: {
            scss: {
                api: 'modern-compiler',
            },
        },
    },
});
