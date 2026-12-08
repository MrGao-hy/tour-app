<script setup lang="ts">
import { computed } from 'vue';
import { IconConfig } from '@hy-app/ui';

/**
 * 首页 feed 右侧操作栏（抖音式：头像 / 点赞 / 评论 / 分享 / 音频静音）
 * 纯展示 + 事件分发：点赞状态由父级维护（双击点赞与按钮共用同一数据源）
 */
interface IProps {
    /** 头像地址 */
    avatarUrl: string;
    /** 是否已点赞 */
    liked: boolean;
    /** 点赞数量 */
    likeCount: number;
    /** 评论数量 */
    commentCount: number;
    /** 分享数量 */
    shareCount: number;
    /** 是否可删除（本人或管理员） */
    canDelete?: boolean;
    /** 是否显示音频按钮（仅视频分享） */
    showAudio?: boolean;
    /** 视频是否播放中（驱动音频按钮旋转） */
    playing?: boolean;
    /** 是否静音 */
    muted?: boolean;
}

const props = withDefaults(defineProps<IProps>(), {
    canDelete: false,
    showAudio: false,
    playing: false,
    muted: false,
});

defineEmits<{
    (e: 'user'): void;
    (e: 'toggle-like'): void;
    (e: 'comment'): void;
    (e: 'share'): void;
    (e: 'delete'): void;
    (e: 'toggle-mute'): void;
}>();

/** 音频播放中（视频播放且未静音）：唱片式旋转，静音或暂停即停止 */
const spinning = computed(
    () => props.showAudio && props.playing && !props.muted
);
</script>

<template>
    <view class="feed-actions">
        <view class="feed-actions__avatar" @tap.stop="$emit('user')">
            <hy-avatar :src="avatarUrl" :size="44"></hy-avatar>
        </view>
        <view
            class="feed-actions__btn"
            :class="{ 'feed-actions__btn--liked': liked }"
            @tap.stop="$emit('toggle-like')"
        >
            <hy-icon
                :name="IconConfig.LIKE_FILL"
                :color="liked ? '#FE2C55' : 'rgba(255,255,255,0.92)'"
                size="40"
            ></hy-icon>
            <text class="feed-actions__label">{{ likeCount }}</text>
        </view>
        <view class="feed-actions__btn" @tap.stop="$emit('comment')">
            <hy-icon
                :name="IconConfig.COMMENT_FILL"
                color="rgba(255,255,255,0.92)"
                size="34"
            ></hy-icon>
            <text class="feed-actions__label">{{ commentCount }}</text>
        </view>
        <view class="feed-actions__btn" @tap.stop="$emit('share')">
            <hy-icon
                :name="IconConfig.SHARE_FILL"
                color="rgba(255,255,255,0.92)"
                size="34"
            ></hy-icon>
            <text class="feed-actions__label">{{ shareCount }}</text>
        </view>
        <!-- 音频静音按钮：播放中且未静音时唱片式旋转，点击切换静音 -->
        <view
            v-if="showAudio"
            class="feed-actions__audio"
            @tap.stop="$emit('toggle-mute')"
        >
            <view
                class="feed-actions__audio--disc"
                :class="{ 'feed-actions__audio--disc-spin': spinning }"
            >
                <hy-icon
                    :name="
                        muted
                            ? IconConfig.VOLUME_MUTE_FILL
                            : IconConfig.VOLUME_NOTICE_FILL
                    "
                    color="rgba(255,255,255,0.92)"
                    size="32"
                ></hy-icon>
            </view>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.feed-actions {
    position: absolute;
    right: 20rpx;
    bottom: 48rpx;
    z-index: 10;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 36rpx;

    &__avatar {
        padding: 4rpx;
        border: 2rpx solid rgba(255, 255, 255, 0.8);
        border-radius: 50%;
    }

    &__btn {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6rpx;
        transition: transform 0.15s ease-out;

        &:active {
            transform: scale(0.92);
        }
    }

    /* 点赞瞬间的弹跳反馈 */
    &__btn--liked {
        animation: like-pop 0.3s ease-out;
    }

    /* 音频静音按钮：半透明圆形底座（抖音式，与头像同量级），外层负责点击缩放、内层负责旋转 */
    &__audio {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 96rpx;
        height: 96rpx;
        background: rgba(255, 255, 255, 0.22);
        border-radius: 50%;
        transition: transform 0.15s ease-out;

        &:active {
            transform: scale(0.92);
        }

        &--disc {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            height: 100%;
        }

        /* 音频播放中：唱片式持续旋转 */
        &--disc-spin {
            animation: audio-spin 3s linear infinite;
        }
    }

    &__label {
        font-size: 24rpx;
        color: rgba(255, 255, 255, 0.92);
    }
}

/* 点赞弹跳 */
@keyframes like-pop {
    0% {
        transform: scale(0.7);
    }

    50% {
        transform: scale(1.25);
    }

    100% {
        transform: scale(1);
    }
}

/* 音频播放中的唱片旋转 */
@keyframes audio-spin {
    to {
        transform: rotate(360deg);
    }
}
</style>
