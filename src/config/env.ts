// #ifndef H5 || APP_PLUS
export type MINI_ENV = 'develop' | 'trial' | 'release';
const { miniProgram } = uni.getAccountInfoSync();
export const mini_env: MINI_ENV = miniProgram.envVersion;
// #endif

// #ifdef H5
export enum H5_ENV {
    DEVELOP = 'develop',
    PRODUCTION = 'production',
}
export const h5_env: H5_ENV = import.meta.env.MODE as H5_ENV;
// #endif

// #ifdef APP_PLUS
export enum APP_ENV {
    DEVELOP = 'development',
    PRODUCTION = 'production',
}
export const app_env: APP_ENV = import.meta.env.MODE as APP_ENV;
// #endif

let apiConfig: IEnvConf;

interface IEnvConf {
    baseUrl: string;
    decoBaseUrl?: string;
}

interface IConfig {
    [key: string]: IEnvConf;
}

/* tour-server 后端直连地址（小程序/APP 用，真机调试需换成电脑局域网 IP） */
const SERVER_URL = 'http://127.0.0.1:8090';

/** H5 走 vite 代理（剥离 /api 前缀），其他端直连后端 */
let baseUrl = SERVER_URL;
// #ifdef H5
baseUrl = '/api';
// #endif

const config: IConfig = {
    development: { baseUrl },
    production: { baseUrl },
    // 小程序端（微信开发者工具需勾选"不校验合法域名"）
    develop: { baseUrl },
    trial: { baseUrl },
    release: { baseUrl },
};


// #ifndef H5 || APP_PLUS
apiConfig = config[mini_env];
// #endif

// #ifdef H5
apiConfig = config[h5_env];
// #endif

// #ifdef APP_PLUS
apiConfig = config[app_env];
// #endif

export { apiConfig };
