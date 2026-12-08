<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import {
    onShareAppMessage,
    onShareTimeline,
    onShow,
} from '@dcloudio/uni-app';
import { IconConfig, useMessage, useToast } from '@hy-app/ui';
import { deleteShareApi, getAllDailyApi } from '@/api/module/daily';
import type { IDailyShare } from '@/api/types';
import { useToolsStore, useUserStore } from '@/store';
import CommentPanel from './components/comment-panel.vue';
import FeedItem from './components/feed-item.vue';
import SharePanel from './components/share-panel.vue';

definePage({
    style: {
        navigationStyle: 'custom',
    },
});

const toast = useToast();
const message = useMessage();
const toolsStore = useToolsStore();
const userStore = useUserStore();

const PAGE_SIZE = 5;

const list = ref<IDailyShare[]>([]);
const current = ref(0);
const pageNo = ref(1);
const pages = ref(1);
const loadingFirst = ref(false);
const loadingMore = ref(false);
/** 视口可用高度（windowHeight 已排除 tabBar） */
const mediaHeight = ref(667);

const hasMore = computed(() => pageNo.value < pages.value);
const isEmpty = computed(() => !loadingFirst.value && list.value.length === 0);

/* ==================== 子组件实例：播放控制 ==================== */

/** feed-item 通过 defineExpose 暴露的播放控制 */
interface FeedItemExpose {
    play: () => void;
    pause: () => void;
}

/** 已渲染的 feed-item 实例（share.id -> instance，仅当前项与相邻项在渲染） */
const itemRefs = new Map<string, FeedItemExpose>();

const setItemRef = (id: string, el: unknown) => {
    const inst = el as FeedItemExpose | null;
    if (inst) itemRefs.set(id, inst);
    else itemRefs.delete(id);
};

const playAt = (index: number) => {
    const share = list.value[index];
    if (!share) return;
    // 非视频项由组件内部 no-op
    itemRefs.get(share.id)?.play();
};

const pauseAt = (index: number) => {
    const share = list.value[index];
    if (!share) return;
    itemRefs.get(share.id)?.pause();
};

/* ==================== 数据加载 ==================== */

const calcHeight = () => {
    const { windowHeight } = uni.getSystemInfoSync();
    // 各端 windowHeight 已排除 tabBar，媒体区沉浸式全屏
    mediaHeight.value = windowHeight;
};

/** 加载第一页 */
const loadFirst = async () => {
    if (!userStore.isLogin) {
        list.value = [];
        return;
    }
    loadingFirst.value = true;
    try {
        const data = await getAllDailyApi(1, PAGE_SIZE);
        list.value = data.records ?? [];
        pageNo.value = data.current || 1;
        pages.value = data.pages || 1;
        current.value = 0;
        await nextTick();
        playAt(0);
    } catch {
        /* 拦截器已提示 */
    } finally {
        loadingFirst.value = false;
    }
};

/** 加载更多（滑动接近底部时触发） */
const loadMore = async () => {
    if (!hasMore.value || loadingMore.value) return;
    loadingMore.value = true;
    try {
        const data = await getAllDailyApi(pageNo.value + 1, PAGE_SIZE);
        list.value = list.value.concat(data.records ?? []);
        pageNo.value = data.current || pageNo.value + 1;
        pages.value = data.pages || pages.value;
    } catch {
        /* 拦截器已提示 */
    } finally {
        loadingMore.value = false;
    }
};

/* ==================== 交互与导航 ==================== */

const onSwiperChange = (e: { detail: { current: number } }) => {
    const prev = current.value;
    const next = e.detail.current;
    current.value = next;
    pauseAt(prev);
    playAt(next);
    // 接近末尾时预加载下一页
    if (next >= list.value.length - 2) {
        loadMore();
    }
};

/** 头像点击：进入用户主页 */
const goUserPage = (share: IDailyShare) => {
    uni.navigateTo({ url: `/pages/user/Index?id=${share.userId}` });
};

/** 悬浮按钮：去发布（未登录先登录） */
const onPublish = () => {
    if (!userStore.isLogin) {
        uni.navigateTo({ url: '/pages/login/Index' });
        return;
    }
    uni.navigateTo({ url: '/pages/publish/Index' });
};

/** 空状态按钮：未登录去登录，已登录去发布 */
const onEmptyAction = () => {
    if (userStore.isLogin) {
        onPublish();
        return;
    }
    uni.navigateTo({ url: '/pages/login/Index' });
};

/** 是否本人的分享或管理员（可删除） */
const canDelete = (share: IDailyShare) => {
    if (!userStore.isLogin) return false;
    return share.userId === userStore.userInfo?.id || userStore.isAdmin;
};

/** 删除分享（本人或管理员） */
const onDelete = (share: IDailyShare) => {
    // useMessage 驱动全局确认弹窗（confirm 回调返回 Promise 时按钮自动 loading）
    message.confirm({
        title: '删除动态',
        content: '确定删除这条日常吗？删除后不可恢复',
        confirmText: '删除',
        confirm: async () => {
            try {
                await deleteShareApi(share.id);
                toast.success('已删除');
                list.value = list.value.filter(item => item.id !== share.id);
                if (current.value >= list.value.length) {
                    current.value = Math.max(0, list.value.length - 1);
                }
                await nextTick();
                playAt(current.value);
            } catch {
                /* 拦截器已提示 */
            }
        },
    });
};

/* ==================== 评论 / 分享面板 ==================== */

const commentVisible = ref(false);
const shareVisible = ref(false);
/** 打开面板时对应的分享（用于面板展示与分享内容） */
const panelShare = ref<IDailyShare | null>(null);

const onComment = (share: IDailyShare) => {
    panelShare.value = share;
    commentVisible.value = true;
};

const onShare = (share: IDailyShare) => {
    panelShare.value = share;
    shareVisible.value = true;
};

/** 分享面板「微信好友」按钮（open-type=share）触发的小程序转发内容 */
onShareAppMessage(() => {
    const s = panelShare.value;
    return {
        title: s?.title || s?.content || `${s?.userName || '旅行者'}的旅行日常`,
        path: `/pages/detail/Index?id=${s?.id ?? ''}`,
        imageUrl: s?.shareUrl,
    };
});

/** 朋友圈分享内容（右上角菜单分享时生效） */
onShareTimeline(() => {
    const s = panelShare.value;
    return {
        title: s?.title || s?.content || `${s?.userName || '旅行者'}的旅行日常`,
        query: `id=${s?.id ?? ''}`,
        imageUrl: s?.shareUrl,
    };
});

/** 发布完成后刷新（发布页设置标记） */
onShow(() => {
    calcHeight();
    if (uni.getStorageSync('need_refresh_feed')) {
        uni.removeStorageSync('need_refresh_feed');
        loadFirst();
    }
});

// 首次进入加载数据
calcHeight();
loadFirst();
</script>

<template>
    <view class="feed" :style="{ height: `${mediaHeight}px` }">
        <!-- 媒体区：纵向滑动（沉浸式全屏，无顶栏） -->
        <view class="feed__media" :style="{ height: `${mediaHeight}px` }">
            <swiper
                v-if="list.length"
                class="feed__swiper"
                vertical
                :current="current"
                :duration="300"
                @change="onSwiperChange"
            >
                <swiper-item
                    v-for="(share, index) in list"
                    :key="share.id"
                    class="feed__item"
                >
                    <!-- 只渲染当前项与相邻项，避免多个视频同时加载 -->
                    <feed-item
                        v-if="Math.abs(index - current) <= 1"
                        :ref="el => setItemRef(share.id, el)"
                        :share="share"
                        :active="index === current"
                        :can-delete="canDelete(share)"
                        @user="goUserPage(share)"
                        @comment="onComment(share)"
                        @share="onShare(share)"
                        @delete="onDelete(share)"
                    ></feed-item>
                    <view v-else class="feed__placeholder"></view>
                </swiper-item>
            </swiper>

            <!-- 空状态 / 未登录 -->
            <hy-empty
                :show="isEmpty"
                mode="content"
                :description="
                    userStore.isLogin
                        ? '还没有日常动态，快来发布第一条吧'
                        : '登录后即可浏览大家的日常'
                "
                :button="{
                    text: userStore.isLogin ? '去发布' : '去登录',
                    shape: 'circle',
                }"
                @click="onEmptyAction"
            ></hy-empty>

            <!-- 首屏加载 -->
            <view v-if="loadingFirst && !list.length" class="feed__loading">
                <hy-loading
                    text="加载中..."
                    mode="spinner"
                    :color="toolsStore.themeColor"
                    text-color="#94A3B8"
                    :text-size="11"
                    direction="column"
                ></hy-loading>
            </view>
        </view>

        <!-- 评论面板（空态占位） -->
        <comment-panel
            v-model:show="commentVisible"
            :share="panelShare"
        ></comment-panel>

        <!-- 分享面板 -->
        <share-panel
            v-model:show="shareVisible"
            :share="panelShare"
        ></share-panel>

        <hy-float-button
            :inactive-icon="IconConfig.CAMERA"
            position="left-bottom"
            :gap="{ left: 24, right: 24, top: 24, bottom: 124 }"
            :expandable="false"
            @click="onPublish"
        ></hy-float-button>
    </view>
</template>

<style lang="scss" scoped>
.feed {
    display: flex;
    flex-direction: column;
    /* #ifdef H5  */
    height: calc(100vh - 50px);
    /* #endif */
    /* #ifndef H5  */
    height: 100vh;
    /* #endif */

    &__media {
        position: relative;
        min-height: 0;
    }

    &__swiper,
    &__item {
        width: 100%;
        height: 100%;
    }

    &__placeholder {
        width: 100%;
        height: 100%;
        background-color: #0f172a;
    }

    &__loading {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 20rpx;
        width: 100%;
        height: 100%;
        background-color: $hy-background;
    }
}
</style>
