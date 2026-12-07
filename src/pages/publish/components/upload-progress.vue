<script setup lang="ts">
import { useToolsStore } from '@/store';

/**
 * 上传进度条：百分比 + 状态文案（上传中/已暂停/正在发布）+ 暂停操作
 * 显隐由页面控制（上传中且有进度或暂停态时展示）
 */
interface IProps {
    /** 上传进度 0-100 */
    progress?: number;
    /** 是否暂停（断点续传等待继续） */
    paused?: boolean;
    /** 分片全部传完，正在调用分享创建接口 */
    submitting?: boolean;
}

withDefaults(defineProps<IProps>(), {
    progress: 0,
    paused: false,
    submitting: false,
});

const emit = defineEmits<{
    (e: 'pause'): void;
}>();

const toolsStore = useToolsStore();
</script>

<template>
    <view class="upload-progress">
        <hy-line-progress
            :percentage="progress"
            height="8"
            :active-color="toolsStore.themeColor"
        ></hy-line-progress>
        <text class="upload-progress__text">
            {{
                submitting
                    ? '正在发布...'
                    : paused
                      ? `已暂停 ${progress}%，继续发布将从断点续传`
                      : `上传中 ${progress}%`
            }}
        </text>
        <text
            v-if="!paused && !submitting"
            class="upload-progress__action"
            @click="emit('pause')"
            >暂停</text
        >
    </view>
</template>

<style lang="scss" scoped>
.upload-progress {
    margin-bottom: 32rpx;

    &__text {
        display: block;
        margin-top: 12rpx;
        font-size: 22rpx;
        color: #64748b;
    }

    &__action {
        display: inline-block;
        margin-top: 12rpx;
        font-size: 24rpx;
        color: #0ea5e9;
    }
}
</style>
