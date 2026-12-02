import { apiConfig } from '@/config/env';
import { TOKEN_KEY } from '@/api/request';
import { abortChunkUploadApi, completeChunkUploadApi, initChunkUploadApi } from '@/api/module/file';
import type { IUploadFileRecord } from '@/api/types';

/**
 * H5 大文件分片上传 + 断点续传
 * - 切片大小 ≥ 5MiB（后端 MinIO composeObject 对非末片的最小约束）
 * - 本地记录 uploadId，配合 /file/upload/init 返回的已传分片实现续传
 * - 支持并发上传、单片重试、暂停（断点保留）、取消（清理分片）
 * - 仅 H5 实现：blob: 地址可还原为 Blob 进行 slice 切片；其他端走直传
 */

/** 切片大小 8MiB：满足非末片 ≥5MiB 约束，兼顾弱网重传成本 */
const CHUNK_SIZE = 8 * 1024 * 1024;
/** 并发上传分片数 */
const CONCURRENCY = 3;
/** 单分片最大重试次数 */
const MAX_RETRY = 2;
/** 任务存储键与过期时间（过期任务对应的服务端临时分片由后端清理策略兜底） */
const TASK_STORAGE_KEY = 'chunk_upload_tasks';
const TASK_TTL = 7 * 24 * 3600 * 1000;

/** 暂停信号（promise 以此值 reject，页面据此区分暂停/失败） */
export const CHUNK_UPLOAD_PAUSED = 'paused';
/** 取消信号 */
export const CHUNK_UPLOAD_CANCELED = 'canceled';

interface ChunkUploadOptions {
    /** 本地文件地址（H5 为 blob: 地址） */
    url: string;
    /** 原始文件名（带扩展名，complete 时用于扩展名检测） */
    name?: string;
    /** 业务目录，默认 daily_share */
    source?: string;
    /** 上传进度回调（0-100，含续传已完成部分） */
    onProgress?: (percent: number) => void;
}

export interface ChunkUploadHandle {
    /** 上传结果（含 fileId 与访问 URL）；暂停/取消时分别以 CHUNK_UPLOAD_PAUSED/CANCELED reject */
    promise: Promise<IUploadFileRecord>;
    /** 任务标识，发布成功后调用 removeChunkUploadTasks 清理记录 */
    fileKey: string;
    /** 暂停：保留已传分片，promise 立即 reject(CHUNK_UPLOAD_PAUSED)，再次调用 chunkUploadFile 自动续传 */
    pause: () => void;
    /** 取消：请求服务端清理全部分片并移除本地任务 */
    cancel: () => void;
}

/** 本地持久化的上传任务（断点续传凭据） */
interface StoredTask {
    uploadId: string;
    fileName: string;
    fileSize: number;
    chunkCount: number;
    /** 合并完成后的文件记录 ID：发布失败重试时直接复用，避免重复上传入库 */
    fileId?: string;
    updatedAt: number;
}

type TaskMap = Record<string, StoredTask>;

function loadTasks(): TaskMap {
    try {
        const map = (uni.getStorageSync(TASK_STORAGE_KEY) || {}) as TaskMap;
        const now = Date.now();
        for (const key of Object.keys(map)) {
            if (now - (map[key].updatedAt || 0) > TASK_TTL) delete map[key];
        }
        return map;
    } catch {
        return {};
    }
}

function saveTasks(map: TaskMap) {
    uni.setStorageSync(TASK_STORAGE_KEY, map);
}

function saveTask(fileKey: string, task: StoredTask) {
    const map = loadTasks();
    map[fileKey] = task;
    saveTasks(map);
}

/** 移除任务记录（发布成功后调用；fileKeys 为各 handle 暴露的 fileKey） */
export function removeChunkUploadTasks(fileKeys: string[]) {
    if (!fileKeys.length) return;
    const map = loadTasks();
    fileKeys.forEach(key => delete map[key]);
    saveTasks(map);
}

/** 解析后端 Result 响应 */
function parseResult(text: string): { code: number; message: string; data: any } {
    try {
        return JSON.parse(text);
    } catch {
        return { code: 50001, message: '响应解析失败', data: null };
    }
}

/**
 * 分片上传一个文件
 * 中断后（暂停/失败/页面关闭）重新调用同一文件将自动从断点续传
 */
export function chunkUploadFile(options: ChunkUploadOptions): ChunkUploadHandle {
    // 任务状态：running 正常流转；paused/canceled 由 pause/cancel 置位，failed 由分片失败置位，用于中断调度
    // 对象包装避免 TS 对闭包内字面量变量的窄化误报
    const ctrl: { state: 'running' | 'paused' | 'canceled' | 'failed' } = { state: 'running' };
    const inflightXhrs = new Set<XMLHttpRequest>();

    let resolvePromise!: (rec: IUploadFileRecord) => void;
    let rejectPromise!: (reason: unknown) => void;
    const promise = new Promise<IUploadFileRecord>((resolve, reject) => {
        resolvePromise = resolve;
        rejectPromise = reject;
    });

    let fileKey = '';
    const handle: ChunkUploadHandle = {
        promise,
        get fileKey() {
            return fileKey;
        },
        pause: () => {
            if (ctrl.state !== 'running') return;
            ctrl.state = 'paused';
            inflightXhrs.forEach(xhr => xhr.abort());
            inflightXhrs.clear();
            rejectPromise(CHUNK_UPLOAD_PAUSED);
        },
        cancel: () => {
            if (ctrl.state === 'canceled') return;
            const { uploadId } = currentTask;
            ctrl.state = 'canceled';
            inflightXhrs.forEach(xhr => xhr.abort());
            inflightXhrs.clear();
            if (uploadId) abortChunkUploadApi(uploadId).catch(() => {});
            if (fileKey) removeChunkUploadTasks([fileKey]);
            rejectPromise(CHUNK_UPLOAD_CANCELED);
        },
    };

    // pause/cancel 可能先于异步流程置位，currentTask 闭包提前占位
    const currentTask: { uploadId: string } = { uploadId: '' };

    const notifyProgress = (completedBytes: number, totalBytes: number, inflightBytes: number) => {
        if (!options.onProgress || totalBytes <= 0) return;
        const percent = Math.min(100, Math.round(((completedBytes + inflightBytes) / totalBytes) * 100));
        options.onProgress(percent);
    };

    /** 单分片上传（multipart：uploadId + chunkIndex + file） */
    function postChunk(uploadId: string, chunkIndex: number, blob: Blob, onLoaded: (loaded: number) => void): Promise<void> {
        return new Promise((resolve, reject) => {
            const form = new FormData();
            form.append('uploadId', uploadId);
            form.append('chunkIndex', String(chunkIndex));
            form.append('file', blob, `chunk_${chunkIndex}`);

            const xhr = new XMLHttpRequest();
            xhr.open('POST', `${apiConfig.baseUrl}/file/upload/chunk`);
            xhr.setRequestHeader('Authorization', uni.getStorageSync(TOKEN_KEY));
            xhr.upload.onprogress = e => {
                if (e.lengthComputable) onLoaded(e.loaded);
            };
            xhr.onload = () => {
                inflightXhrs.delete(xhr);
                const result = parseResult(xhr.responseText);
                if (xhr.status === 200 && result.code === 0) {
                    resolve();
                } else {
                    reject(new Error(result.message || `分片上传失败(${xhr.status})`));
                }
            };
            xhr.onerror = () => {
                inflightXhrs.delete(xhr);
                reject(new Error('网络请求错误'));
            };
            xhr.onabort = () => {
                inflightXhrs.delete(xhr);
                reject(new Error(CHUNK_UPLOAD_PAUSED));
            };
            inflightXhrs.add(xhr);
            xhr.send(form);
        });
    }

    /** 单分片带重试；暂停/取消立即中断不再重试 */
    async function uploadChunkWithRetry(uploadId: string, chunkIndex: number, blob: Blob, onLoaded: (loaded: number) => void) {
        let lastError: unknown;
        for (let attempt = 0; attempt <= MAX_RETRY; attempt++) {
            if (ctrl.state !== 'running') throw ctrl.state === 'canceled' ? CHUNK_UPLOAD_CANCELED : CHUNK_UPLOAD_PAUSED;
            try {
                await postChunk(uploadId, chunkIndex, blob, onLoaded);
                return;
            } catch (err) {
                if (ctrl.state !== 'running') throw ctrl.state === 'canceled' ? CHUNK_UPLOAD_CANCELED : CHUNK_UPLOAD_PAUSED;
                lastError = err;
                await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
            }
        }
        throw lastError;
    }

    (async () => {
        try {
            // blob: 地址还原为 Blob，才能拿到真实大小并切片
            const blob = await (await fetch(options.url)).blob();
            const fileName = options.name || `file_${Date.now()}`;
            const totalBytes = blob.size;
            const chunkCount = Math.max(1, Math.ceil(totalBytes / CHUNK_SIZE));
            fileKey = `${fileName}_${totalBytes}`;

            // 已合并完成的文件直接复用 fileId，避免发布失败重试时重复入库
            const stored = loadTasks()[fileKey];
            if (stored?.fileId) {
                options.onProgress?.(100);
                resolvePromise({ id: stored.fileId, url: '' });
                return;
            }

            // 初始化会话：携带旧 uploadId 续传，服务端返回已存在的分片序号
            const init = await initChunkUploadApi(stored?.uploadId);
            currentTask.uploadId = init.uploadId;
            // init 期间用户已取消：清掉刚建的服务端会话
            if (ctrl.state === 'canceled') {
                abortChunkUploadApi(init.uploadId).catch(() => {});
                throw CHUNK_UPLOAD_CANCELED;
            }
            const uploadedSet = new Set(init.uploadedChunks);

            const task: StoredTask = {
                uploadId: init.uploadId,
                fileName,
                fileSize: totalBytes,
                chunkCount,
                updatedAt: Date.now(),
            };
            saveTask(fileKey, task);

            // 待传分片 = 全量 - 服务端已有；已传字节数按分片实际大小累计
            let completedBytes = 0;
            const chunkSizeOf = (index: number) => Math.min(CHUNK_SIZE, totalBytes - index * CHUNK_SIZE);
            const pending: number[] = [];
            for (let i = 0; i < chunkCount; i++) {
                if (uploadedSet.has(i)) {
                    completedBytes += chunkSizeOf(i);
                } else {
                    pending.push(i);
                }
            }
            notifyProgress(completedBytes, totalBytes, 0);

            // 并发 worker 池：单个分片失败重试，重试耗尽整体失败（已传分片保留，可续传）
            const inflightBytes = new Map<number, number>();
            const workers = Array.from({ length: Math.min(CONCURRENCY, pending.length) }, async () => {
                while (pending.length) {
                    if (ctrl.state !== 'running') throw ctrl.state === 'canceled' ? CHUNK_UPLOAD_CANCELED : CHUNK_UPLOAD_PAUSED;
                    const index = pending.shift()!;
                    const onLoaded = (loaded: number) => {
                        inflightBytes.set(index, loaded);
                        notifyProgress(completedBytes, totalBytes, [...inflightBytes.values()].reduce((a, b) => a + b, 0));
                    };
                    await uploadChunkWithRetry(init.uploadId, index, blob.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE), onLoaded);
                    inflightBytes.delete(index);
                    completedBytes += chunkSizeOf(index);
                    task.updatedAt = Date.now();
                    saveTask(fileKey, task);
                    notifyProgress(completedBytes, totalBytes, 0);
                }
            });

            try {
                await Promise.all(workers);
            } catch (err) {
                // 任一分片最终失败：中断其余在途分片，保留任务待续传
                ctrl.state = 'failed';
                inflightXhrs.forEach(xhr => xhr.abort());
                inflightXhrs.clear();
                throw err;
            }

            // 合并前若已取消则不再调 complete（cancel 后分片已清理，避免误弹「分片不完整」错误）；as string 绕过 TS 对跨闭包赋值的窄化误报
            if ((ctrl.state as string) === 'canceled') throw CHUNK_UPLOAD_CANCELED;

            // 全部到齐后合并入库
            const record = await completeChunkUploadApi({
                uploadId: init.uploadId,
                fileName,
                fileSize: totalBytes,
                chunkCount,
                source: options.source,
            });
            saveTask(fileKey, { ...task, fileId: record.id, updatedAt: Date.now() });
            options.onProgress?.(100);
            resolvePromise(record);
        } catch (err) {
            if (ctrl.state === 'paused' && err !== CHUNK_UPLOAD_PAUSED) {
                rejectPromise(CHUNK_UPLOAD_PAUSED);
            } else if (ctrl.state === 'canceled' && err !== CHUNK_UPLOAD_CANCELED) {
                rejectPromise(CHUNK_UPLOAD_CANCELED);
            } else {
                rejectPromise(err);
            }
        }
    })();

    return handle;
}
