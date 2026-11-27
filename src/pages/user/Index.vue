<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onReachBottom } from '@dcloudio/uni-app';
import { useToast } from '@hy-app/ui';
import { getUserDailyApi } from '@/api/module/daily';
import { getUserInfoApi } from '@/api/module/user';
import type { IDailyShare, IUser } from '@/api/types';
import { resolveFileUrl } from '@/utils/file';

definePage({
    style: {
        navigationStyle: 'custom',
    },
});

const PAGE_SIZE = 12;

const toast = useToast();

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
const avatarUrl = computed(() => resolveFileUrl(userInfo.value?.avatar?.url));

const roleLabel = computed(() => {
    const roles = userInfo.value?.roles ?? [];
    return roles.map(r => r.label).join(' / ');
});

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
const TAG_BLUE = '#0EA5E9';
/** 女生标签配色（粉色） */
const TAG_PINK = '#EC4899';

/** 资料标签：性别（女粉/男蓝）/ 星座 / 加入时间（其余进详细资料） */
const profileTags = computed(() => {
    const info = userInfo.value;
    if (!info) return [];
    const tags: { icon: string; text: string; color: string }[] = [];
    if (sexLabel.value) {
        tags.push({
            icon: 'people',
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
    const region = [info.province, info.city, info.counties].filter(Boolean).join(' ');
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
    if (first) return resolveFileUrl(first.url);
    return resolveFileUrl(share.shareUrl);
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
        <view class="user__header">
            <hy-navbar
                title="个人主页"
                bg-color="transparent"
                title-color="#ffffff"
                :fixed="false"
                @left-click="goBack"
            >
                <!-- 自定义返回按钮（插槽在点击区域内，@left-click 仍会触发） -->
                <template #left>
                    <view class="user__nav-back">
                        <hy-icon name="arrow-left" color="#ffffff" size="20"></hy-icon>
                    </view>
                </template>
            </hy-navbar>
        </view>

        <!-- 首屏加载 -->
        <view v-if="profileLoading" class="user__loading">
            <hy-loading
                text="加载中..."
                mode="spinner"
                color="#0EA5E9"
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
                    shape: 'circle'
                }"
                @click="goBack"
            ></hy-empty>
        </view>

        <template v-else>
            <!-- 用户信息卡（上叠渐变头部） -->
            <view class="user__card">
                <view class="user__card--head">
                    <view class="user__card--avatar" @tap="previewAvatar">
                        <hy-avatar :src="avatarUrl" size="large"></hy-avatar>
                    </view>
                    <view class="user__card--info">
                        <view class="user__card--name-row">
                            <text class="user__card--name">{{ displayName }}</text>
                            <text v-if="roleLabel" class="user__card--role">{{ roleLabel }}</text>
                        </view>
                        <text class="user__card--signature">
                            {{ userInfo.signature || '这个人很懒，什么都没留下' }}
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
            </view>

            <!-- 详细资料 -->
            <view v-if="detailRows.length" class="user__detail">
                <view class="user__detail--title">详细资料</view>
                <view
                    v-for="row in detailRows"
                    :key="row.label"
                    class="user__detail--row"
                >
                    <text class="user__detail--label">{{ row.label }}</text>
                    <text class="user__detail--value">{{ row.value }}</text>
                </view>
            </view>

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
                        :src="coverOf(share)"
                        width="100%"
                        height="300rpx"
                        mode="aspectFill"
                        bg-color="#E2E8F0"
                        radius="16"
                    ></hy-image>
                    <!-- 视频标识 -->
                    <view
                        v-if="share.files?.[0]?.fileType === 'video'"
                        class="user__grid--video-tag"
                    >
                        <hy-icon name="right" color="#fff" size="10"></hy-icon>
                    </view>
                    <text class="user__grid--title">{{ share.title || '无标题' }}</text>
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
    min-height: 100vh;
    padding-bottom: 48rpx;
    box-sizing: border-box;
    background-color: #f0f9ff;

    &__header {
        /* 底部圆弧 + 供信息卡上叠的空间 */
        padding-bottom: 110rpx;
        background: linear-gradient(150deg, #0ea5e9 0%, #38bdf8 100%);
        border-radius: 0 0 40rpx 40rpx;
    }

    &__nav-back {
        display: flex;
        align-items: center;
        justify-content: center;
        /* 88rpx ≈ 44px，满足最小触摸目标 */
        width: 88rpx;
        height: 88rpx;
        background: rgba(255, 255, 255, 0.22);
        border-radius: 50%;

        &:active {
            background: rgba(255, 255, 255, 0.35);
        }
    }

    &__card {
        position: relative;
        z-index: 1;
        margin: -80rpx 32rpx 0;
        padding: 36rpx 24rpx;
        background: #ffffff;
        border-radius: 28rpx;
        box-shadow: 0 8rpx 40rpx rgba(14, 165, 233, 0.08);

        &--head {
            display: flex;
            align-items: center;
            gap: 28rpx;
        }

        &--avatar {
            flex-shrink: 0;
        }

        &--info {
            display: flex;
            flex: 1;
            flex-direction: column;
            gap: 10rpx;
            min-width: 0;
        }

        &--name-row {
            display: flex;
            align-items: center;
            gap: 16rpx;
        }

        &--name {
            overflow: hidden;
            font-size: 34rpx;
            font-weight: 700;
            color: #0c4a6e;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        &--role {
            flex-shrink: 0;
            padding: 4rpx 16rpx;
            font-size: 20rpx;
            color: #0ea5e9;
            background: rgba(14, 165, 233, 0.1);
            border-radius: 16rpx;
        }

        &--signature {
            font-size: 24rpx;
            color: #64748b;
        }
    }

    &__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 16rpx;
        margin-top: 28rpx;
    }

    &__detail {
        margin: 24rpx 32rpx 0;
        padding: 28rpx 24rpx;
        background: #ffffff;
        border-radius: 28rpx;
        box-shadow: 0 8rpx 40rpx rgba(14, 165, 233, 0.08);

        &--title {
            margin-bottom: 8rpx;
            font-size: 28rpx;
            font-weight: 700;
            color: #0c4a6e;
        }

        &--row {
            display: flex;
            align-items: flex-start;
            gap: 24rpx;
            padding: 16rpx 0;
        }

        &--label {
            flex-shrink: 0;
            width: 140rpx;
            font-size: 24rpx;
            color: #94a3b8;
        }

        &--value {
            flex: 1;
            font-size: 24rpx;
            color: #334155;
            word-break: break-all;
        }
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

        &--video-tag {
            position: absolute;
            top: 12rpx;
            left: 12rpx;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 40rpx;
            height: 40rpx;
            background: rgba(0, 0, 0, 0.55);
            border-radius: 50%;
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
