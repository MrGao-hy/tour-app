<script setup lang="ts">
import type { IUser } from '@/api/types';

/**
 * 我的页个人信息卡片
 * 整卡点击进个人主页；头像/昵称编辑按钮 stop 阻断冒泡
 */
interface IProps {
    /** 用户信息（登录后拉取完成前可为空，展示兜底文案） */
    user?: IUser | null;
}

defineProps<IProps>();

const emit = defineEmits<{
    (e: 'tap'): void;
    (e: 'avatar'): void;
    (e: 'edit'): void;
}>();
</script>

<template>
    <view class="profile-card" @tap="emit('tap')">
        <view class="profile-card__avatar" @tap.stop="emit('avatar')">
            <hy-avatar :src="user?.avatar?.url ?? ''" size="large"></hy-avatar>
            <view class="profile-card__avatar--edit">
                <hy-icon name="camera" color="#fff" size="12"></hy-icon>
            </view>
        </view>
        <view class="profile-card__info">
            <view class="profile-card__name-row" @tap.stop="emit('edit')">
                <text class="profile-card__name">{{
                    user?.name || user?.userName || '旅行者'
                }}</text>
                <hy-icon name="write" size="18" bold></hy-icon>
            </view>
            <role-tag :roles="user?.roles"></role-tag>
            <text class="profile-card__signature">{{
                user?.signature || '这个人很懒，什么都没留下'
            }}</text>
            <text class="profile-card__meta">账号：{{ user?.userName }}</text>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.profile-card {
    display: flex;
    align-items: center;
    gap: 28rpx;
    padding: 40rpx 24rpx;
    background: #fff;
    border-radius: 28rpx;
    box-shadow: 0 8rpx 40rpx rgba($hy-primary, 0.08);

    &__info {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 10rpx;
    }

    &__name-row {
        display: flex;
        align-items: center;
        gap: 16rpx;
    }

    &__name {
        font-size: 34rpx;
        font-weight: 700;
        color: #0c4a6e;
    }

    &__signature {
        font-size: 24rpx;
        color: #64748b;
    }

    &__meta {
        font-size: 22rpx;
        color: #94a3b8;
    }

    &__avatar {
        position: relative;

        &--edit {
            position: absolute;
            right: 0;
            bottom: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 40rpx;
            height: 40rpx;
            background: $hy-primary;
            border: 4rpx solid #fff;
            border-radius: 50%;
            box-sizing: content-box;
        }
    }
}
</style>
