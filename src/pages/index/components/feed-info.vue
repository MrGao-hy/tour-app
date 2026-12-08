<script setup lang="ts">
import type { IDailyShare } from '@/api/types';

/**
 * 首页 feed 左下文案区（用户名 / 标题 / 正文 / 时间与文件数）
 * 白字 + 渐变遮罩，媒体内容不可控故保持白字
 */
interface IProps {
    /** 分享数据 */
    share: IDailyShare;
}

defineProps<IProps>();
</script>

<template>
    <view class="feed-info">
        <text class="feed-info__user"
            >@{{ share.userName || '旅行者' }}</text
        >
        <text v-if="share.title" class="feed-info__title"
            ># {{ share.title }}</text
        >
        <text v-if="share.content" class="feed-info__content">{{
            share.content
        }}</text>
        <view class="feed-info__meta">
            <text>{{ share.createTime }}</text>
            <text v-if="share.fileCount"
                >{{ share.fileCount }} 个文件</text
            >
        </view>
    </view>
</template>

<style lang="scss" scoped>
.feed-info {
    position: absolute;
    bottom: 18rpx;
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

    &__user {
        font-size: 30rpx;
        font-weight: 600;
        color: #fff;
    }

    &__title {
        font-size: 28rpx;
        font-weight: 600;
        color: #fff;
    }

    &__content {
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

    &__meta {
        display: flex;
        gap: 24rpx;
        font-size: 22rpx;
        color: rgba(255, 255, 255, 0.6);
    }
}
</style>
