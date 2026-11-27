import http from '@/api/request';
import type { ILoginResult, IPage, IUser, IVerifyCode } from '@/api/types';
import { TOKEN_KEY } from '@/api/request';
import { apiConfig } from '@/config/env';

/** 获取图形验证码 */
export const verifyCodeApi = () => {
    return http.post<IVerifyCode>('/user/login/verifyCode', {});
};

/**
 * 登录（账号支持用户名或手机号）
 * @param data.uuid 验证码标识，传了才校验验证码
 */
export const loginApi = (data: { userName: string; password: string; uuid?: string; code?: string }) => {
    return http.post<ILoginResult>('/user/login', data);
};

/** 注册（成功自动分配 normal 角色） */
export const registerApi = (data: Partial<IUser> & { userName: string; password: string }) => {
    return http.post<null>('/user/register', data);
};

/** 用户信息：id 为空返回当前登录用户 */
export const getUserInfoApi = (id?: string) => {
    return http.post<IUser>('/user/info', id ? { id } : {});
};

/** 用户列表（分页，按注册时间倒序，登录即可访问） */
export const getUserListApi = (current = 1, size = 20) => {
    return http.post<IPage<IUser>>('/user/list', { current, size });
};

/** 更新用户信息（只能改自己，服务端忽略敏感字段） */
export const editUserInfoApi = (data: Partial<IUser>) => {
    return http.post<null>('/user/editInfo', data);
};

/** 修改密码 */
export const changePasswordApi = (oldPassword: string, newPassword: string) => {
    return http.post<null>('/user/change/password', { oldPassword, newPassword });
};

/** 上传头像（multipart/form-data，自动更新用户 avatarFileId） */
export const uploadAvatarApi = (filePath: string) => {
    return new Promise<void>((resolve, reject) => {
        uni.uploadFile({
            url: `${apiConfig.baseUrl}/user/upload/avatar`,
            filePath,
            name: 'file',
            header: {
                Authorization: uni.getStorageSync(TOKEN_KEY),
            },
            success: res => {
                try {
                    const result = JSON.parse(res.data) as { code: number; message: string };
                    if (result.code === 0) {
                        resolve();
                    } else {
                        uni.showToast({ title: result.message || '上传失败', icon: 'none' });
                        reject(result.message);
                    }
                } catch (e) {
                    reject(e);
                }
            },
            fail: err => reject(err),
        });
    });
};
