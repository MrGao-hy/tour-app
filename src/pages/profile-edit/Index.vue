<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { DateModeEnum, useToast } from '@hy-app/ui';
import { editUserInfoApi, uploadAvatarApi } from '@/api/module/user';
import { useToolsStore, useUserStore } from '@/store';
import RegionPicker from './components/region-picker.vue';
import SexSelector from './components/sex-selector.vue';

definePage({
    style: {
        navigationBarTitleText: '编辑资料',
        navigationBarBackgroundColor: '#F0F9FF',
        navigationBarTextStyle: 'black',
        backgroundColor: '#F0F9FF',
    },
});

const toast = useToast();
const toolsStore = useToolsStore();
const userStore = useUserStore();

const saving = ref(false);

/** 表单实例：提交时统一校验 */
const formRef = ref<{ validate: () => Promise<boolean> } | null>(null);

/** 校验字段规则结构（与 hy-form 的 FormRule 对齐） */
type FieldRule = {
    required?: boolean;
    message?: string;
    trigger?: ('blur' | 'change')[];
    validator?: (value: any) => boolean | string;
};

/** 校验规则：错误由 hy-form-item 就近显示；validator 空值放行（选填字段） */
const rules: Record<string, FieldRule> = {
    name: {
        required: true,
        message: '请填写昵称',
        trigger: ['blur', 'change'],
    },
    email: {
        trigger: ['blur', 'change'],
        validator: v =>
            !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || '邮箱格式不正确',
    },
    phone: {
        trigger: ['blur', 'change'],
        validator: v =>
            !v || /^1[3-9]\d{9}$/.test(v) || '请输入 11 位大陆手机号',
    },
    idCard: {
        trigger: ['blur', 'change'],
        validator: v =>
            !v || /^\d{17}[\dXx]$/.test(v) || '请输入 18 位身份证号',
    },
};

const avatarUrl = computed(() => userStore.userInfo?.avatar?.url ?? '');

/** 更换头像（上传后端自动绑定 avatarFileId，无需随表单提交） */
const changeAvatar = () => {
    uni.chooseImage({
        count: 1,
        success: async res => {
            const filePath = res.tempFilePaths?.[0];
            if (!filePath) return;
            try {
                await uploadAvatarApi(filePath);
                await userStore.fetchUserInfo();
                toast.success('头像已更新');
            } catch {
                /* 已提示 */
            }
        },
    });
};

/** 输入框统一样式：浅天蓝底 + 88rpx 触摸高度 + 圆角（Soft UI 规范） */
const INPUT_STYLE = {
    backgroundColor: '#F0F9FF',
    padding: '20rpx 24rpx',
    borderRadius: '16rpx',
};

/** 学历选项（action-sheet 选择，避免手输错误） */
const EDUCATION_OPTIONS = [
    '初中及以下',
    '高中',
    '大专',
    '本科',
    '硕士',
    '博士',
].map(name => ({ name }));
const showEducationSheet = ref(false);

/** 生日可选范围 */
const MIN_DATE = new Date(1920, 0, 1).getTime();
const MAX_DATE = Date.now();

const form = reactive({
    name: '',
    signature: '',
    sex: '',
    birthDate: '',
    province: '',
    city: '',
    counties: '',
    address: '',
    school: '',
    education: '',
    major: '',
    email: '',
    douyinId: '',
    phone: '',
    idCard: '',
});

/** 用 store 中用户信息填充表单 */
const fillForm = () => {
    const info = userStore.userInfo;
    if (!info) return;
    form.name = info.name ?? '';
    form.signature = info.signature ?? '';
    form.sex = info.sex ?? '';
    form.birthDate = info.birthDate?.slice(0, 10) ?? '';
    form.province = info.province ?? '';
    form.city = info.city ?? '';
    form.counties = info.counties ?? '';
    form.address = info.address ?? '';
    form.school = info.school ?? '';
    form.education = info.education ?? '';
    form.major = info.major ?? '';
    form.email = info.email ?? '';
    form.douyinId = info.douyinId ?? '';
    form.phone = info.phone ?? '';
    form.idCard = info.idCard ?? '';
};

onLoad(() => {
    if (userStore.userInfo) {
        fillForm();
    } else {
        userStore
            .fetchUserInfo()
            .then(fillForm)
            .catch(() => undefined);
    }
});

/** 学历选择回调 */
const onSelectEducation = (payload: { item: { name: string } }) => {
    form.education = payload.item.name;
};

const submit = async () => {
    // 统一校验：错误由各 hy-form-item 就近显示
    try {
        await formRef.value?.validate();
    } catch {
        toast.warning('请检查表单填写');
        return;
    }
    saving.value = true;
    try {
        await editUserInfoApi({ ...form });
        await userStore.fetchUserInfo();
        toast.success('保存成功');
        setTimeout(() => uni.navigateBack(), 600);
    } catch {
        /* 拦截器已提示 */
    } finally {
        saving.value = false;
    }
};
</script>

<template>
    <view class="edit">
        <!-- 头像 hero（页面顶部居中，独立于卡片容器，点击更换） -->
        <view class="edit__hero" @tap="changeAvatar">
            <view class="edit__hero--wrap">
                <hy-avatar :src="avatarUrl" :size="72"></hy-avatar>
                <view class="edit__hero--badge">
                    <hy-icon name="camera" color="#ffffff" size="12"></hy-icon>
                </view>
            </view>
            <text class="edit__hero--tip">点击更换头像</text>
        </view>

        <hy-form
            ref="formRef"
            :model="form"
            :rules="rules"
            label-position="top"
        >
            <!-- 基本信息 -->
            <hy-card
                :border-radius="14"
                box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                padding="28rpx 24rpx"
                margin="0 0 24rpx"
                :show-foot="false"
            >
                <hy-flex
                    align="center"
                    justify="space-between"
                    :custom-style="{ marginBottom: '8rpx' }"
                >
                    <text class="edit__group--title">基本信息</text>
                    <text class="edit__group--desc">公开显示</text>
                </hy-flex>
                <hy-form-item label="昵称" prop="name" required>
                    <hy-input
                        v-model="form.name"
                        placeholder="请输入昵称"
                        :custom-style="INPUT_STYLE"
                    ></hy-input>
                </hy-form-item>
                <hy-form-item label="签名">
                    <hy-textarea
                        v-model="form.signature"
                        placeholder="介绍一下自己吧"
                        count
                        :custom-style="INPUT_STYLE"
                    ></hy-textarea>
                </hy-form-item>
                <hy-form-item label="性别">
                    <sex-selector v-model="form.sex"></sex-selector>
                </hy-form-item>
            </hy-card>

            <!-- 所在地区 -->
            <hy-card
                :border-radius="14"
                box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                padding="28rpx 24rpx"
                margin="0 0 24rpx"
                :show-foot="false"
            >
                <hy-flex
                    align="center"
                    justify="space-between"
                    :custom-style="{ marginBottom: '8rpx' }"
                >
                    <text class="edit__group--title">所在地区</text>
                    <text class="edit__group--desc">常驻地</text>
                </hy-flex>
                <hy-form-item label="所在地">
                    <region-picker
                        v-model:province="form.province"
                        v-model:city="form.city"
                        v-model:counties="form.counties"
                    ></region-picker>
                </hy-form-item>
                <hy-form-item label="详细地址">
                    <hy-input
                        v-model="form.address"
                        placeholder="街道、门牌号等"
                        :custom-style="INPUT_STYLE"
                    ></hy-input>
                </hy-form-item>
            </hy-card>

            <!-- 更多资料 -->
            <hy-card
                :border-radius="14"
                box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                padding="28rpx 24rpx"
                margin="0 0 24rpx"
                :show-foot="false"
            >
                <hy-flex
                    align="center"
                    justify="space-between"
                    :custom-style="{ marginBottom: '8rpx' }"
                >
                    <text class="edit__group--title">更多资料</text>
                    <text class="edit__group--desc">选填</text>
                </hy-flex>
                <hy-form-item label="生日">
                    <hy-datetime-picker
                        v-model="form.birthDate"
                        :mode="DateModeEnum.DATE"
                        has-input
                        title="选择生日"
                        :min-date="MIN_DATE"
                        :max-date="MAX_DATE"
                        :input="{
                            placeholder: '请选择生日',
                            customStyle: INPUT_STYLE,
                        }"
                    ></hy-datetime-picker>
                </hy-form-item>
                <hy-form-item label="学校">
                    <hy-input
                        v-model="form.school"
                        placeholder="毕业 / 在读学校"
                        :custom-style="INPUT_STYLE"
                    ></hy-input>
                </hy-form-item>
                <hy-form-item label="学历">
                    <view class="edit__picker" @tap="showEducationSheet = true">
                        <text
                            class="edit__picker--value"
                            :class="{
                                'edit__picker--placeholder': !form.education,
                            }"
                        >
                            {{ form.education || '请选择学历' }}
                        </text>
                        <hy-icon
                            name="arrow-down"
                            color="#94A3B8"
                            size="14"
                        ></hy-icon>
                    </view>
                </hy-form-item>
                <hy-form-item label="专业">
                    <hy-input
                        v-model="form.major"
                        placeholder="所学 / 所从事专业"
                        :custom-style="INPUT_STYLE"
                    ></hy-input>
                </hy-form-item>
                <hy-form-item label="邮箱" prop="email">
                    <hy-input
                        v-model="form.email"
                        placeholder="请输入邮箱"
                        :custom-style="INPUT_STYLE"
                    ></hy-input>
                </hy-form-item>
                <hy-form-item label="抖音号">
                    <hy-input
                        v-model="form.douyinId"
                        placeholder="请输入抖音号"
                        :custom-style="INPUT_STYLE"
                    ></hy-input>
                </hy-form-item>
            </hy-card>

            <!-- 账号信息 -->
            <hy-card
                :border-radius="14"
                box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                padding="28rpx 24rpx"
                margin="0 0 24rpx"
                :show-foot="false"
            >
                <hy-flex
                    align="center"
                    justify="space-between"
                    :custom-style="{ marginBottom: '8rpx' }"
                >
                    <text class="edit__group--title">账号信息</text>
                    <text class="edit__group--desc">请如实填写</text>
                </hy-flex>
                <hy-form-item label="手机号" prop="phone">
                    <hy-input
                        v-model="form.phone"
                        type="number"
                        :maxlength="11"
                        placeholder="可用于登录，11 位手机号"
                        :custom-style="INPUT_STYLE"
                    ></hy-input>
                </hy-form-item>
                <hy-form-item label="身份证号" prop="idCard">
                    <hy-input
                        v-model="form.idCard"
                        type="idcard"
                        :maxlength="18"
                        placeholder="18 位身份证号"
                        :custom-style="INPUT_STYLE"
                    ></hy-input>
                </hy-form-item>
            </hy-card>
        </hy-form>

        <!-- 学历选择弹层 -->
        <hy-action-sheet
            v-model="showEducationSheet"
            :actions="EDUCATION_OPTIONS"
            title="选择学历"
            cancel-text="取消"
            @select="onSelectEducation"
        ></hy-action-sheet>

        <!-- 悬浮保存按钮（sticky CTA + 安全区适配） -->
        <view class="edit__footer">
            <hy-button
                text="保存"
                shape="circle"
                :color="toolsStore.themeColor"
                :loading="saving"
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
.edit {
    padding: 32rpx 32rpx calc(160rpx + env(safe-area-inset-bottom));
    box-sizing: border-box;

    /* 分组头部文字（flex 布局由 hy-flex 承担） */
    &__group--title {
        position: relative;
        padding-left: 20rpx;
        font-size: 28rpx;
        font-weight: 700;

        /* 主色渐变锚点条 */
        &::before {
            content: '';
            position: absolute;
            top: 50%;
            left: 0;
            width: 8rpx;
            height: 28rpx;
            border-radius: 4rpx;
            background: $hy-primary;
            transform: translateY(-50%);
        }
    }

    &__group--desc {
        font-size: 22rpx;
        color: #94a3b8;
    }

    /* 头像 hero：页面顶部居中，独立于卡片容器 */
    &__hero {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 8rpx 0 32rpx;

        &:active {
            opacity: 0.8;
        }

        &--wrap {
            position: relative;
            /* 白色描边环 + 主色柔光阴影（Soft UI 层次） */
            padding: 8rpx;
            background: #ffffff;
            border-radius: 50%;
            box-shadow: 0 12rpx 32rpx rgba($hy-primary, 0.25);
        }

        &--badge {
            position: absolute;
            right: 0;
            bottom: 4rpx;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 44rpx;
            height: 44rpx;
            background: $hy-primary;
            border: 4rpx solid #ffffff;
            border-radius: 50%;
        }

        &--tip {
            margin-top: 12rpx;
            font-size: 22rpx;
            color: #64748b;
        }
    }

    /* 学历选择行 */
    &__picker {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 20rpx 24rpx;
        font-size: 28rpx;
        color: #0c4a6e;
        background: $hy-background;
        border-radius: 16rpx;

        &:active {
            background: #bae6fd;
        }

        &--placeholder {
            color: #94a3b8;
        }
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
