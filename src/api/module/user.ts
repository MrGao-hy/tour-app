import http from '@/api/request';
import type { IAvatar, ILoginResult, IPage, IUser, IVerifyCode } from '@/api/types';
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

/** 通讯录分组用户项（服务端仅返回安全字段，不含手机号、身份证等敏感信息） */
export interface ILetterUser {
    id: string;
    /** 展示名称（优先真实姓名 name，为空取 userName） */
    name: string;
    /** 角色 value 列表（admin / manager / vip / normal） */
    roles?: string[];
    /** 个性签名 */
    signature?: string;
    /** 头像，url 为后端动态拼接的完整地址，可直接渲染 */
    avatar?: IAvatar | null;
}

/** 通讯录分组（letter 字母升序，# 组排最后，组内按姓名拼音排序） */
export interface IUserLetterGroup {
    /** 姓氏拼音首字母 A-Z，无法识别（空名/数字/emoji 开头）归入 # */
    letter: string;
    users: ILetterUser[];
}

/** 用户列表按姓氏首字母分组（通讯录样式，登录即可访问；特殊姓氏多音字由服务端按姓氏读音修正） */
export const getUserListLetterApi = () => {
    return http.get<IUserLetterGroup[]>('/user/list/letter');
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
