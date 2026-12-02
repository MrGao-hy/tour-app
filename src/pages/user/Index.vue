<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onReachBottom } from '@dcloudio/uni-app';
import { IconConfig, useToast } from '@hy-app/ui';
import { getUserDailyApi } from '@/api/module/daily';
import { getUserInfoApi } from '@/api/module/user';
import type { IDailyShare, IUser } from '@/api/types';
import { useToolsStore } from '@/store';

definePage({
    style: {
        navigationStyle: 'custom',
    },
});

const PAGE_SIZE = 12;

const toast = useToast();
const toolsStore = useToolsStore();

const userId = ref('');
/** 用户资料 */
const userInfo = ref<IUser | null>(null);
const profileLoading = ref(true);

const shares = ref<IDailyShare[]>([]);
const pageNo = ref(1);
const pages = ref(1);
const total = ref(0);
const sharesLoading = ref(true);
const loadingMore = ref(false);

const displayName = computed(
    () => userInfo.value?.name || userInfo.value?.userName || '旅行者'
);

const avatarUrl = computed(() => userInfo.value?.avatar?.url ?? '');

/** 性别：0 女 / 1 男 / 其他未知不展示 */
const sexLabel = computed(() => {
    const raw = userInfo.value?.sex;
    if (raw === undefined || raw === null || raw === '') return '';
    const num = Number(raw);
    if (num === 0) return '女';
    if (num === 1) return '男';
    return '';
});

/** 资料标签默认配色（天空蓝） */
const TAG_BLUE = toolsStore.themeColor;
/** 女生标签配色（粉色） */
const TAG_PINK = '#EC4899';

/** 资料标签：性别（女粉/男蓝）/ 星座 / 加入时间（其余进详细资料） */
const profileTags = computed(() => {
    const info = userInfo.value;
    if (!info) return [];
    const tags: { icon: string; text: string; color: string }[] = [];
    if (sexLabel.value) {
        tags.push({
            icon: sexLabel.value === '女' ? IconConfig.FEMALE : IconConfig.MALE,
            text: sexLabel.value,
            color: sexLabel.value === '女' ? TAG_PINK : TAG_BLUE,
        });
    }
    if (info.constellation) {
        tags.push({ icon: 'star', text: info.constellation, color: TAG_BLUE });
    }
    if (info.createTime) {
        tags.push({
            icon: 'calendar',
            text: `加入于 ${info.createTime.slice(0, 10)}`,
            color: TAG_BLUE,
        });
    }
    return tags;
});

/** 详细资料行（无值的字段不展示） */
const detailRows = computed(() => {
    const info = userInfo.value;
    if (!info) return [];
    const rows: { label: string; value: string }[] = [];
    const push = (label: string, value?: string) => {
        if (value) rows.push({ label, value });
    };
    push('手机号', info.phone);
    push('QQ号', info.qq);
    push('身份证', info.idCard);
    push('邮箱', info.email);
    push('抖音号', info.douyinId);
    push('生日', info.birthDate?.slice(0, 10));
    const region = [info.province, info.city, info.counties]
        .filter(Boolean)
        .join(' ');
    push('所在地', region);
    push('详细地址', info.address);
    push('学校', info.school);
    push('学历', info.education);
    push('专业', info.major);
    return rows;
});

const hasMore = computed(() => pageNo.value < pages.value);

/** 列表底部加载状态（hy-divider 三态）：loadMore 可加载 / loading 加载中 / noMore 没有更多 */
const loadMoreState = computed<'loadMore' | 'loading' | 'noMore'>(() => {
    if (loadingMore.value) return 'loading';
    return hasMore.value ? 'loadMore' : 'noMore';
});

const coverOf = (share: IDailyShare) => {
    const first = share.files?.[0];
    /* 视频文件地址无法作为封面图，回退后端 shareUrl 封面字段 */
    if (first && first.fileType !== 'video') return first.url ?? '';
    return share.shareUrl ?? '';
};

/** 加载用户资料 */
const loadProfile = async () => {
    profileLoading.value = true;
    try {
        userInfo.value = await getUserInfoApi(userId.value);
    } catch {
        /* 拦截器已提示 */
    } finally {
        profileLoading.value = false;
    }
};

/** 加载该用户的日常（分页） */
const loadShares = async (reset = true) => {
    const targetPage = reset ? 1 : pageNo.value + 1;
    if (!reset && (loadingMore.value || pageNo.value >= pages.value)) return;

    if (reset) {
        pageNo.value = 1;
        sharesLoading.value = true;
    } else {
        loadingMore.value = true;
    }
    try {
        const data = await getUserDailyApi(targetPage, PAGE_SIZE, userId.value);
        shares.value = reset
            ? (data.records ?? [])
            : shares.value.concat(data.records ?? []);
        pageNo.value = data.current || targetPage;
        pages.value = data.pages || 1;
        total.value = data.total ?? shares.value.length;
    } catch {
        /* 拦截器已提示 */
    } finally {
        sharesLoading.value = false;
        loadingMore.value = false;
    }
};

onLoad(options => {
    const id = options?.id as string | undefined;
    if (!id) {
        toast.error('参数错误');
        profileLoading.value = false;
        sharesLoading.value = false;
        return;
    }
    userId.value = id;
    loadProfile();
    loadShares();
});

onReachBottom(() => {
    if (userInfo.value && pageNo.value < pages.value) {
        loadShares(false);
    }
});

/** 点击头像预览大图 */
const previewAvatar = () => {
    if (!avatarUrl.value) return;
    uni.previewImage({ urls: [avatarUrl.value] });
};

const goDetail = (share: IDailyShare) => {
    uni.navigateTo({ url: `/pages/detail/Index?id=${share.id}` });
};

const goBack = () => {
    uni.navigateBack({
        fail: () => uni.switchTab({ url: '/pages/index/Index' }),
    });
};
</script>

<template>
    <view class="user">
        <!-- 渐变头部 + 自定义导航 -->
        <hy-navbar
            title="个人主页"
            :bg-color="toolsStore.themeColor"
            title-color="#FFFFFF"
            placeholder
            @left-click="goBack"
        >
            <!-- 自定义返回按钮（插槽在点击区域内，@left-click 仍会触发） -->
            <template #left>
                <view class="user__nav-back">
                    <hy-icon
                        name="arrow-left"
                        color="#ffffff"
                        size="20"
                    ></hy-icon>
                </view>
            </template>
        </hy-navbar>

        <view class="user__header"></view>

        <!-- 首屏加载 -->
        <view v-if="profileLoading" class="user__loading">
            <hy-loading
                text="加载中..."
                mode="spinner"
                :color="toolsStore.themeColor"
                text-color="#94A3B8"
                :text-size="11"
                direction="column"
            ></hy-loading>
        </view>

        <!-- 用户不存在 -->
        <view v-else-if="!userInfo" class="user__none">
            <hy-empty
                :show="true"
                mode="content"
                description="用户不存在或已被删除"
                :button="{
                    text: '返回',
                    shape: 'circle',
                }"
                @click="goBack"
            ></hy-empty>
        </view>

        <template v-else>
            <!-- 用户信息卡（上叠渐变头部） -->
            <hy-card
                :border-radius="14"
                box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                margin="-80rpx 32rpx 0"
                padding="36rpx 24rpx"
                :show-foot="false"
                :custom-style="{ zIndex: 1 }"
            >
                <view class="user__card--head">
                    <view class="user__card--avatar" @tap="previewAvatar">
                        <hy-avatar :src="avatarUrl" size="large"></hy-avatar>
                    </view>
                    <view class="user__card--info">
                        <view class="user__card--name-row">
                            <text class="user__card--name">{{
                                displayName
                            }}</text>
                            <role-tag :roles="userInfo?.roles"></role-tag>
                        </view>
                        <text class="user__card--signature">
                            {{
                                userInfo.signature || '这个人很懒，什么都没留下'
                            }}
                        </text>
                    </view>
                </view>
                <!-- 资料标签 -->
                <view v-if="profileTags.length" class="user__tags">
                    <hy-tag
                        v-for="tag in profileTags"
                        :key="tag.icon + tag.text"
                        :label="tag.text"
                        shape="circle"
                        size="small"
                        plain
                        plain-fill
                        :border="false"
                        :color="tag.color"
                        :icon="{ name: tag.icon, color: tag.color }"
                    ></hy-tag>
                </view>
            </hy-card>

            <!-- 详细资料 -->
            <hy-card
                v-if="detailRows.length"
                :border-radius="14"
                box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                margin="24rpx 32rpx 0"
                padding="28rpx 24rpx"
                :show-foot="false"
            >
                <view class="user__detail--title">详细资料</view>
                <view
                    v-for="row in detailRows"
                    :key="row.label"
                    class="user__detail--row"
                >
                    <text class="user__detail--label">{{ row.label }}</text>
                    <text class="user__detail--value">{{ row.value }}</text>
                </view>
            </hy-card>

            <!-- 日常动态 -->
            <view class="user__section">
                <text class="user__section--title">TA 的日常</text>
                <text class="user__section--count">共 {{ total }} 条</text>
            </view>

            <view v-if="shares.length" class="user__grid">
                <view
                    v-for="share in shares"
                    :key="share.id"
                    class="user__grid--item"
                    @tap="goDetail(share)"
                >
                    <hy-image
                        v-if="share.files?.[0]?.fileType === 'image'"
                        :src="coverOf(share)"
                        width="100%"
                        height="300rpx"
                        mode="aspectFill"
                        bg-color="#E2E8F0"
                        radius="16"
                    ></hy-image>
                    <!-- 视频标识：覆盖封面居中；封面缺失时深色渐变兜底 -->
                    <view
                        v-if="share.files?.[0]?.fileType === 'video'"
                        class="user__grid--video"
                    >
                        <hy-icon
                            :name="IconConfig.PLAY_CIRCLE_FILL"
                            color="#ffffff"
                            size="40"
                        ></hy-icon>
                    </view>

                    <text class="user__grid--title">{{
                        share.title || '无标题'
                    }}</text>
                </view>
            </view>

            <!-- 空状态 -->
            <hy-empty
                v-else-if="!sharesLoading"
                :show="true"
                mode="content"
                description="TA 还没有发布过日常"
            ></hy-empty>

            <!-- 列表底部加载状态（loadMore / loading / noMore 三态） -->
            <hy-divider
                v-if="shares.length"
                :text="loadMoreState"
                text-color="#94A3B8"
                :text-size="11"
                line-color="#E2E8F0"
            ></hy-divider>
        </template>
    </view>
</template>

<style lang="scss" scoped>
.user {
    padding-bottom: 48rpx;
    box-sizing: border-box;
    background-color: $hy-background;

    &__header {
        /* 底部圆弧 + 供信息卡上叠的空间 */
        padding-bottom: 110rpx;
        background: $hy-primary;
        border-radius: 0 0 40rpx 40rpx;
    }

    &__nav-back {
        display: flex;
        align-items: center;
        justify-content: center;
        /* 88rpx ≈ 44px，满足最小触摸目标 */
        width: 68rpx;
        height: 68rpx;
        background: rgba(255, 255, 255, 0.22);
        border-radius: 50%;
    }

    /* 用户信息卡元素样式（容器由 hy-card 管理） */
    &__card--head {
        display: flex;
        align-items: center;
        gap: 28rpx;
    }

    &__card--avatar {
        flex-shrink: 0;
    }

    &__card--info {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 10rpx;
        min-width: 0;
    }

    &__card--name-row {
        display: flex;
        align-items: center;
        gap: 16rpx;
    }

    &__card--name {
        overflow: hidden;
        font-size: 34rpx;
        font-weight: 700;
        color: #0c4a6e;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    &__card--signature {
        font-size: 24rpx;
        color: #64748b;
    }

    &__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 16rpx;
        margin-top: 28rpx;
    }

    /* 详细资料元素样式（容器由 hy-card 管理） */
    &__detail--title {
        margin-bottom: 8rpx;
        font-size: 28rpx;
        font-weight: 700;
        color: #0c4a6e;
    }

    &__detail--row {
        display: flex;
        align-items: flex-start;
        gap: 24rpx;
        padding: 16rpx 0;
    }

    &__detail--label {
        flex-shrink: 0;
        width: 140rpx;
        font-size: 24rpx;
        color: #94a3b8;
    }

    &__detail--value {
        flex: 1;
        font-size: 24rpx;
        color: #334155;
        word-break: break-all;
    }

    &__section {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        padding: 32rpx 40rpx 20rpx;

        &--title {
            font-size: 30rpx;
            font-weight: 700;
            color: #0c4a6e;
        }

        &--count {
            font-size: 22rpx;
            color: #94a3b8;
        }
    }

    &__grid {
        display: flex;
        flex-wrap: wrap;
        gap: 20rpx;
        padding: 0 32rpx;

        &--item {
            position: relative;
            width: calc((100% - 40rpx) / 3);
        }

        &--video {
            position: relative;
            top: 0;
            left: 0;
            /* 圆角与 hy-image radius=16(px) 对齐 */
            display: flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            height: 300rpx;
            border-radius: 32rpx;
            overflow: hidden;
            background: linear-gradient(135deg, #334155, #0f172a);
        }

        &--title {
            display: block;
            margin-top: 10rpx;
            overflow: hidden;
            font-size: 22rpx;
            color: #334155;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    &__loading {
        display: flex;
        justify-content: center;
        padding-top: 320rpx;
    }

    &__none {
        padding-top: 240rpx;
    }
}
</style>
