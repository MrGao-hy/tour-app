<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useToast } from '@hy-app/ui';
import { loginApi, verifyCodeApi } from '@/api/module/user';
import { useUserStore } from '@/store';

definePage({
    style: {
        navigationStyle: 'custom',
    },
});

const toast = useToast();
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
        setTimeout(() => {
            uni.navigateBack({
                fail: () => uni.switchTab({ url: '/pages/index/Index' }),
            });
        }, 600);
    } catch {
        /* 拦截器已提示 */
        code.value = '';
        refreshCode();
    } finally {
        loading.value = false;
    }
};

const goRegister = () => {
    uni.navigateTo({ url: '/pages/register/Index' });
};

onMounted(refreshCode);
</script>

<template>
    <view class="login">
        <view class="login__brand">
            <view class="login__brand--icon">
                <hy-icon name="camera" color="#0EA5E9" size="34"></hy-icon>
            </view>
            <text class="login__brand--title">旅行日记</text>
            <text class="login__brand--slogan">记录此刻，分享日常</text>
        </view>

        <view class="login__card">
            <hy-input
                v-model="userName"
                placeholder="用户名 / 手机号"
                :prefix-icon="{ name: 'me' }"
                shape="circle"
                :custom-style="{ backgroundColor: '#F1F5F9', padding: '6rpx 24rpx', color: '#0C4A6E' }"
            ></hy-input>

            <hy-input
                v-model="password"
                password
                placeholder="密码"
                :prefix-icon="{ name: 'lock' }"
                shape="circle"
                :custom-style="{ backgroundColor: '#F1F5F9', padding: '6rpx 24rpx', color: '#0C4A6E' }"
            ></hy-input>

            <view class="login__code">
                <hy-input
                    v-model="code"
                    placeholder="验证码"
                    shape="circle"
                    :custom-style="{ backgroundColor: '#F1F5F9', padding: '6rpx 24rpx', color: '#0C4A6E' }"
                ></hy-input>
                <image
                    v-if="codeImage"
                    class="login__code--image"
                    :src="codeImage"
                    mode="scaleToFill"
                    @tap="refreshCode"
                ></image>
                <view v-else class="login__code--image login__code--placeholder" @tap="refreshCode">
                    <text>点击获取</text>
                </view>
            </view>

            <hy-button
                text="登录"
                shape="circle"
                color="#0EA5E9"
                :loading="loading"
                loading-text="登录中..."
                :custom-style="{ margin: '32rpx 0 0', border: 'none' }"
                @click="handleLogin"
            ></hy-button>
        </view>

        <view class="login__footer" @tap="goRegister">
            <text class="login__footer--text">还没有账号？</text>
            <text class="login__footer--link">立即注册</text>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.login {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    padding: 0 64rpx;
    background-color: #f0f9ff;

    &__brand {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 120rpx 0 64rpx;

        &--icon {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 140rpx;
            height: 140rpx;
            margin-bottom: 32rpx;
            background: rgba(14, 165, 233, 0.12);
            border-radius: 40rpx;
        }

        &--title {
            font-size: 48rpx;
            font-weight: 700;
            color: #0c4a6e;
            letter-spacing: 4rpx;
        }

        &--slogan {
            margin-top: 16rpx;
            font-size: 26rpx;
            color: #64748b;
        }
    }

    &__card {
        display: flex;
        flex-direction: column;
        gap: 28rpx;
        padding: 48rpx 40rpx;
        background: #fff;
        border-radius: 32rpx;
        box-shadow: 0 8rpx 40rpx rgba(14, 165, 233, 0.1);
    }

    &__code {
        display: flex;
        gap: 20rpx;
        align-items: center;

        &--image {
            flex-shrink: 0;
            width: 200rpx;
            height: 72rpx;
            border-radius: 36rpx;
        }

        &--placeholder {
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 24rpx;
            color: #64748b;
            background: #f1f5f9;
        }
    }

    &__footer {
        display: flex;
        justify-content: center;
        gap: 8rpx;
        padding: 48rpx 0;

        &--text {
            font-size: 26rpx;
            color: #64748b;
        }

        &--link {
            font-size: 26rpx;
            color: #0ea5e9;
            font-weight: 600;
        }
    }
}
</style>
