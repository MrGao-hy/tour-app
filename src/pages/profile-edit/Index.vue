<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { DateModeEnum, IconConfig, useToast } from '@hy-app/ui';
import { editUserInfoApi, uploadAvatarApi } from '@/api/module/user';
import { useToolsStore, useUserStore } from '@/store';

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

/** 性别选项：1 男 / 0 女 */
const SEX_OPTIONS = [
    { value: '1', label: '男', icon: IconConfig.MALE, color: toolsStore.themeColor },
    { value: '0', label: '女', icon: IconConfig.FEMALE, color: '#EC4899' },
];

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

/** 点击已选中的性别可取消选择 */
const onSelectSex = (value: string) => {
    form.sex = form.sex === value ? '' : value;
};

/** 学历选择回调 */
const onSelectEducation = (payload: { item: { name: string } }) => {
    form.education = payload.item.name;
};

/** 省市区数据：china-division 官方行政区划包（jsdelivr 优先，unpkg 兼底） */
const REGION_SOURCES = [
    'https://cdn.jsdelivr.net/npm/china-division@2.7.0/dist/pca-code.json',
    'https://unpkg.com/china-division@2.7.0/dist/pca-code.json',
];
const REGION_CACHE_KEY = 'region-pca-v1';

type RegionOption = { label: string; value: string; children?: RegionOption[] };

const showRegionPicker = ref(false);
const regionLoading = ref(false);
const regionOptions = ref<RegionOption[]>([]);

/** hy-cascader v-model 结构：value/label 存名称，与 options 一致，用于打开时回显定位 */
const regionValue = ref<{ value: string[]; label: string[] }>({
    value: [],
    label: [],
});

/** 所在地展示文本 */
const regionText = computed(() =>
    [form.province, form.city, form.counties].filter(Boolean).join(' ')
);

/** 打开选择器前，把表单已有值写入 v-model，实现回显定位（缺市/区的旧数据自动停在上一级） */
const syncRegionValue = () => {
    const names = [form.province, form.city, form.counties].filter(Boolean);
    regionValue.value = { value: names, label: names };
};

/** 拉取省市区树：优先内存/本地缓存，均无则请求远程 JSON */
const ensureRegionOptions = async () => {
    if (regionOptions.value.length) {
        syncRegionValue();
        showRegionPicker.value = true;
        return;
    }
    const cached = uni.getStorageSync(REGION_CACHE_KEY) as
        RegionOption[] | null;
    if (cached && cached.length) {
        regionOptions.value = cached;
        syncRegionValue();
        showRegionPicker.value = true;
        return;
    }
    regionLoading.value = true;
    try {
        const tree = await fetchRegionTree();
        regionOptions.value = tree;
        try {
            uni.setStorageSync(REGION_CACHE_KEY, tree);
        } catch {
            /* 缓存超限不影响本次使用 */
        }
        syncRegionValue();
        showRegionPicker.value = true;
    } catch {
        toast.warning('行政区划数据加载失败，请检查网络');
    } finally {
        regionLoading.value = false;
    }
};

const fetchRegionTree = () =>
    new Promise<RegionOption[]>((resolve, reject) => {
        const trySource = (index: number) => {
            if (index >= REGION_SOURCES.length) {
                reject(new Error('all sources failed'));
                return;
            }
            uni.request({
                url: REGION_SOURCES[index],
                method: 'GET',
                timeout: 10000,
                success: res => {
                    const data = res.data as {
                        name: string;
                        children?: { name: string }[];
                    }[];
                    if (!Array.isArray(data) || !data.length) {
                        trySource(index + 1);
                        return;
                    }
                    // 映射为级联结构：value 存名称，表单直接落库
                    const mapTree = (
                        nodes: { name: string; children?: { name: string }[] }[]
                    ): RegionOption[] =>
                        nodes.map(node => ({
                            label: node.name,
                            value: node.name,
                            ...(node.children
                                ? { children: mapTree(node.children) }
                                : {}),
                        }));
                    resolve(mapTree(data));
                },
                fail: () => trySource(index + 1),
            });
        };
        trySource(0);
    });

/** 级联确认：拆分省/市/县区，并同步 v-model 供下次打开定位 */
const onRegionConfirm = (payload: {
    value: (string | number)[];
    label: string[];
}) => {
    const [province = '', city = '', counties = ''] = payload.label;
    form.province = province;
    form.city = city;
    form.counties = counties;
    // options 的 value 恒为名称字符串，组件通用类型为 string | number，此处收窄
    regionValue.value = {
        value: payload.value as string[],
        label: payload.label,
    };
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
                    <hy-flex
                        wrap="wrap"
                        align="center"
                        :gap="10"
                        :custom-style="{ padding: '8rpx 0' }"
                    >
                        <!-- 大触摸块（≥44px 目标），选中态主色填充 -->
                        <view
                            v-for="opt in SEX_OPTIONS"
                            :key="opt.value"
                            class="edit__sex--block"
                            :class="{
                                'edit__sex--block-on': form.sex === opt.value,
                            }"
                            :style="
                                form.sex === opt.value
                                    ? {
                                          backgroundColor: opt.color,
                                          borderColor: opt.color,
                                      }
                                    : {}
                            "
                            @tap="onSelectSex(opt.value)"
                        >
                            <hy-icon
                                :name="opt.icon"
                                :color="
                                    form.sex === opt.value
                                        ? '#ffffff'
                                        : opt.color
                                "
                                size="16"
                            ></hy-icon>
                            <text>{{ opt.label }}</text>
                        </view>
                        <text v-if="!form.sex" class="edit__sex--tip"
                            >点击选择，再次点击可取消</text
                        >
                    </hy-flex>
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
                    <view class="edit__picker" @tap="ensureRegionOptions">
                        <text
                            class="edit__picker--value"
                            :class="{
                                'edit__picker--placeholder': !form.province,
                            }"
                        >
                            {{ regionText || '请选择省 / 市 / 县区' }}
                        </text>
                        <hy-icon
                            :name="regionLoading ? 'loading' : 'arrow-down'"
                            color="#94A3B8"
                            size="14"
                            :is-rotate="regionLoading"
                        ></hy-icon>
                    </view>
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

        <!-- 省市区级联选择（china-division 官方 JSON 数据） -->
        <hy-cascader
            v-model="regionValue"
            v-model:show="showRegionPicker"
            :options="regionOptions"
            title="选择所在地"
            @confirm="onRegionConfirm"
        ></hy-cascader>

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

    /* 性别大触摸块（flex 布局由 hy-flex 承担） */
    &__sex {
        &--block {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10rpx;
            min-width: 160rpx;
            height: 80rpx;
            padding: 0 32rpx;
            font-size: 26rpx;
            color: #475569;
            background: $hy-background;
            border: 2rpx solid #bae6fd;
            border-radius: 40rpx;
            transition: all 0.2s ease;

            &-on {
                color: #ffffff;
                font-weight: 600;
                box-shadow: 0 8rpx 20rpx rgba($hy-primary, 0.3);
            }
        }

        &--tip {
            font-size: 22rpx;
            color: #64748b;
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
