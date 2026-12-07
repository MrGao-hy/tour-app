<script setup lang="ts">
import { IconConfig } from '@hy-app/ui';
/**
 * 我的页日常横滑格子项（封面 + 视频播放图标 + 删除按钮 + 标题）
 * 数据来自轻量封面接口（IShareCover）：封面地址由页面层传入（视频为截图，缺失时深色渐变兜底）
 */
interface IProps {
    /** 封面图地址 */
    cover: string;
    /** 首个文件是否视频（显示角标） */
    isVideo?: boolean;
    /** 标题（空时展示「无标题」） */
    title?: string;
}

withDefaults(defineProps<IProps>(), {
    isVideo: false,
    title: '',
});

const emit = defineEmits<{
    (e: 'tap'): void;
    (e: 'delete'): void;
}>();
</script>

<template>
    <view class="share-card" @tap="emit('tap')">
        <hy-image
            :src="cover"
            width="100%"
            height="400rpx"
            mode="aspectFill"
            bg-color="#E2E8F0"
            radius="16"
        ></hy-image>
        <!-- 视频标识：居中播放图标；截图缺失时深色渐变兜底（与用户主页 share-grid 视觉统一） -->
        <view
            v-if="isVideo"
            class="share-card__video-tag"
            :class="{ 'share-card__video-tag--fallback': cover }"
        >
            <hy-icon
                :name="IconConfig.PLAY_CIRCLE_FILL"
                color="#ffffff"
                size="40"
            ></hy-icon>
        </view>
        <!-- 删除按钮 -->
        <view class="share-card__delete" @tap.stop="emit('delete')">
            <hy-icon name="close" color="#fff" size="10"></hy-icon>
        </view>
        <text class="share-card__title">{{ title || '无标题' }}</text>
    </view>
</template>

<style lang="scss" scoped>
.share-card {
    position: relative;
    width: 280rpx;
    flex-shrink: 0;

    &__video-tag {
        /* 有截图时透明覆盖层居中放图标 */
        position: absolute;
        top: 0;
        right: 0;
        bottom: 0;
        left: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        /* 圆角与 hy-image radius=16(px) 对齐 */
        border-radius: 16px;
        overflow: hidden;
        height: 400rpx;

        /* 截图缺失兜底：深色渐变独立占位（同用户主页） */
        &--fallback {
            background: rgb(0 0 0 / 0.3);
        }
    }

    &__delete {
        position: absolute;
        top: 8rpx;
        right: 8rpx;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36rpx;
        height: 36rpx;
        background: rgba(0, 0, 0, 0.55);
        border-radius: 50%;
    }

    &__title {
        display: block;
        margin-top: 10rpx;
        overflow: hidden;
        font-size: 22rpx;
        color: #334155;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}
</style>
