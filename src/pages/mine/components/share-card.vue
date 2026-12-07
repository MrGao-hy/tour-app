<script setup lang="ts">
/**
 * 我的页日常横滑格子项（封面 + 视频标识 + 删除按钮 + 标题）
 * 封面地址由页面层 coverOf 计算后传入（视频回退 shareUrl 封面字段）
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
        <!-- 视频标识 -->
        <view v-if="isVideo" class="share-card__video-tag">
            <hy-icon name="right" color="#fff" size="10"></hy-icon>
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
