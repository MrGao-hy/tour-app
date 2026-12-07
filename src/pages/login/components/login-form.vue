<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useToast } from '@hy-app/ui';
import { loginApi, verifyCodeApi } from '@/api/module/user';
import { useToolsStore, useUserStore } from '@/store';

/**
 * 登录表单卡片：账号/密码/图形验证码 + 登录按钮
 * 内聚验证码刷新与登录请求，成功后回跳（栈底时兜底回首页）
 */
const toast = useToast();
const toolsStore = useToolsStore();
const userStore = useUserStore();

const userName = ref('');
const password = ref('');
const code = ref('');
const uuid = ref('');
const codeImage = ref('');
const loading = ref(false);

/** 拉取图形验证码（data URL 直接渲染） */
const refreshCode = async () => {
    try {
        const data = await verifyCodeApi();
        uuid.value = data.id;
        codeImage.value = data.image;
    } catch {
        /* 验证码拉取失败不阻塞登录（后端传了 uuid 才校验） */
    }
};

const handleLogin = async () => {
    if (!userName.value.trim()) {
        toast.warning('请输入用户名或手机号');
        return;
    }
    if (!password.value) {
        toast.warning('请输入密码');
        return;
    }
    loading.value = true;
    try {
        const data = await loginApi({
            userName: userName.value.trim(),
            password: password.value,
            uuid: uuid.value,
            code: code.value,
        });
        userStore.setToken(data.token);
        await userStore.fetchUserInfo();
        toast.success('登录成功');
        uni.setStorageSync('need_refresh_feed', true);
        setTimeout(() => {
            // reLaunch 进入登录页（如退出登录）时历史栈仅剩本页，H5 端 navigateBack
            // 不检查栈长度且不触发 fail，需按栈长度自行兑底 switchTab 回首页
            if (getCurrentPages().length > 1) {
                uni.navigateBack();
            } else {
                uni.switchTab({ url: '/pages/index/Index' });
            }
        }, 600);
    } catch {
        /* 拦截器已提示 */
        code.value = '';
        refreshCode();
    } finally {
        loading.value = false;
    }
};

onMounted(refreshCode);
</script>

<template>
    <hy-card
        :border-radius="16"
        box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.1)"
        padding="48rpx 40rpx"
        :show-foot="false"
        :body-style="{ display: 'flex', flexDirection: 'column', gap: '28rpx' }"
    >
        <hy-input
            v-model="userName"
            placeholder="用户名 / 手机号"
            :prefix-icon="{ name: 'me' }"
            shape="circle"
            :custom-style="{ padding: '20rpx 24rpx' }"
        ></hy-input>

        <hy-input
            v-model="password"
            password
            placeholder="密码"
            :prefix-icon="{ name: 'lock' }"
            shape="circle"
            :custom-style="{ padding: '20rpx 24rpx' }"
        ></hy-input>

        <view class="login-form__code">
            <hy-input
                v-model="code"
                placeholder="验证码"
                shape="circle"
                :custom-style="{ padding: '20rpx 24rpx' }"
            ></hy-input>
            <image
                v-if="codeImage"
                class="login-form__code-image"
                :src="codeImage"
                mode="scaleToFill"
                @tap="refreshCode"
            ></image>
            <view
                v-else
                class="login-form__code-image login-form__code-image--placeholder"
                @tap="refreshCode"
            >
                <text>点击获取</text>
            </view>
        </view>

        <hy-button
            text="登录"
            shape="circle"
            :color="toolsStore.themeColor"
            :loading="loading"
            loading-text="登录中..."
            :custom-style="{ margin: '32rpx 0 0', border: 'none' }"
            @click="handleLogin"
        ></hy-button>
    </hy-card>
</template>

<style lang="scss" scoped>
.login-form {
    &__code {
        display: flex;
        gap: 20rpx;
        align-items: center;

        &-image {
            flex-shrink: 0;
            width: 200rpx;
            height: 72rpx;

            &--placeholder {
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 24rpx;
                color: #64748b;
                background: #f1f5f9;
            }
        }
    }
}
</style>
