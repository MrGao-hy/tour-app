<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useToast } from '@hy-app/ui';
import { registerApi } from '@/api/module/user';

definePage({
    style: {
        navigationBarTitleText: '注册',
        navigationBarBackgroundColor: '#F0F9FF',
        navigationBarTextStyle: 'black',
        backgroundColor: '#F0F9FF',
    },
});

const toast = useToast();
const loading = ref(false);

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

const validate = (): boolean => {
    if (!form.userName.trim()) {
        toast.warning('请输入用户名');
        return false;
    }
    if (form.userName.trim().length < 3) {
        toast.warning('用户名至少 3 个字符');
        return false;
    }
    if (!form.password) {
        toast.warning('请输入密码');
        return false;
    }
    if (form.password.length < 6) {
        toast.warning('密码至少 6 位');
        return false;
    }
    if (form.password !== form.confirmPassword) {
        toast.warning('两次输入的密码不一致');
        return false;
    }
    if (form.phone && !/^1[3-9]\d{9}$/.test(form.phone)) {
        toast.warning('手机号格式不正确');
        return false;
    }
    return true;
};

const handleRegister = async () => {
    if (!validate()) return;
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

const inputStyle = { backgroundColor: '#F1F5F9', padding: '6rpx 24rpx', color: '#0C4A6E' };
</script>

<template>
    <view class="register">
        <view class="register__card">
            <hy-input
                v-model="form.userName"
                placeholder="用户名（3 个字符以上）"
                :prefix-icon="{ name: 'mine' }"
                shape="circle"
                :custom-style="inputStyle"
            ></hy-input>

            <hy-input
                v-model="form.password"
                password
                placeholder="密码（至少 6 位）"
                :prefix-icon="{ name: 'lock' }"
                shape="circle"
                :custom-style="inputStyle"
            ></hy-input>

            <hy-input
                v-model="form.confirmPassword"
                password
                placeholder="确认密码"
                :prefix-icon="{ name: 'lock' }"
                shape="circle"
                :custom-style="inputStyle"
            ></hy-input>

            <hy-input
                v-model="form.name"
                placeholder="昵称（选填）"
                :prefix-icon="{ name: 'edit' }"
                shape="circle"
                :custom-style="inputStyle"
            ></hy-input>

            <hy-input
                v-model="form.phone"
                placeholder="手机号（选填）"
                type="number"
                :maxlength="11"
                shape="circle"
                :custom-style="inputStyle"
            ></hy-input>

            <hy-input
                v-model="form.signature"
                placeholder="个性签名（选填）"
                :prefix-icon="{ name: 'edit' }"
                shape="circle"
                :custom-style="inputStyle"
            ></hy-input>

            <hy-button
                text="注册"
                shape="circle"
                color="#0EA5E9"
                :loading="loading"
                loading-text="注册中..."
                :custom-style="{ margin: '32rpx 0 0', border: 'none' }"
                @click="handleRegister"
            ></hy-button>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.register {
    min-height: 100vh;
    padding: 32rpx 64rpx;
    background-color: #f0f9ff;

    &__card {
        display: flex;
        flex-direction: column;
        gap: 28rpx;
        padding: 48rpx 40rpx;
        background: #fff;
        border-radius: 32rpx;
        box-shadow: 0 8rpx 40rpx rgba(14, 165, 233, 0.1);
    }
}
</style>
