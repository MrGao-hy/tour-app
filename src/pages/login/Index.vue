<script setup lang="ts">
import { useToolsStore } from '@/store';
import LoginForm from './components/login-form.vue';

definePage({
    style: {
        navigationStyle: 'custom',
    },
});

const toolsStore = useToolsStore();

const goRegister = () => {
    uni.navigateTo({ url: '/pages/register/Index' });
};
</script>

<template>
    <view class="login">
        <view class="login__brand">
            <view class="login__brand--icon">
                <hy-icon name="camera" :color="toolsStore.themeColor" size="34"></hy-icon>
            </view>
            <text class="login__brand--title">旅行日记</text>
            <text class="login__brand--slogan">记录此刻，分享日常</text>
        </view>

        <!-- 登录表单：验证码刷新与登录请求内聚在组件内 -->
        <login-form></login-form>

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
    padding: 0 64rpx;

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
            background: rgba($hy-primary, 0.12);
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
            color: $hy-primary;
            font-weight: 600;
        }
    }
}
</style>
