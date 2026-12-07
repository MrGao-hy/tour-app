<script setup lang="ts">
import type { IDailyShare, IUploadFileRecord } from '@/api/types';
import { useToolsStore } from '@/store';

/**
 * 详情页亮色信息卡片：作者行（头像/昵称/时间）+ 保存/删除操作 + 标题正文 + 统计
 * 保存/删除等业务动作由页面处理，组件只负责展示与事件上报
 */
interface IProps {
    /** 分享详情 */
    share: IDailyShare;
    /** 文件列表（驱动「N 个文件」统计） */
    files: IUploadFileRecord[];
    /** 图片数量（多图时展示「左右滑动查看」提示） */
    imageCount?: number;
    /** 是否展示删除入口（本人或管理员） */
    canDelete?: boolean;
    /** 保存中状态（保存按钮文案切换） */
    saving?: boolean;
    /** 是否展示保存入口（视频 H5 不支持保存 / 无图不展示） */
    showSave?: boolean;
}

withDefaults(defineProps<IProps>(), {
    imageCount: 0,
    canDelete: false,
    saving: false,
    showSave: false,
});

const toolsStore = useToolsStore();

const emit = defineEmits<{
    (e: 'user'): void;
    (e: 'save'): void;
    (e: 'delete'): void;
}>();
</script>

<template>
    <view class="info-card">
        <view class="info-card__head">
            <view class="info-card__user" @tap="emit('user')">
                <hy-avatar :src="share.avatar?.url ?? ''" size="small"></hy-avatar>
                <view class="info-card__user-meta">
                    <text class="info-card__name"
                        >@{{ share.userName || '旅行者' }}</text
                    >
                    <text class="info-card__time"
                        >发布于 {{ share.createTime }}</text
                    >
                </view>
            </view>
            <view class="info-card__ops">
                <view v-if="showSave" class="info-card__save" @tap="emit('save')">
                    <hy-icon
                        name="download"
                        :color="toolsStore.themeColor"
                        size="20"
                    ></hy-icon>
                    <text class="info-card__save-text">{{
                        saving ? '保存中' : '保存'
                    }}</text>
                </view>
                <view
                    v-if="canDelete"
                    class="info-card__delete"
                    @tap="emit('delete')"
                >
                    <hy-icon
                        name="delete"
                        color="#EF4444"
                        size="20"
                    ></hy-icon>
                    <text class="info-card__delete-text">删除</text>
                </view>
            </view>
        </view>

        <text v-if="share.title" class="info-card__title"
            ># {{ share.title }}</text
        >
        <text v-if="share.content" class="info-card__content">{{
            share.content
        }}</text>

        <view class="info-card__stats">
            <text class="info-card__stat">{{ files.length }} 个文件</text>
            <text v-if="imageCount > 1" class="info-card__stat"
                >左右滑动查看</text
            >
        </view>
    </view>
</template>

<style lang="scss" scoped>
.info-card {
    display: flex;
    flex-direction: column;
    flex: 1;
    gap: 20rpx;
    padding: 40rpx 32rpx calc(env(safe-area-inset-bottom) + 48rpx);
    margin-top: -32rpx;
    background: #fff;
    border-radius: 32rpx 32rpx 0 0;

    &__head {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    &__user {
        display: flex;
        align-items: center;
        gap: 20rpx;
    }

    &__user-meta {
        display: flex;
        flex-direction: column;
        gap: 6rpx;
    }

    &__name {
        font-size: 30rpx;
        font-weight: 600;
        color: #0c4a6e;
    }

    &__time {
        font-size: 22rpx;
        color: #94a3b8;
    }

    &__ops {
        display: flex;
        align-items: center;
        gap: 16rpx;
    }

    &__save {
        display: flex;
        align-items: center;
        gap: 8rpx;
        padding: 12rpx 24rpx;
        background: rgba($hy-primary, 0.08);
        border-radius: 24rpx;
    }

    &__save-text {
        font-size: 24rpx;
        color: $hy-primary;
    }

    &__delete {
        display: flex;
        align-items: center;
        gap: 8rpx;
        padding: 12rpx 24rpx;
        background: rgba(239, 68, 68, 0.08);
        border-radius: 24rpx;
    }

    &__delete-text {
        font-size: 24rpx;
        color: #ef4444;
    }

    &__title {
        font-size: 34rpx;
        font-weight: 700;
        color: #0c4a6e;
    }

    &__content {
        font-size: 28rpx;
        line-height: 1.7;
        color: #334155;
        word-break: break-all;
    }

    &__stats {
        display: flex;
        gap: 24rpx;
        padding-top: 16rpx;
        margin-top: 8rpx;
        border-top: 1rpx solid #f1f5f9;
    }

    &__stat {
        font-size: 22rpx;
        color: #94a3b8;
    }
}
</style>
