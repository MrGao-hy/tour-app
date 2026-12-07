<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onReachBottom } from '@dcloudio/uni-app';
import { useToast } from '@hy-app/ui';
import { getShareCoversApi } from '@/api/module/daily';
import { getUserInfoApi } from '@/api/module/user';
import type { IShareCover, IUser } from '@/api/types';
import { useToolsStore } from '@/store';
import DetailInfoCard from './components/detail-info-card.vue';
import ProfileCard from './components/profile-card.vue';
import ShareGrid from './components/share-grid.vue';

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

const shares = ref<IShareCover[]>([]);
const pageNo = ref(1);
const pages = ref(1);
const total = ref(0);
const sharesLoading = ref(true);
const loadingMore = ref(false);

const hasMore = computed(() => pageNo.value < pages.value);

/** 列表底部加载状态（hy-divider 三态）：loadMore 可加载 / loading 加载中 / noMore 没有更多 */
const loadMoreState = computed<'loadMore' | 'loading' | 'noMore'>(() => {
    if (loadingMore.value) return 'loading';
    return hasMore.value ? 'loadMore' : 'noMore';
});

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

/** 加载该用户的日常（分页，轻量封面接口：缩略图/视频截图） */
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
        const data = await getShareCoversApi(targetPage, PAGE_SIZE, userId.value);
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

const goDetail = (share: IShareCover) => {
    uni.navigateTo({ url: `/pages/detail/Index?id=${share.shareId}` });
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
            <!-- 用户信息卡（上叠渐变头部）：头像点击预览 + 资料标签 -->
            <profile-card :user="userInfo"></profile-card>

            <!-- 详细资料：copyable 行长按复制 -->
            <detail-info-card :user="userInfo"></detail-info-card>

            <!-- 日常动态 -->
            <view class="user__section">
                <text class="user__section--title">TA 的日常</text>
                <text class="user__section--count">共 {{ total }} 条</text>
            </view>

            <share-grid
                v-if="shares.length"
                :shares="shares"
                @item="goDetail"
            ></share-grid>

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
