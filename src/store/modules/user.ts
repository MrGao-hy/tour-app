import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { IUser } from '@/api/types';
import { TOKEN_KEY } from '@/api/request';
import { getUserInfoApi } from '@/api/module/user';

export const useUserStore = defineStore(
    'hy-user',
    () => {
        /** JWT token（72 小时有效） */
        const token = ref('');
        /** 当前登录用户信息 */
        const userInfo = ref<IUser | null>(null);

        const isLogin = computed(() => !!token.value);

        /** 是否管理员（admin / manager） */
        const isAdmin = computed(() => {
            const roles = userInfo.value?.roles ?? [];
            return roles.some(r => r.value === 'admin' || r.value === 'manager');
        });

        const setToken = (value: string) => {
            token.value = value;
            uni.setStorageSync(TOKEN_KEY, value);
        };

        const setUserInfo = (info: IUser) => {
            userInfo.value = info;
        };

        /** 拉取当前登录用户信息 */
        const fetchUserInfo = async () => {
            const data = await getUserInfoApi();
            userInfo.value = data;
            return data;
        };

        const logout = () => {
            token.value = '';
            userInfo.value = null;
            uni.reLaunch({ url: '/pages/login/Index' }).then();
            uni.removeStorageSync(TOKEN_KEY);
        };

        return {
            token,
            userInfo,
            isLogin,
            isAdmin,
            setToken,
            setUserInfo,
            fetchUserInfo,
            logout,
        };
    },
    { persist: true }
);
