import { apiConfig } from '@/config/env';
import { TOKEN_KEY } from '@/api/request';
import type { IDailyShare } from '@/api/types';

interface PublishOptions {
    /** 本地待上传文件（H5 为 blob: 地址，其他端为临时路径） */
    files: { url: string; name?: string }[];
    title?: string;
    content?: string;
    /** 上传进度回调（仅 H5 有效，0-100） */
    onProgress?: (percent: number) => void;
}

/** 常见媒体 MIME → 扩展名映射（原始文件名缺失后缀时兜底） */
const MIME_EXT_MAP: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'video/mp4': '.mp4',
    'video/quicktime': '.mov',
    'video/webm': '.webm',
};

/**
 * 生成 multipart 文件名：优先使用原始文件名，无后缀时按 Blob MIME 补全，
 * 避免后端因拿不到扩展名而将文件存储为 .bin
 */
function ensureFileName(name: string | undefined, blob: Blob, index: number): string {
    if (name && /\.[a-zA-Z0-9]+$/.test(name)) {
        return name;
    }
    const mime = blob.type?.split(';')[0];
    const ext = mime ? MIME_EXT_MAP[mime] || '' : '';
    return `${name || `file_${Date.now()}_${index}`}${ext}`;
}

/** 解析后端 Result 响应 */
function parseResult(text: string): { code: number; message: string; data: IDailyShare } {
    try {
        return JSON.parse(text);
    } catch {
        return { code: 50001, message: '响应解析失败', data: null as unknown as IDailyShare };
    }
}

/**
 * 发布日常
 * - H5：FormData 携带全部文件单次提交（一次发布一条分享，支持图片视频混传）
 * - 其他端：uni.uploadFile 仅支持单文件，接口无追加上传能力，故仅上传第一个文件
 */
export function publishDaily(options: PublishOptions): Promise<IDailyShare> {
    if (!options.files.length) {
        return Promise.reject('请至少选择一个图片或视频');
    }

    let uploadFn: (opt: PublishOptions) => Promise<IDailyShare>;
    // #ifdef H5
    uploadFn = publishByFormData;
    // #endif
    // #ifndef H5
    uploadFn = publishByUploadFile;
    // #endif

    return uploadFn(options);
}

/** H5：XMLHttpRequest + FormData 多文件上传 */
function publishByFormData({ files, title, content, onProgress }: PublishOptions): Promise<IDailyShare> {
    return new Promise((resolve, reject) => {
        const form = new FormData();

        Promise.all(
            files.map(async (item, index) => {
                // blob: 地址需还原为 Blob 对象后再入表单
                const blob = await (await fetch(item.url)).blob();
                form.append('file', blob, ensureFileName(item.name, blob, index));
            })
        )
            .then(() => {
                if (title) form.append('title', title);
                if (content) form.append('content', content);

                const xhr = new XMLHttpRequest();
                xhr.open('POST', `${apiConfig.baseUrl}/daily/share/upload`);
                xhr.setRequestHeader('Authorization', uni.getStorageSync(TOKEN_KEY));
                xhr.upload.onprogress = e => {
                    if (e.lengthComputable && onProgress) {
                        onProgress(Math.round((e.loaded / e.total) * 100));
                    }
                };
                xhr.onload = () => {
                    const result = parseResult(xhr.responseText);
                    if (result.code === 0) {
                        resolve(result.data);
                    } else {
                        uni.showToast({ title: result.message || '发布失败', icon: 'none' });
                        reject(result.message);
                    }
                };
                xhr.onerror = () => {
                    uni.showToast({ title: '网络请求错误', icon: 'none' });
                    reject('网络请求错误');
                };
                xhr.send(form);
            })
            .catch(err => {
                uni.showToast({ title: '文件读取失败', icon: 'none' });
                reject(err);
            });
    });
}

/** 非 H5：uni.uploadFile 单文件上传（接口无多文件追加入口，仅传第一个文件） */
function publishByUploadFile({ files, title, content }: PublishOptions): Promise<IDailyShare> {
    if (files.length > 1) {
        uni.showToast({ title: '当前端仅支持单个文件发布', icon: 'none' });
    }

    return new Promise((resolve, reject) => {
        uni.uploadFile({
            url: `${apiConfig.baseUrl}/daily/share/upload`,
            filePath: files[0].url,
            name: 'file',
            formData: {
                title: title || '',
                content: content || '',
            },
            header: {
                Authorization: uni.getStorageSync(TOKEN_KEY),
            },
            success: res => {
                const result = parseResult(res.data);
                if (result.code === 0) {
                    resolve(result.data);
                } else {
                    uni.showToast({ title: result.message || '发布失败', icon: 'none' });
                    reject(result.message);
                }
            },
            fail: err => {
                uni.showToast({ title: '网络请求错误', icon: 'none' });
                reject(err);
            },
        });
    });
}
