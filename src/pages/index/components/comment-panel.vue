<script setup lang="ts">
import { IconConfig, useToast } from '@hy-app/ui';
import type { IDailyShare } from '@/api/types';

/**
 * 评论面板：底部弹层（评论接口就绪前为空态占位）
 */
interface IProps {
    /** 是否展示 */
    show: boolean;
    /** 当前分享 */
    share: IDailyShare | null;
}

withDefaults(defineProps<IProps>(), {
    share: null,
});

const emit = defineEmits<{
    (e: 'update:show', value: boolean): void;
}>();

const toast = useToast();

const close = () => emit('update:show', false);

/** 输入栏为占位能力，点击给出提示 */
const onInputTap = () => toast.show('评论功能即将开放，敬请期待');
</script>

<template>
    <hy-popup
        :show="show"
        mode="bottom"
        round="24rpx"
        @close="close"
        @update:show="v => emit('update:show', v)"
    >
        <view class="comment-panel">
            <view class="comment-panel__header">
                <text class="comment-panel__title">全部评论</text>
                <view class="comment-panel__close" @tap="close">
                    <hy-icon
                        :name="IconConfig.CLOSE"
                        color="#94A3B8"
                        size="20"
                    ></hy-icon>
                </view>
            </view>


            <hy-empty mode="comment" description="还没有评论，快来抢第一个沙发吧"></hy-empty>

            <view class="comment-panel__footer">
                <view class="comment-panel__input" @tap="onInputTap">
                    <text class="comment-panel__placeholder">说点什么…</text>
                </view>
                <view class="comment-panel__send" @tap="onInputTap">
                    <hy-icon
                        :name="IconConfig.SEND"
                        color="#94A3B8"
                        size="22"
                    ></hy-icon>
                </view>
            </view>
        </view>
    </hy-popup>
</template>

<style lang="scss" scoped>
.comment-panel {
    display: flex;
    flex-direction: column;
    height: 840rpx;
    background-color: #fff;

    &__header {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        height: 96rpx;
    }

    &__title {
        font-size: 30rpx;
        font-weight: 600;
        color: #0f172a;
    }

    &__close {
        position: absolute;
        right: 32rpx;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8rpx;
    }

    &__body {
        display: flex;
        flex: 1;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 24rpx;
    }

    &__empty {
        font-size: 26rpx;
        color: #94a3b8;
    }

    &__footer {
        display: flex;
        align-items: center;
        gap: 20rpx;
        padding: 20rpx 32rpx;
    }

    &__input {
        flex: 1;
        padding: 18rpx 28rpx;
        background: #f1f5f9;
        border-radius: 999rpx;
    }

    &__placeholder {
        font-size: 26rpx;
        color: #94a3b8;
    }

    &__send {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 76rpx;
        height: 76rpx;
        background: #f1f5f9;
        border-radius: 50%;
        transition: opacity 0.2s;

        &:active {
            opacity: 0.7;
        }
    }
}
</style>
