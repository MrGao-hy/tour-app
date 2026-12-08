<script setup lang="ts">
import { computed, getCurrentInstance, ref } from 'vue';
import type { IDailyShare } from '@/api/types';
import FeedActions from './feed-actions.vue';
import FeedInfo from './feed-info.vue';

/**
 * 首页 feed 单条分享项（视频全屏播放 / 图文多图滑动）
 * 播放状态与多图滑动索引由组件内部维护；
 * 父级通过 ref 调用 play / pause 控制滑动切换时的播放（非视频项自动 no-op）
 */
interface IProps {
    /** 分享数据 */
    share: IDailyShare;
    /** 是否为当前滑动项（控制播放引导遮罩显隐） */
    active?: boolean;
    /** 是否可删除（本人或管理员） */
    canDelete?: boolean;
}

const props = withDefaults(defineProps<IProps>(), {
    active: false,
    canDelete: false,
});

const emit = defineEmits<{
    (e: 'user'): void;
    (e: 'comment'): void;
    (e: 'share'): void;
    (e: 'delete'): void;
}>();

const instance = getCurrentInstance();

/** 视频是否播放中（驱动播放引导遮罩显隐与音频按钮旋转） */
const playing = ref(false);
/** 视频是否静音（音频按钮切换，双向持有以便下次播放保持） */
const muted = ref(false);
/** 图文分享的多图滑动索引 */
const imageIndex = ref(0);

const fileType = computed(() => props.share.files?.[0]?.fileType ?? 'image');
const isVideo = computed(() => fileType.value === 'video');
const isImage = computed(() => fileType.value === 'image');
const videoSrc = computed(() => props.share.files?.[0]?.url ?? '');
const imageUrls = computed(() =>
    (props.share.files ?? [])
        .filter(f => f.fileType === 'image')
        .map(f => f.url ?? '')
);
const videoId = computed(() => `feed_video_${props.share.id}`);

const videoCtx = () => uni.createVideoContext(videoId.value, instance?.proxy);

const play = () => {
    if (!isVideo.value) return;
    videoCtx()?.play();
};

const pause = () => {
    if (!isVideo.value) return;
    videoCtx()?.pause();
};

/** 单击切换播放/暂停（仅视频） */
const togglePlay = () => {
    if (!isVideo.value) return;
    if (playing.value) {
        videoCtx()?.pause();
    } else {
        videoCtx()?.play();
    }
};

/* ==================== 点赞与计数（纯前端 mock） ==================== */

/** 基于 share.id 的稳定伪随机数（0~1）：同一条分享刷新后计数保持一致 */
const seededRandom = (seed: string) => {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
        hash = (hash * 31 + seed.charCodeAt(i)) | 0;
    }
    return Math.abs(hash % 1000) / 1000;
};

const liked = ref(false);
/** 随机点赞基数（128~9999），点赞后 +1 */
const likeBase = Math.floor(seededRandom(`${props.share.id}-like`) * 9871) + 128;
const likeCount = computed(() => likeBase + (liked.value ? 1 : 0));
/** 随机评论 / 分享数（mock） */
const commentCount = Math.floor(seededRandom(`${props.share.id}-comment`) * 499) + 1;
const shareCount = Math.floor(seededRandom(`${props.share.id}-share`) * 199) + 1;

/** 爱心爆点动画：key 递增保证元素重建、动画可重复触发 */
const heartVisible = ref(false);
const heartKey = ref(0);
const heartX = ref(0);
const heartY = ref(0);
let heartTimer: ReturnType<typeof setTimeout> | null = null;

/** 在点击位置冒出爱心并放大淡出 */
const burstHeartAt = (e?: { detail?: { x?: number; y?: number } }) => {
    const x = e?.detail?.x;
    const y = e?.detail?.y;
    if (typeof x === 'number') heartX.value = x;
    if (typeof y === 'number') heartY.value = y;
    heartVisible.value = false;
    heartKey.value += 1;
    heartVisible.value = true;
    if (heartTimer) clearTimeout(heartTimer);
    heartTimer = setTimeout(() => (heartVisible.value = false), 800);
};

/** 操作栏点赞：再次点击取消 */
const toggleLike = () => {
    liked.value = !liked.value;
};

/* ==================== 媒体区单击 / 双击（双击点赞） ==================== */

/** 双击判定间隔与单击延迟（延迟期内再次点击判定为双击） */
const DOUBLE_TAP_GAP = 300;
const SINGLE_TAP_DELAY = 260;
let lastTapTime = 0;
let singleTapTimer: ReturnType<typeof setTimeout> | null = null;

/** 媒体区点击：单击播放/暂停（仅视频），双击点赞并冒爱心 */
const onMediaTap = (e?: { detail?: { x?: number; y?: number } }) => {
    const now = Date.now();
    if (now - lastTapTime < DOUBLE_TAP_GAP) {
        lastTapTime = 0;
        if (singleTapTimer) {
            clearTimeout(singleTapTimer);
            singleTapTimer = null;
        }
        if (!liked.value) {
            liked.value = true;
            burstHeartAt(e);
        }
        return;
    }
    lastTapTime = now;
    if (singleTapTimer) clearTimeout(singleTapTimer);
    singleTapTimer = setTimeout(() => {
        singleTapTimer = null;
        togglePlay();
    }, SINGLE_TAP_DELAY);
};

/* ==================== 视频进度条（拖拽快进） ==================== */

const currentTime = ref(0);
const duration = ref(0);
const dragging = ref(false);
const previewTime = ref(0);
/** 拖拽前是否在播放（松手后恢复） */
let wasPlaying = false;
/** 进度条可用宽度（首次触摸时缓存，feed-item 为全屏宽） */
let progressWidth = 0;

const progressPercent = computed(() => {
    if (!duration.value) return 0;
    const current = dragging.value ? previewTime.value : currentTime.value;
    return Math.min(100, Math.max(0, (current / duration.value) * 100));
});

/** 秒数格式化为 m:ss */
const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const onTimeUpdate = (e: {
    detail: { currentTime: number; duration: number };
}) => {
    if (dragging.value) return;
    currentTime.value = e.detail.currentTime || 0;
    if (e.detail.duration) duration.value = e.detail.duration;
};

/** 按下/拖动进度条：暂停视频并实时预览目标时间（stop.prevent 防误触纵向切页） */
const onProgressTouch = (e: { touches?: Array<{ clientX: number }> }) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    if (!dragging.value) {
        dragging.value = true;
        wasPlaying = playing.value;
        videoCtx()?.pause();
    }
    if (!progressWidth) {
        progressWidth = uni.getSystemInfoSync().windowWidth || 375;
    }
    const ratio = Math.min(1, Math.max(0, touch.clientX / progressWidth));
    previewTime.value = ratio * duration.value;
};

/** 松手：seek 到目标位置并恢复播放 */
const onProgressEnd = () => {
    if (!dragging.value) return;
    dragging.value = false;
    currentTime.value = previewTime.value;
    videoCtx()?.seek(previewTime.value);
    if (wasPlaying) videoCtx()?.play();
};

/** 图文多图左右滑动 */
const onImageSwiperChange = (e: { detail: { current: number } }) => {
    imageIndex.value = e.detail.current;
};

defineExpose({ play, pause });
</script>

<template>
    <view class="feed-item">
        <!-- 视频类型：全屏播放 -->
        <video
            v-if="isVideo"
            :id="videoId"
            class="feed-item__video"
            :src="videoSrc"
            loop
            :controls="false"
            :show-center-play-btn="false"
            object-fit="contain"
            play-strategy="1"
            :muted="muted"
            @tap="onMediaTap"
            @timeupdate="onTimeUpdate"
            @play="playing = true"
            @pause="playing = false"
        ></video>
        <!-- 视频未播放时的引导遮罩（浏览器自动播放限制兜底） -->
        <view
            v-if="isVideo && active && !playing"
            class="feed-item__play-mask"
            @tap="onMediaTap"
        >
            <view class="feed-item__play-mask--triangle"></view>
        </view>

        <!-- 双击点赞的爱心爆点动画（定位到点击位置） -->
        <view
            v-if="heartVisible"
            :key="heartKey"
            class="feed-item__heart"
            :style="{ left: `${heartX}px`, top: `${heartY}px` }"
        >
            <hy-icon name="like-fill" color="#FE2C55" size="64"></hy-icon>
        </view>

        <!-- 图文类型：多图左右滑动 -->
        <swiper
            v-else-if="isImage"
            class="feed-item__gallery"
            :current="imageIndex"
            :duration="250"
            @change="onImageSwiperChange"
        >
            <swiper-item
                v-for="(url, imgIndex) in imageUrls"
                :key="imgIndex"
            >
                <view class="feed-item__gallery--image" @tap="onMediaTap">
                    <hy-image
                        :src="url"
                        width="100%"
                        height="100%"
                        mode="widthFix"
                        bg-color="#0F172A"
                    ></hy-image>
                </view>
            </swiper-item>
        </swiper>

        <!-- 多图指示器 -->
        <view v-if="isImage && imageUrls.length > 1" class="feed-item__dots">
            <view
                v-for="(url, imgIndex) in imageUrls"
                :key="imgIndex"
                class="feed-item__dots--dot"
                :class="{
                    'feed-item__dots--dot-active':
                        imgIndex === imageIndex,
                }"
            ></view>
        </view>

        <!-- 视频进度条：细条常态，按住变粗变红并浮出时间气泡（抖音式） -->
        <view
            v-if="isVideo"
            class="feed-item__progress"
            @touchstart.stop.prevent="onProgressTouch"
            @touchmove.stop.prevent="onProgressTouch"
            @touchend="onProgressEnd"
            @touchcancel="onProgressEnd"
        >
            <view
                class="feed-item__progress--track"
                :class="{ 'feed-item__progress--track-active': dragging }"
            >
                <view
                    class="feed-item__progress--play"
                    :style="{ width: `${progressPercent}%` }"
                ></view>
            </view>
            <view
                v-if="dragging"
                class="feed-item__progress--bubble"
                :style="{ left: `${progressPercent}%` }"
            >
                {{ formatTime(previewTime) }}
            </view>
        </view>

        <!-- 左下文案区 -->
        <feed-info :share="share"></feed-info>

        <!-- 右侧操作栏（抖音式：头像 / 点赞 / 评论 / 分享 / 音频静音） -->
        <feed-actions
            :avatar-url="share.avatar?.url ?? ''"
            :liked="liked"
            :like-count="likeCount"
            :comment-count="commentCount"
            :share-count="shareCount"
            :can-delete="canDelete"
            :show-audio="isVideo"
            :playing="playing"
            :muted="muted"
            @user="$emit('user')"
            @toggle-like="toggleLike"
            @comment="$emit('comment')"
            @share="$emit('share')"
            @delete="$emit('delete')"
            @toggle-mute="muted = !muted"
        ></feed-actions>
    </view>
</template>

<style lang="scss" scoped>
.feed-item {
    position: relative;
    width: 100%;
    height: 100%;
    background-color: #0f172a;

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

    /* 双击点赞的爱心爆点（margin 负值居中于点击点，动画只做缩放上飘） */
    &__heart {
        position: absolute;
        z-index: 30;
        width: 64px;
        height: 64px;
        margin-top: -32px;
        margin-left: -32px;
        pointer-events: none;
        animation: heart-burst 0.7s ease-out forwards;
    }

    /* 视频底部进度条：细条常态，按住变粗变红并浮出时间气泡 */
    &__progress {
        position: absolute;
        bottom: 0;
        left: 0;
        z-index: 15;
        display: flex;
        align-items: center;
        width: 100%;
        height: 56rpx;

        &--track {
            position: relative;
            width: 100%;
            height: 4rpx;
            background: rgba(255, 255, 255, 0.25);
            transition: height 0.2s ease-out;

            &-active {
                height: 8rpx;

                /* 拖拽中填充即时跟随手指且变主题红 */
                .feed-item__progress--play {
                    background: #fe2c55;
                    transition: none;
                }
            }
        }

        &--play {
            width: 0;
            height: 100%;
            background: #fff;
            transition: width 0.1s linear;
        }

        &--bubble {
            position: absolute;
            top: -56rpx;
            padding: 8rpx 20rpx;
            font-size: 22rpx;
            font-weight: 600;
            color: #fff;
            pointer-events: none;
            background: rgba(254, 44, 85, 0.95);
            border-radius: 999rpx;
            transform: translateX(-50%);
        }
    }

    &__gallery {
        width: 100%;
        height: 100%;

        &--image {
            overflow: hidden;
            width: 100%;
            height: 100%;

            /* widthFix 图片宽度铺满、高度按比例自适应，
               穿透组件让图片区域 flex 垂直居中（矮图居中、长图居中裁剪） */
            :deep(.hy-image) {
                display: flex;
                align-items: center;
                justify-content: center;
            }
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
}

/* 双击点赞爱心：放大上飘淡出 */
@keyframes heart-burst {
    0% {
        opacity: 0;
        transform: scale(0.3);
    }

    30% {
        opacity: 1;
        transform: scale(1.2);
    }

    60% {
        opacity: 1;
        transform: scale(1);
    }

    100% {
        opacity: 0;
        transform: scale(1.1) translateY(-70px);
    }
}
</style>
