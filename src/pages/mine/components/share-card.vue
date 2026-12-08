<script setup lang="ts">
/**
 * 我的页日常横滑格子项（媒体封面复用公共组件 media-cover + 删除按钮 + 标题）
 * 数据来自轻量封面接口（IShareCover）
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
        <media-cover
            :cover="cover"
            :is-video="isVideo"
            height="400rpx"
        ></media-cover>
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
