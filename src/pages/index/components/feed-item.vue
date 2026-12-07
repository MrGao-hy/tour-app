<script setup lang="ts">
import { computed, getCurrentInstance, ref } from 'vue';
import type { IDailyShare } from '@/api/types';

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
    (e: 'delete'): void;
}>();

const instance = getCurrentInstance();

/** 视频是否播放中（驱动播放引导遮罩显隐） */
const playing = ref(false);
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
const avatarUrl = computed(() => props.share.avatar?.url ?? '');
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
            @tap="togglePlay"
            @play="playing = true"
            @pause="playing = false"
        ></video>
        <!-- 视频未播放时的引导遮罩（浏览器自动播放限制兜底） -->
        <view
            v-if="isVideo && active && !playing"
            class="feed-item__play-mask"
            @tap="togglePlay"
        >
            <view class="feed-item__play-mask--triangle"></view>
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
                <view class="feed-item__gallery--image">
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

        <!-- 媒体上的文案区（白字 + 渐变遮罩，媒体内容不可控故保持白字） -->
        <view class="feed-item__info">
            <text class="feed-item__info--user"
                >@{{ share.userName || '旅行者' }}</text
            >
            <text v-if="share.title" class="feed-item__info--title"
                ># {{ share.title }}</text
            >
            <text v-if="share.content" class="feed-item__info--content">{{
                share.content
            }}</text>
            <view class="feed-item__info--meta">
                <text>{{ share.createTime }}</text>
                <text v-if="share.fileCount"
                    >{{ share.fileCount }} 个文件</text
                >
            </view>
        </view>

        <!-- 右侧操作栏 -->
        <view class="feed-item__actions">
            <view
                class="feed-item__actions--avatar"
                @tap.stop="$emit('user')"
            >
                <hy-avatar :src="avatarUrl" size="small"></hy-avatar>
            </view>
            <view
                v-if="canDelete"
                class="feed-item__actions--btn"
                @tap.stop="$emit('delete')"
            >
                <hy-icon
                    name="delete"
                    color="rgba(255,255,255,0.92)"
                    size="24"
                ></hy-icon>
                <text class="feed-item__actions--label">删除</text>
            </view>
        </view>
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
}
</style>
