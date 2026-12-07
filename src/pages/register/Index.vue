<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useToast } from '@hy-app/ui';
import { registerApi } from '@/api/module/user';
import { useToolsStore } from '@/store';
import FormField from './components/form-field.vue';

definePage({
    style: {
        navigationBarTitleText: '注册',
        navigationBarBackgroundColor: '#F0F9FF',
        navigationBarTextStyle: 'black',
        backgroundColor: '#F0F9FF',
    },
});

const toast = useToast();
const toolsStore = useToolsStore();
const loading = ref(false);

/** 输入框统一样式：浅天蓝底 + 88rpx 触摸高度 + 圆角（Soft UI 规范） */
const INPUT_STYLE = {
    backgroundColor: '#F0F9FF',
    padding: '20rpx 24rpx',
    borderRadius: '16rpx',
};

interface IRegisterForm {
    userName: string;
    password: string;
    confirmPassword: string;
    name: string;
    phone: string;
    signature: string;
}

const form = reactive<IRegisterForm>({
    userName: '',
    password: '',
    confirmPassword: '',
    name: '',
    phone: '',
    signature: '',
});

/** 字段级错误信息（就近展示在输入框下方，而非只靠 toast） */
const errors = reactive<Partial<Record<keyof IRegisterForm, string>>>({});

/** 密码明文可见性 */
const showPwd = ref(false);
const showConfirm = ref(false);

/** 确认密码即时一致性校验 */
const confirmMismatch = computed(
    () => !!form.confirmPassword && form.confirmPassword !== form.password
);

/** 单字段校验规则，返回错误文案（空字符串表示通过） */
const VALIDATORS: Partial<Record<keyof IRegisterForm, () => string>> = {
    userName: () => {
        const v = form.userName.trim();
        if (!v) return '请输入用户名';
        if (v.length < 3) return '用户名至少 3 个字符';
        return '';
    },
    password: () => {
        if (!form.password) return '请输入密码';
        if (form.password.length < 6) return '密码至少 6 位';
        return '';
    },
    confirmPassword: () => {
        if (!form.confirmPassword) return '请再次输入密码';
        if (form.confirmPassword !== form.password)
            return '两次输入的密码不一致';
        return '';
    },
    phone: () => {
        if (form.phone && !/^1[3-9]\d{9}$/.test(form.phone))
            return '手机号格式不正确';
        return '';
    },
};

/** blur 时校验单字段，错误就近展示 */
const validateField = (field: keyof IRegisterForm) => {
    const check = VALIDATORS[field];
    if (check) errors[field] = check();
};

/** 输入内容变化时清除对应错误，避免残留干扰 */
watch(form, () => {
    (Object.keys(errors) as (keyof IRegisterForm)[]).forEach(key => {
        if (errors[key]) errors[key] = '';
    });
});

const handleRegister = async () => {
    // 全量校验并标记字段级错误，toast 提示第一条
    let firstError = '';
    (Object.keys(VALIDATORS) as (keyof IRegisterForm)[]).forEach(key => {
        const msg = VALIDATORS[key]!();
        errors[key] = msg;
        if (msg && !firstError) firstError = msg;
    });
    if (firstError) {
        toast.warning(firstError);
        return;
    }
    loading.value = true;
    try {
        await registerApi({
            userName: form.userName.trim(),
            password: form.password,
            name: form.name.trim(),
            phone: form.phone.trim(),
            signature: form.signature.trim(),
        });
        toast.success('注册成功，请登录');
        setTimeout(() => uni.navigateBack(), 800);
    } catch {
        /* 拦截器已提示 */
    } finally {
        loading.value = false;
    }
};

const goLogin = () => {
    uni.navigateBack({
        fail: () => uni.reLaunch({ url: '/pages/login/Index' }),
    });
};
</script>

<template>
    <view class="register">
        <!-- 品牌锚点头部 -->
        <view class="register__hero">
            <view class="register__hero--badge">
                <hy-icon name="camera" color="#ffffff" size="26"></hy-icon>
            </view>
            <text class="register__hero--title">创建账号</text>
            <text class="register__hero--desc"
                >加入旅行日记，开始记录你的旅程</text
            >
        </view>

        <hy-card
            :border-radius="14"
            box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
            margin="0"
            padding="36rpx 24rpx"
            :show-foot="false"
        >
            <!-- 基本信息 -->
            <text class="register__section--title">基本信息</text>

            <form-field label="用户名" required :error="errors.userName">
                <hy-input
                    v-model="form.userName"
                    placeholder="3-20 个字符"
                    :prefix-icon="{ name: 'user' }"
                    :maxlength="20"
                    clearable
                    :custom-style="INPUT_STYLE"
                    @blur="validateField('userName')"
                ></hy-input>
            </form-field>

            <form-field label="手机号" optional :error="errors.phone">
                <hy-input
                    v-model="form.phone"
                    type="number"
                    placeholder="方便其他旅行者联系你"
                    :prefix-icon="{ name: 'phone' }"
                    :maxlength="11"
                    :custom-style="INPUT_STYLE"
                    @blur="validateField('phone')"
                ></hy-input>
            </form-field>

            <!-- 安全设置 -->
            <text class="register__section--title register__section--title-gap"
                >安全设置</text
            >

            <form-field label="密码" required :error="errors.password">
                <hy-input
                    v-model="form.password"
                    :password="!showPwd"
                    placeholder="至少 6 位，建议字母 + 数字"
                    :prefix-icon="{ name: 'lock' }"
                    :suffix-icon="{
                        name: showPwd ? 'eye-open' : 'eye-close',
                        color: '#94A3B8',
                        size: 16,
                    }"
                    :custom-style="INPUT_STYLE"
                    @on-suffix="showPwd = !showPwd"
                    @blur="validateField('password')"
                ></hy-input>

                <!-- 强度检测（共享组件，与修改密码页口径一致） -->
                <password-strength
                    :password="form.password"
                ></password-strength>
            </form-field>

            <form-field label="确认密码" required>
                <hy-input
                    v-model="form.confirmPassword"
                    :password="!showConfirm"
                    placeholder="请再次输入密码"
                    :prefix-icon="{ name: 'lock' }"
                    :suffix-icon="{
                        name: showConfirm ? 'eye-open' : 'eye-close',
                        color: '#94A3B8',
                        size: 16,
                    }"
                    :custom-style="INPUT_STYLE"
                    @on-suffix="showConfirm = !showConfirm"
                    @blur="validateField('confirmPassword')"
                ></hy-input>
                <!-- 字段旁即时反馈（图标 + 文字，不只靠颜色传达） -->
                <view v-if="confirmMismatch" class="register__feedback--err">
                    <hy-icon
                        name="close-circle"
                        color="#EF4444"
                        size="12"
                    ></hy-icon>
                    <text>两次输入的密码不一致</text>
                </view>
                <view
                    v-else-if="form.confirmPassword"
                    class="register__feedback--ok"
                >
                    <hy-icon
                        name="check-circle"
                        color="#22C55E"
                        size="12"
                    ></hy-icon>
                    <text>两次输入一致</text>
                </view>
            </form-field>
        </hy-card>

        <!-- 温和引导提示（图标 + 文字 info 条） -->
        <view class="register__notice">
            <hy-icon name="info" :color="toolsStore.themeColor" size="14"></hy-icon>
            <text>完善资料能让其他旅行者更了解你</text>
        </view>

        <!-- 悬浮登录入口 + CTA（sticky + 安全区适配） -->
        <view class="register__footer">
            <view class="register__footer--login" @tap="goLogin">
                <text class="register__footer--text">已有账号？</text>
                <text class="register__footer--link">直接登录</text>
            </view>
            <hy-button
                text="注 册"
                shape="circle"
                :color="toolsStore.themeColor"
                :loading="loading"
                loading-text="注册中..."
                :custom-style="{
                    width: '100%',
                    border: 'none',
                    boxShadow: '0 12rpx 32rpx rgba(14, 165, 233, 0.35)',
                }"
                @click="handleRegister"
            ></hy-button>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.register {
    padding: 32rpx 32rpx calc(240rpx + env(safe-area-inset-bottom));
    box-sizing: border-box;

    /* 品牌锚点头部 */
    &__hero {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 16rpx 0 32rpx;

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

    /* 分组标题：渐变竖条 + 深字 */
    &__section--title {
        display: flex;
        align-items: center;
        margin-bottom: 8rpx;
        font-size: 26rpx;
        font-weight: 700;
        color: #0c4a6e;

        &::before {
            content: '';
            width: 6rpx;
            height: 26rpx;
            margin-right: 12rpx;
            background: linear-gradient(180deg, $hy-primary, #38bdf8);
            border-radius: 4rpx;
        }

        &-gap {
            margin-top: 32rpx;
        }
    }

    /* 确认密码即时反馈（图标 + 文字，不只靠颜色传达；错误就近提示由 form-field 承担） */
    &__feedback {
        display: flex;
        align-items: center;
        gap: 8rpx;
        margin-top: 8rpx;
        font-size: 22rpx;

        &--err {
            color: #ef4444;
        }

        &--ok {
            color: #22c55e;
        }
    }

    /* 温和引导 info 条 */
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
        padding: 16rpx 32rpx;
        padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
        background: linear-gradient(
            180deg,
            rgba(240, 249, 255, 0),
            $hy-background 40%
        );

        &--login {
            display: flex;
            justify-content: center;
            gap: 8rpx;
            padding: 16rpx 0;
            margin-bottom: 8rpx;
        }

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
