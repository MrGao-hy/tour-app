<script setup lang="ts">
import { computed } from 'vue';
import type { IUser } from '@/api/types';
import { useToolsStore } from '@/store';
import {
    groupUsersByField,
    provinceShortName,
    type IProvinceStat,
} from '@/utils/region';

/**
 * 旅行者弹层：省/市维度的用户列表（按市或区县分组，人数倒序）
 * 点击用户通过 user 事件交给页面跳转主页，弹层保持打开
 */
interface IProps {
    /** 弹层主体（省或市统计） */
    group?: IProvinceStat | null;
    /** 分组维度：省级来源按市分组、市级按区县分组 */
    field?: 'city' | 'counties';
}

const props = withDefaults(defineProps<IProps>(), {
    group: null,
    field: 'city',
});

/** 弹层显隐由页面持有（v-model:show） */
const showModel = defineModel<boolean>('show', { default: false });

const emit = defineEmits<{
    (e: 'user', user: IUser): void;
}>();

const toolsStore = useToolsStore();

const avatarOf = (user: IUser) => user.avatar?.url ?? '';
const displayNameOf = (user: IUser) => user.name || user.userName || '旅行者';
const signatureOf = (user: IUser) => {
    const text = user.signature || '这个人很懒，什么都没留下';
    return text.length > 24 ? `${text.slice(0, 24)}…` : text;
};
const shortNameOf = (province: IProvinceStat | null) =>
    province ? provinceShortName(province.name) : '';

/** 弹层内地域分组（按人数倒序，维度随打开来源：市/区县） */
const sheetGroups = computed(() =>
    props.group
        ? groupUsersByField(props.group.users, props.field)
        : []
);
</script>

<template>
    <hy-popup
        :show="showModel"
        mode="bottom"
        :round="32"
        closeable
        :lock-scroll="true"
        @close="showModel = false"
    >
        <view v-if="group" class="region-sheet">
            <view class="region-sheet__head">
                <hy-icon
                    name="location"
                    :color="toolsStore.themeColor"
                    size="18"
                ></hy-icon>
                <text class="region-sheet__title"
                    >{{ shortNameOf(group) }} ·
                    {{ group.count }} 位旅行者</text
                >
            </view>
            <scroll-view scroll-y class="region-sheet__body">
                <view
                    v-for="groupItem in sheetGroups"
                    :key="groupItem.name"
                    class="region-sheet__group"
                >
                    <view class="region-sheet__city">
                        <text class="region-sheet__city-name">{{
                            groupItem.name
                        }}</text>
                        <text class="region-sheet__city-count"
                            >{{ groupItem.count }} 人</text
                        >
                    </view>
                    <view
                        v-for="user in groupItem.users"
                        :key="user.id"
                        class="region-sheet__user"
                        @tap="emit('user', user)"
                    >
                        <hy-avatar
                            :src="avatarOf(user)"
                            :size="40"
                        ></hy-avatar>
                        <view class="region-sheet__user-meta">
                            <text class="region-sheet__user-name">{{
                                displayNameOf(user)
                            }}</text>
                            <text class="region-sheet__user-sign">{{
                                signatureOf(user)
                            }}</text>
                        </view>
                        <hy-icon
                            name="right"
                            color="#CBD5E1"
                            size="14"
                        ></hy-icon>
                    </view>
                </view>
            </scroll-view>
        </view>
    </hy-popup>
</template>

<style lang="scss" scoped>
.region-sheet {
    padding: 48rpx 32rpx 16rpx;

    &__head {
        display: flex;
        align-items: center;
        gap: 12rpx;
        margin-bottom: 24rpx;
    }

    &__title {
        font-size: 32rpx;
        font-weight: 700;
        color: #0c4a6e;
    }

    &__body {
        max-height: 52vh;
    }

    &__group {
        margin-bottom: 24rpx;
    }

    &__city {
        display: flex;
        align-items: center;
        gap: 12rpx;
        padding: 12rpx 0;

        &-name {
            font-size: 26rpx;
            font-weight: 600;
            color: #64748b;
        }

        &-count {
            font-size: 22rpx;
            color: #94a3b8;
        }
    }

    &__user {
        display: flex;
        align-items: center;
        gap: 20rpx;
        padding: 16rpx 8rpx;
        border-radius: 20rpx;

        &:active {
            background: $hy-background;
        }
    }

    &__user-meta {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 4rpx;
        overflow: hidden;
    }

    &__user-name {
        font-size: 28rpx;
        font-weight: 600;
        color: #0c4a6e;
    }

    &__user-sign {
        overflow: hidden;
        font-size: 22rpx;
        color: #94a3b8;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}
</style>
