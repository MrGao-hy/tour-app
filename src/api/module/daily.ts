import http from '@/api/request';
import type { IDailyShare, IPage, IShareCover, IShareFile } from '@/api/types';

/** 全部日常（分页，按发布时间倒序） */
export const getAllDailyApi = (current = 1, size = 10) => {
    return http.post<IPage<IDailyShare>>('/daily/share/all', { current, size });
};

/** 指定用户的日常（分页）：userId 为空默认查当前登录用户 */
export const getUserDailyApi = (current = 1, size = 10, userId?: string) => {
    return http.post<IPage<IDailyShare>>('/daily/share/user', {
        current,
        size,
        in: userId ? { userId } : {},
    });
};

/** 分享封面列表（分页轻量接口）：每条只含缩略图封面（视频为 FFmpeg 截图），详情页再拉全量文件 */
export const getShareCoversApi = (current = 1, size = 10, userId?: string) => {
    return http.post<IPage<IShareCover>>('/daily/share/covers', {
        current,
        size,
        in: userId ? { userId } : {},
    });
};

/** 分享详情 */
export const getDailyDetailApi = (id: string) => {
    return http.post<IDailyShare>(`/daily/share/detail?id=${id}`);
};

/** 某分享下的文件列表（按 sort_order 排序） */
export const getDailyFilesApi = (shareId: string) => {
    return http.get<IShareFile[]>('/daily/share/files', { shareId });
};

/** 删除单个文件（封面删除后自动顺延） */
export const deleteFileApi = (id: string) => {
    return http.post<null>(`/daily/share/delete?id=${id}`);
};

/** 删除整个分享（级联删除全部文件） */
export const deleteShareApi = (groupId: string) => {
    return http.post<null>(`/daily/share/delete/group?groupId=${groupId}`);
};

/** 从已上传文件创建分享（配合分片上传）：fileIds 按顺序组装，第一个作封面 */
export const createShareByFileIdsApi = (params: { fileIds: string[]; title?: string; content?: string }) => {
    return http.post<IDailyShare>('/daily/share/create', params);
};
