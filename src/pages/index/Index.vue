<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { useMessage, useToast } from '@hy-app/ui';
import { deleteShareApi, getAllDailyApi } from '@/api/module/daily';
import type { IDailyShare } from '@/api/types';
import { useUserStore } from '@/store';
import { resolveFileUrl } from '@/utils/file';

definePage({
    style: {
        navigationStyle: 'custom',
    },
});

const toast = useToast();
const message = useMessage();
const userStore = useUserStore();
const instance = getCurrentInstance();

const PAGE_SIZE = 5;

const list = ref<IDailyShare[]>([]);
const current = ref(0);
const pageNo = ref(1);
const pages = ref(1);
const loadingFirst = ref(false);
const loadingMore = ref(false);
/** 视口可用高度（windowHeight 已排除 tabBar） */
const mediaHeight = ref(667);
/** 正在播放中的视频（share.id -> playing） */
const playingMap = ref<Record<string, boolean>>({});
/** 图文分享的多图滑动索引（share.id -> index） */
const imageIndexMap = ref<Record<string, number>>({});

const hasMore = computed(() => pageNo.value < pages.value);
const isEmpty = computed(() => !loadingFirst.value && list.value.length === 0);

/** 当前项首个文件的类型 */
const fileTypeOf = (share: IDailyShare) =>
    share.files?.[0]?.fileType ?? 'image';
const imageUrlsOf = (share: IDailyShare) =>
    (share.files ?? [])
        .filter(f => f.fileType === 'image')
        .map(f => resolveFileUrl(f.url));
const avatarUrlOf = (share: IDailyShare) => resolveFileUrl(share.avatar?.url);
const videoIdOf = (share: IDailyShare) => `feed_video_${share.id}`;
const imageIndexOf = (share: IDailyShare) => imageIndexMap.value[share.id] ?? 0;

/** 是否本人的分享或管理员（可删除） */
const canDelete = (share: IDailyShare) => {
    if (!userStore.isLogin) return false;
    return share.userId === userStore.userInfo?.id || userStore.isAdmin;
};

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
        playingMap.value = {};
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

const playAt = (index: number) => {
    const share = list.value[index];
    if (!share || fileTypeOf(share) !== 'video') return;
    uni.createVideoContext(videoIdOf(share), instance?.proxy)?.play();
};

const pauseAt = (index: number) => {
    const share = list.value[index];
    if (!share || fileTypeOf(share) !== 'video') return;
    uni.createVideoContext(videoIdOf(share), instance?.proxy)?.pause();
};

const onSwiperChange = (e: { detail: { current: number } }) => {
    const prev = current.value;
    const next = e.detail.current;
    current.value = next;
    playingMap.value = {};
    pauseAt(prev);
    playAt(next);
    // 接近末尾时预加载下一页
    if (next >= list.value.length - 2) {
        loadMore();
    }
};

/** 图文多图左右滑动 */
const onImageSwiperChange = (
    share: IDailyShare,
    e: { detail: { current: number } }
) => {
    imageIndexMap.value = {
        ...imageIndexMap.value,
        [share.id]: e.detail.current,
    };
};

/** 单击切换播放/暂停（仅视频） */
const togglePlay = (share: IDailyShare) => {
    if (fileTypeOf(share) !== 'video') return;
    const ctx = uni.createVideoContext(videoIdOf(share), instance?.proxy);
    if (playingMap.value[share.id]) {
        ctx?.pause();
    } else {
        ctx?.play();
    }
};

const onVideoPlay = (share: IDailyShare) => {
    playingMap.value = { ...playingMap.value, [share.id]: true };
};

const onVideoPause = (share: IDailyShare) => {
    playingMap.value = { ...playingMap.value, [share.id]: false };
};

/** 头像点击：进入用户主页 */
const goUserPage = (share: IDailyShare) => {
    uni.navigateTo({ url: `/pages/user/Index?id=${share.userId}` });
};

/** 悬浮按钮：去发布 */
const onPublish = () => {
    if (!userStore.isLogin) {
        uni.navigateTo({ url: '/pages/login/Index' });
        return;
    }
    uni.navigateTo({ url: '/pages/publish/Index' });
};

/** 顶部头像：未登录去登录，已登录去我的页面 */
const onHeaderUser = () => {
    if (!userStore.isLogin) {
        uni.navigateTo({ url: '/pages/login/Index' });
        return;
    }
    uni.switchTab({ url: '/pages/mine/Index' });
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
                    <template v-if="Math.abs(index - current) <= 1">
                        <!-- 视频类型：全屏播放 -->
                        <video
                            v-if="fileTypeOf(share) === 'video'"
                            :id="videoIdOf(share)"
                            class="feed__video"
                            :src="resolveFileUrl(share.files?.[0]?.url)"
                            loop
                            :controls="false"
                            :show-center-play-btn="false"
                            object-fit="contain"
                            play-strategy="1"
                            @tap="togglePlay(share)"
                            @play="onVideoPlay(share)"
                            @pause="onVideoPause(share)"
                        ></video>
                        <!-- 视频未播放时的引导遮罩（浏览器自动播放限制兜底） -->
                        <view
                            v-if="
                                fileTypeOf(share) === 'video' &&
                                !playingMap[share.id] &&
                                index === current
                            "
                            class="feed__play-mask"
                            @tap="togglePlay(share)"
                        >
                            <view class="feed__play-mask--triangle"></view>
                        </view>

                        <!-- 图文类型：多图左右滑动 -->
                        <swiper
                            v-else-if="fileTypeOf(share) === 'image'"
                            class="feed__gallery"
                            :current="imageIndexOf(share)"
                            :duration="250"
                            @change="onImageSwiperChange(share, $event)"
                        >
                            <swiper-item
                                v-for="(url, imgIndex) in imageUrlsOf(share)"
                                :key="imgIndex"
                            >
                                <view
                                    class="feed__gallery--image"
                                >
                                    <hy-image
                                        :src="url"
                                        width="100%"
                                        height="100%"
                                        mode="aspectFit"
                                        bg-color="#0F172A"
                                    ></hy-image>
                                </view>
                            </swiper-item>
                        </swiper>

                        <!-- 多图指示器 -->
                        <view
                            v-if="
                                fileTypeOf(share) === 'image' &&
                                imageUrlsOf(share).length > 1
                            "
                            class="feed__dots"
                        >
                            <view
                                v-for="(url, imgIndex) in imageUrlsOf(share)"
                                :key="imgIndex"
                                class="feed__dots--dot"
                                :class="{
                                    'feed__dots--dot-active':
                                        imgIndex === imageIndexOf(share),
                                }"
                            ></view>
                        </view>
                    </template>
                    <view v-else class="feed__placeholder"></view>

                    <!-- 媒体上的文案区（白字 + 渐变遮罩，媒体内容不可控故保持白字） -->
                    <view class="feed__info">
                        <text class="feed__info--user"
                            >@{{ share.userName || '旅行者' }}</text
                        >
                        <text v-if="share.title" class="feed__info--title"
                            ># {{ share.title }}</text
                        >
                        <text
                            v-if="share.content"
                            class="feed__info--content"
                            >{{ share.content }}</text
                        >
                        <view class="feed__info--meta">
                            <text>{{ share.createTime }}</text>
                            <text v-if="share.fileCount"
                                >{{ share.fileCount }} 个文件</text
                            >
                        </view>
                    </view>

                    <!-- 右侧操作栏 -->
                    <view class="feed__actions">
                        <view class="feed__actions--avatar" @tap.stop="goUserPage(share)">
                            <hy-avatar
                                :src="avatarUrlOf(share)"
                                size="small"
                            ></hy-avatar>
                        </view>
                        <view
                            v-if="canDelete(share)"
                            class="feed__actions--btn"
                            @tap.stop="onDelete(share)"
                        >
                            <hy-icon
                                name="delete"
                                color="rgba(255,255,255,0.92)"
                                size="24"
                            ></hy-icon>
                            <text class="feed__actions--label">删除</text>
                        </view>
                    </view>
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
            >
                <template #default>
                    <hy-button
                        shape="circle"
                        :custom-style="{ flex: '1', width: '100%' }"
                        :text="userStore.isLogin ? '去发布' : '去登录'"
                        @tap="userStore.isLogin ? onPublish() : onHeaderUser()"
                    ></hy-button>
                </template>
            </hy-empty>

            <!-- 首屏加载 -->
            <view v-if="loadingFirst && !list.length" class="feed__loading">
                <hy-icon
                    name="loading"
                    color="#0EA5E9"
                    size="28"
                    is-rotate
                ></hy-icon>
                <text class="feed__loading--text">加载中...</text>
            </view>
        </view>

        <!-- 悬浮发布按钮（活力橙） -->
        <hy-float-button
            icon="camera"
            position="left-bottom"
            :gap="{ left: 24, right: 24, top: 24, bottom: 124 }"
            bg-color="#F97316"
            icon-color="#ffffff"
            :shadow="true"
            @click="onPublish"
        ></hy-float-button>
    </view>
</template>

<style lang="scss" scoped>
.feed {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background-color: #f0f9ff;

    &__media {
        position: relative;
        min-height: 0;
    }

    &__swiper,
    &__item {
        width: 100%;
        height: 100%;
    }

    &__item {
        position: relative;
        background-color: #0f172a;
    }

    &__video {
        width: 100%;
        height: 100%;
    }

    &__play-mask {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        display: flex;
        align-items: center;
        justify-content: center;
        width: 120rpx;
        height: 120rpx;
        background: rgba(15, 23, 42, 0.5);
        border-radius: 50%;

        &--triangle {
            width: 0;
            height: 0;
            margin-left: 10rpx;
            border-style: solid;
            border-width: 24rpx 0 24rpx 40rpx;
            border-color: transparent transparent transparent
                rgba(255, 255, 255, 0.9);
        }
    }

    &__gallery {
        width: 100%;
        height: 100%;

        &--image {
            width: 100%;
            height: 100%;
        }
    }

    &__dots {
        position: absolute;
        top: calc(env(safe-area-inset-top) + 24rpx);
        left: 50%;
        transform: translateX(-50%);
        z-index: 20;
        display: flex;
        gap: 12rpx;
        padding: 10rpx 20rpx;
        background: rgba(15, 23, 42, 0.35);
        border-radius: 24rpx;

        &--dot {
            width: 12rpx;
            height: 12rpx;
            background: rgba(255, 255, 255, 0.4);
            border-radius: 50%;
            transition: all 0.2s;

            &-active {
                width: 32rpx;
                background: #fff;
                border-radius: 12rpx;
            }
        }
    }

    &__placeholder {
        width: 100%;
        height: 100%;
        background-color: #0f172a;
    }

    &__info {
        position: absolute;
        bottom: 40rpx;
        left: 32rpx;
        z-index: 10;
        display: flex;
        flex-direction: column;
        gap: 12rpx;
        width: 520rpx;
        padding: 24rpx;
        background: linear-gradient(
            to top,
            rgba(15, 23, 42, 0.55),
            rgba(15, 23, 42, 0)
        );
        border-radius: 20rpx;

        &--user {
            font-size: 30rpx;
            font-weight: 600;
            color: #fff;
        }

        &--title {
            font-size: 28rpx;
            font-weight: 600;
            color: #fff;
        }

        &--content {
            display: -webkit-box;
            overflow: hidden;
            font-size: 26rpx;
            line-height: 1.5;
            color: rgba(255, 255, 255, 0.88);
            text-overflow: ellipsis;
            word-break: break-all;
            -webkit-box-orient: vertical;
            -webkit-line-clamp: 3;
        }

        &--meta {
            display: flex;
            gap: 24rpx;
            font-size: 22rpx;
            color: rgba(255, 255, 255, 0.6);
        }
    }

    &__actions {
        position: absolute;
        right: 24rpx;
        bottom: 60rpx;
        z-index: 10;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 36rpx;

        &--avatar {
            padding: 4rpx;
            border: 2rpx solid rgba(255, 255, 255, 0.8);
            border-radius: 50%;
        }

        &--btn {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 6rpx;
            padding: 14rpx;
            background: rgba(15, 23, 42, 0.35);
            border-radius: 18rpx;
        }

        &--label {
            font-size: 20rpx;
            color: rgba(255, 255, 255, 0.92);
        }
    }

    &__empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 32rpx;
        width: 100%;
        height: 100%;
        background-color: #f0f9ff;

        /* hy-empty 弹性收缩，保证按钮不被推出容器 */
        &--empty-wrap {
            display: flex;
            flex: 1;
            align-items: center;
            justify-content: center;
            min-height: 0;
            width: 100%;
        }

        &--btn {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 320rpx;
            height: 88rpx;
            background: #0ea5e9;
            border-radius: 44rpx;
            box-shadow: 0 8rpx 24rpx rgba(14, 165, 233, 0.35);

            &:active {
                opacity: 0.85;
            }
        }

        &--btn-text {
            font-size: 28rpx;
            font-weight: 600;
            color: #fff;
        }
    }

    &__loading {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 20rpx;
        width: 100%;
        height: 100%;
        background-color: #f0f9ff;

        &--text {
            font-size: 24rpx;
            color: #64748b;
        }
    }
}
</style>
