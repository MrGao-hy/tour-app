<script setup lang="ts">
import { IconConfig } from '@hy-app/ui';

/**
 * 媒体封面块（easycom 自动注册）：图片缩略图 / 视频截图封面 + 居中播放标识
 * 无封面时灰色占位，视频截图缺失再叠深色渐变兜底；高度可配，适配格子/横滑等布局
 */
interface IProps {
    /** 封面地址（图片缩略图或视频截图；空时灰色占位） */
    cover?: string;
    /** 是否视频（显示播放标识） */
    isVideo?: boolean;
    /** 封面高度 */
    height?: string;
}

withDefaults(defineProps<IProps>(), {
    cover: '',
    isVideo: false,
    height: '300rpx',
});
</script>

<template>
    <view class="media-cover">
        <hy-image
            v-if="cover"
            :src="cover"
            width="100%"
            :height="height"
            mode="aspectFill"
            bg-color="#E2E8F0"
            radius="16"
        ></hy-image>
        <!-- 无封面占位：灰底同高，保证无图时布局不塌陷 -->
        <view
            v-else
            class="media-cover__placeholder"
            :style="{ height }"
        ></view>
        <!-- 视频标识：覆盖封面居中；截图缺失（cover 为空）时深色渐变兜底 -->
        <view
            v-if="isVideo"
            class="media-cover__video"
            :class="{ 'media-cover__video--fallback': !cover }"
            :style="{ height }"
        >
            <hy-icon
                :name="IconConfig.PLAY_CIRCLE_FILL"
                color="#ffffff"
                size="40"
            ></hy-icon>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.media-cover {
    position: relative;

    &__placeholder {
        /* 圆角与 hy-image radius=16(px) 对齐 */
        border-radius: 16px;
        background-color: #e2e8f0;
    }

    &__video {
        /* 绝对定位覆盖在封面 / 占位上 */
        position: absolute;
        top: 0;
        right: 0;
        left: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        /* 圆角与 hy-image radius=16(px) 对齐 */
        border-radius: 16px;
        overflow: hidden;
        /* 半透明黑底：提升播放图标对比度 */
        background-color: rgb(0 0 0 / 0.5);
        
        /* 截图缺失兑底：深色渐变覆盖灰占位 */
        &--fallback {
            background: linear-gradient(135deg, #334155, #0f172a);
        }
    }
}
</style>
