<script setup lang="ts">
import { computed, ref } from 'vue';
import { onReachBottom, onShow } from '@dcloudio/uni-app';
import { getUserListApi } from '@/api/module/user';
import type { IUser } from '@/api/types';
import { useUserStore } from '@/store';
import { resolveFileUrl } from '@/utils/file';

definePage({
    style: {
        navigationStyle: 'custom',
    },
});

const PAGE_SIZE = 20;

const userStore = useUserStore();

const users = ref<IUser[]>([]);
const pageNo = ref(1);
const pages = ref(1);
const total = ref(0);
const firstLoading = ref(true);
const loadingMore = ref(false);

const hasMore = computed(() => pageNo.value < pages.value);

/** 列表底部加载状态（hy-divider 三态）：loadMore 可加载 / loading 加载中 / noMore 没有更多 */
const loadMoreState = computed<'loadMore' | 'loading' | 'noMore'>(() => {
    if (loadingMore.value) return 'loading';
    return hasMore.value ? 'loadMore' : 'noMore';
});

const emptyText = computed(() =>
    userStore.isLogin ? '还没有旅行者加入，快去分享第一条日常吧' : '登录后查看全部旅行者'
);

const avatarOf = (user: IUser) => resolveFileUrl(user.avatar?.url);

const displayNameOf = (user: IUser) => user.name || user.userName || '旅行者';

const roleOf = (user: IUser) => (user.roles ?? []).map(r => r.label).join(' / ');

/** 签名过长截断，避免撑破列表行 */
const signatureOf = (user: IUser) => {
    const text = user.signature || '这个人很懒，什么都没留下';
    return text.length > 30 ? `${text.slice(0, 30)}…` : text;
};

/** 加载用户列表（分页） */
const loadUsers = async (reset = true) => {
    const targetPage = reset ? 1 : pageNo.value + 1;
    if (!reset && (loadingMore.value || !hasMore.value)) return;

    if (reset) {
        pageNo.value = 1;
        firstLoading.value = true;
    } else {
        loadingMore.value = true;
    }
    try {
        const data = await getUserListApi(targetPage, PAGE_SIZE);
        users.value = reset
            ? (data.records ?? [])
            : users.value.concat(data.records ?? []);
        pageNo.value = data.current || targetPage;
        pages.value = data.pages || 1;
        total.value = data.total ?? users.value.length;
    } catch {
        /* 拦截器已提示 */
    } finally {
        firstLoading.value = false;
        loadingMore.value = false;
    }
};

/** tabBar 页：每次展示时刷新，保证新注册用户可见；未登录清空列表 */
onShow(() => {
    if (userStore.isLogin) {
        loadUsers();
    } else {
        users.value = [];
        total.value = 0;
        firstLoading.value = false;
    }
});

onReachBottom(() => {
    if (!firstLoading.value) {
        loadUsers(false);
    }
});

/** 进入用户主页（hy-cell-item click 载荷为 name，string | number） */
const goUser = (id: string | number) => {
    uni.navigateTo({ url: `/pages/user/Index?id=${id}` });
};

/** 旅行者地域分布 */
const goRegionMap = () => {
    uni.navigateTo({ url: '/pages/region/Index' });
};

/** 空态点击：未登录时引导去登录 */
const onEmptyClick = () => {
    if (!userStore.isLogin) {
        uni.navigateTo({ url: '/pages/login/Index' });
    }
};
</script>

<template>
    <view class="users">

        <!-- 统计（左侧总数，右侧分布地图入口） -->
        <view v-if="total" class="users__stat">
            <view class="users__stat--left">
                <text class="users__stat--num">{{ total }}</text>
                <text class="users__stat--label">位旅行者已加入</text>
            </view>
            <view class="users__stat--map" @tap="goRegionMap">
                <hy-icon name="location" color="#0EA5E9" size="14"></hy-icon>
                <text class="users__stat--map-text">分布地图</text>
            </view>
        </view>

        <!-- 首屏加载 -->
        <view v-if="firstLoading" class="users__loading">
            <hy-loading
                text="加载中..."
                mode="spinner"
                color="#0EA5E9"
                text-color="#94A3B8"
                :text-size="11"
                direction="column"
            ></hy-loading>
        </view>

        <!-- 用户列表（hy-card + hy-cell，行分隔线与右箭头由组件内建） -->
        <hy-card
            v-else-if="users.length"
            :border-radius="14"
            box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
            padding="0"
            margin="0 0 24rpx"
        >
            <hy-cell clickable>
                <hy-cell-item
                    v-for="user in users"
                    :key="user.id"
                    :sub="signatureOf(user)"
                    :name="user.id"
                    @click="goUser"
                >
                    <template #icon>
                        <hy-avatar :src="avatarOf(user)" :size="40"></hy-avatar>
                    </template>
                    <template #title>
                        <view class="users__name-row">
                            <text class="users__name">{{ displayNameOf(user) }}</text>
                            <text v-if="roleOf(user)" class="users__role">{{ roleOf(user) }}</text>
                        </view>
                    </template>
                </hy-cell-item>
            </hy-cell>
        </hy-card>

        <!-- 空状态（未登录带去登录按钮） -->
        <hy-empty
            v-else
            :show="true"
            mode="content"
            :description="emptyText"
            :button="userStore.isLogin ? undefined : { text: '去登录', shape: 'circle' }"
            @click="onEmptyClick"
        ></hy-empty>

        <!-- 底部加载状态（loadMore / loading / noMore 三态） -->
        <hy-divider
            v-if="users.length"
            :text="loadMoreState"
            text-color="#94A3B8"
            :text-size="11"
            line-color="#E2E8F0"
        ></hy-divider>
    </view>
</template>

<style lang="scss" scoped>
.users {
    min-height: 100vh;
    padding: 0 32rpx calc(48rpx + env(safe-area-inset-bottom));
    box-sizing: border-box;
    background-color: #f0f9ff;

    &__stat {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 24rpx 8rpx;

        &--left {
            display: flex;
            align-items: baseline;
            gap: 12rpx;
        }

        &--map {
            display: flex;
            align-items: center;
            gap: 8rpx;
            padding: 12rpx 24rpx;
            background: rgba(14, 165, 233, 0.08);
            border-radius: 24rpx;
        }

        &--map-text {
            font-size: 24rpx;
            color: #0ea5e9;
        }

        &--num {
            font-size: 40rpx;
            font-weight: 700;
            color: #0c4a6e;
        }

        &--label {
            font-size: 24rpx;
            color: #64748b;
        }
    }

    &__loading {
        display: flex;
        align-items: center;
        justify-content: center;
        padding-top: 200rpx;
    }

    &__name-row {
        display: flex;
        align-items: center;
        gap: 12rpx;
    }

    &__name {
        font-size: 28rpx;
        font-weight: 600;
        color: #0c4a6e;
    }

    &__role {
        padding: 2rpx 12rpx;
        font-size: 20rpx;
        color: #0ea5e9;
        background: rgba(14, 165, 233, 0.1);
        border-radius: 12rpx;
    }
}
</style>
