import http from '@/api/request';
import type { IChunkInitResult, IUploadFileRecord } from '@/api/types';

/** 初始化分片上传：传 resumeUploadId 则复用旧会话实现断点续传 */
export const initChunkUploadApi = (resumeUploadId?: string) => {
    return http.post<IChunkInitResult>('/file/upload/init', resumeUploadId ? { resumeUploadId } : {});
};

/** 中止上传：服务端清理该 uploadId 下全部临时分片 */
export const abortChunkUploadApi = (uploadId: string) => {
    return http.post<null>('/file/upload/abort', { uploadId });
};

/** 合并分片为正式文件并入库，返回含完整访问 URL 的文件记录 */
export const completeChunkUploadApi = (params: {
    uploadId: string;
    /** 原始文件名（带扩展名，用于扩展名检测） */
    fileName: string;
    /** 文件总字节数（合并后校验） */
    fileSize: number;
    /** 分片总数 */
    chunkCount: number;
    /** 业务目录，默认 daily_share */
    source?: string;
}) => {
    return http.post<IUploadFileRecord>('/file/upload/complete', params);
};
