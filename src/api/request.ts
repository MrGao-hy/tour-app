import { Http } from '@hy-app/ui';
import { apiConfig } from '@/config/env';

const http = new Http();

http.config = {
    baseURL: apiConfig.baseUrl,
};

/** token 存储键 */
export const TOKEN_KEY = 'member_token';

/** 未登录错误码（跳转登录页） */
const LOGIN_EXPIRED_CODES = [40001, 40004];

/** 防抖：多个请求同时失效时只弹一次登录引导 */
let loginGuiding = false;

const guideToLogin = (message: string) => {
    if (loginGuiding) return;
    loginGuiding = true;
    uni.removeStorageSync(TOKEN_KEY);
    uni.showModal({
        title: '提示',
        content: message || '请先登录',
        showCancel: false,
        confirmText: '登录',
        success: () => {
            uni.navigateTo({ url: '/pages/login/Index' });
        },
        complete: () => {
            loginGuiding = false;
        },
    });
};

// 请求拦截：注入 Authorization（tour-server 要求 token 不加 Bearer 前缀）
http.interceptor.request(conf => {
    const token = uni.getStorageSync(TOKEN_KEY);
    if (token) {
        conf.header = {
            ...conf.header,
            Authorization: token,
        };
    }
    return conf;
});

// 响应拦截：tour-server 统一返回 { code, message, data }，code === 0 为成功
http.interceptor.response(
    (response: UniNamespace.RequestSuccessCallbackResult) => {
        const res = response.data as IResult<any>;
        if (res && typeof res === 'object' && response.statusCode === 200) {
            if (res.code === 0) {
                return res.data;
            }
            if (LOGIN_EXPIRED_CODES.includes(res.code)) {
                guideToLogin(res.message);
            } else {
                uni.showToast({ title: res.message || '请求失败', icon: 'none' });
            }
            return Promise.reject(res.message);
        }
        return Promise.reject(response);
    },
    (error: UniNamespace.GeneralCallbackResult) => {
        console.error(error);
        uni.showToast({ title: '网络请求错误', icon: 'none' });
        return Promise.reject(error);
    }
);

/** 后端统一响应结构 */
export interface IResult<T> {
    code: number;
    message: string;
    data: T;
}

export default http;
