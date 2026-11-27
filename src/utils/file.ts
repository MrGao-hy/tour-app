import { apiConfig } from '@/config/env';

/**
 * 归一化后端文件地址为可直接渲染的 URL
 * - 后端返回 /api/file/...（历史数据可能为 /file/...）
 * - H5：补全为 /api 前缀走 vite 代理
 * - 小程序/APP：去掉 /api 前缀后拼接后端直连地址
 */
export function resolveFileUrl(url?: string): string {
    if (!url) return '';
    if (/^(https?:|blob:|data:)/.test(url)) return url;

    let result = url;
    // #ifdef H5
    result = url.startsWith('/api') ? url : `/api${url}`;
    // #endif
    // #ifndef H5
    result = `${apiConfig.baseUrl}${url.replace(/^\/api/, '')}`;
    // #endif
    return result;
}
