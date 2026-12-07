<script setup lang="ts">
import { computed, ref } from 'vue';
import { useToast } from '@hy-app/ui';
import { changePasswordApi } from '@/api/module/user';
import { useToolsStore, useUserStore } from '@/store';

definePage({
    style: {
        navigationBarTitleText: '修改密码',
        navigationBarBackgroundColor: '#F0F9FF',
        navigationBarTextStyle: 'black',
        backgroundColor: '#F0F9FF',
    },
});

const toast = useToast();
const toolsStore = useToolsStore();
const userStore = useUserStore();

/** 输入框统一样式：浅天蓝底 + 88rpx 触摸高度 + 圆角（Soft UI 规范） */
const INPUT_STYLE = {
    backgroundColor: '#F0F9FF',
    padding: '20rpx 24rpx',
    borderRadius: '16rpx',
};

const oldPwd = ref('');
const newPwd = ref('');
const confirmPwd = ref('');
const submitting = ref(false);

/** 密码明文可见性 */
const showOld = ref(false);
const showNew = ref(false);
const showConfirm = ref(false);

/** 确认密码即时一致性校验 */
const confirmMismatch = computed(
    () => !!confirmPwd.value && confirmPwd.value !== newPwd.value
);

const submit = async () => {
    if (!oldPwd.value || !newPwd.value) {
        toast.warning('请填写完整');
        return;
    }
    if (newPwd.value.length < 6) {
        toast.warning('新密码至少 6 位');
        return;
    }
    if (newPwd.value !== confirmPwd.value) {
        toast.warning('两次输入的新密码不一致');
        return;
    }
    submitting.value = true;
    try {
        await changePasswordApi(oldPwd.value, newPwd.value);
        toast.success('修改成功，请重新登录');
        setTimeout(() => {
            userStore.logout();
            uni.navigateTo({ url: '/pages/login/Index' });
        }, 800);
    } catch {
        /* 拦截器已提示 */
    } finally {
        submitting.value = false;
    }
};
</script>

<template>
    <view class="pwd">
        <hy-card
            :border-radius="14"
            box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
            margin="0"
            padding="36rpx 24rpx"
            :show-foot="false"
        >
            <!-- 信任锚点头部 -->
            <view class="pwd__hero">
                <view class="pwd__hero--badge">
                    <hy-icon name="lock" color="#ffffff" size="24"></hy-icon>
                </view>
                <text class="pwd__hero--title">账户安全</text>
                <text class="pwd__hero--desc"
                    >定期更新密码有助于保护账号安全</text
                >
            </view>
            <view class="pwd__field">
                <text class="pwd__field--label">原密码</text>
                <hy-input
                    v-model="oldPwd"
                    :password="!showOld"
                    placeholder="请输入原密码"
                    :suffix-icon="{
                        name: showOld ? 'eye-open' : 'eye-close',
                        color: '#94A3B8',
                        size: 16,
                    }"
                    :custom-style="INPUT_STYLE"
                    @on-suffix="showOld = !showOld"
                ></hy-input>
            </view>
            <view class="pwd__field">
                <text class="pwd__field--label">新密码</text>
                <hy-input
                    v-model="newPwd"
                    :password="!showNew"
                    placeholder="请输入新密码"
                    :suffix-icon="{
                        name: showNew ? 'eye-open' : 'eye-close',
                        color: '#94A3B8',
                        size: 16,
                    }"
                    :custom-style="INPUT_STYLE"
                    @on-suffix="showNew = !showNew"
                ></hy-input>

                <!-- 强度检测（共享组件） -->
                <password-strength :password="newPwd"></password-strength>
            </view>
            <view class="pwd__field">
                <text class="pwd__field--label">确认新密码</text>
                <hy-input
                    v-model="confirmPwd"
                    :password="!showConfirm"
                    placeholder="请再次输入新密码"
                    :suffix-icon="{
                        name: showConfirm ? 'eye-open' : 'eye-close',
                        color: '#94A3B8',
                        size: 16,
                    }"
                    :custom-style="INPUT_STYLE"
                    @on-suffix="showConfirm = !showConfirm"
                ></hy-input>
                <!-- 字段旁即时反馈 -->
                <view
                    v-if="confirmMismatch"
                    class="pwd__field--feedback pwd__field--feedback-err"
                >
                    <hy-icon
                        name="close-circle"
                        color="#EF4444"
                        size="12"
                    ></hy-icon>
                    <text>两次输入的密码不一致</text>
                </view>
                <view
                    v-else-if="confirmPwd"
                    class="pwd__field--feedback pwd__field--feedback-ok"
                >
                    <hy-icon
                        name="check-circle"
                        color="#22C55E"
                        size="12"
                    ></hy-icon>
                    <text>两次输入一致</text>
                </view>
            </view>
        </hy-card>

        <!-- 安全提示（图标 + 文字，浅蓝 info 条） -->
        <view class="pwd__notice">
            <hy-icon name="info" :color="toolsStore.themeColor" size="14"></hy-icon>
            <text>修改成功后需使用新密码重新登录</text>
        </view>

        <!-- 悬浮确认按钮（sticky CTA + 安全区适配） -->
        <view class="pwd__footer">
            <hy-button
                text="确认修改"
                shape="circle"
                :color="toolsStore.themeColor"
                :loading="submitting"
                :custom-style="{
                    width: '100%',
                    border: 'none',
                    boxShadow: '0 12rpx 32rpx rgba(14, 165, 233, 0.35)',
                }"
                @click="submit"
            ></hy-button>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.pwd {
    padding: 32rpx 32rpx calc(160rpx + env(safe-area-inset-bottom));
    box-sizing: border-box;
    background-color: $hy-background;

    /* 信任锚点头部 */
    &__hero {
        display: flex;
        flex-direction: column;
        align-items: center;
        margin-bottom: 16rpx;

        &--badge {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 112rpx;
            height: 112rpx;
            margin-bottom: 16rpx;
            background: linear-gradient(135deg, $hy-primary, #38bdf8);
            border-radius: 36rpx;
            box-shadow: 0 12rpx 32rpx rgba($hy-primary, 0.35);
        }

        &--title {
            font-size: 32rpx;
            font-weight: 700;
            color: #0c4a6e;
        }

        &--desc {
            margin-top: 8rpx;
            font-size: 24rpx;
            color: #64748b;
        }
    }

    &__field {
        padding: 16rpx 0;

        &--label {
            display: block;
            margin-bottom: 10rpx;
            font-size: 24rpx;
            color: #475569;
        }

        /* 图标 + 文字组合反馈（不只靠颜色传达） */
        &--feedback {
            display: flex;
            align-items: center;
            gap: 8rpx;
            margin-top: 8rpx;
            font-size: 22rpx;

            &-err {
                color: #ef4444;
            }

            &-ok {
                color: #22c55e;
            }
        }
    }

    /* 安全提示 info 条 */
    &__notice {
        display: flex;
        align-items: center;
        gap: 10rpx;
        padding: 20rpx 24rpx;
        margin-top: 24rpx;
        font-size: 22rpx;
        color: #475569;
        background: rgba($hy-primary, 0.08);
        border-radius: 16rpx;
    }

    /* 悬浮 CTA（sticky，带安全区适配） */
    &__footer {
        position: fixed;
        right: 0;
        bottom: 0;
        left: 0;
        padding: 20rpx 32rpx;
        padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
        background: linear-gradient(
            180deg,
            rgba(240, 249, 255, 0),
            $hy-background 40%
        );
    }
}
</style>
