<script setup lang="ts">
import { computed } from 'vue';
import { provinceShortName, type IProvinceStat } from '@/utils/region';

/**
 * 省份排行：条形宽度按占比，前三名橙色序号
 * 点击行通过 item 事件交给页面打开该省旅行者弹层
 */
interface IProps {
    /** 省份统计数据（按人数倒序） */
    provinces: IProvinceStat[];
}

const props = withDefaults(defineProps<IProps>(), {
    provinces: () => [],
});

const emit = defineEmits<{
    (e: 'item', province: IProvinceStat): void;
}>();

/** 榜单条形宽度基准（最大的省） */
const maxCount = computed(() => props.provinces[0]?.count ?? 1);
</script>

<template>
    <hy-card
        :border-radius="14"
        box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
        padding="32rpx 24rpx"
        margin="0"
        :show-foot="false"
    >
        <view class="province-rank__title">
            <text>省份排行</text>
            <text class="province-rank__title-tip"
                >{{ provinces.length }} 个省份有旅行者落脚</text
            >
        </view>
        <view
            v-for="(province, index) in provinces"
            :key="province.name"
            class="province-rank__row"
            @tap="emit('item', province)"
        >
            <text
                class="province-rank__order"
                :class="{ 'province-rank__order--top': index < 3 }"
                >{{ index + 1 }}</text
            >
            <text class="province-rank__name">{{
                provinceShortName(province.name)
            }}</text>
            <view class="province-rank__bar-wrap">
                <view
                    class="province-rank__bar"
                    :style="{
                        width: `${Math.max((province.count / maxCount) * 100, 8)}%`,
                    }"
                ></view>
            </view>
            <text class="province-rank__count">{{ province.count }} 人</text>
            <hy-icon name="right" color="#CBD5E1" size="14"></hy-icon>
        </view>
    </hy-card>
</template>

<style lang="scss" scoped>
.province-rank {
    &__title {
        display: flex;
        align-items: baseline;
        gap: 16rpx;
        margin-bottom: 24rpx;
        font-size: 30rpx;
        font-weight: 700;
        color: #0c4a6e;
    }

    &__title-tip {
        font-size: 22rpx;
        font-weight: 400;
        color: #94a3b8;
    }

    &__row {
        display: flex;
        align-items: center;
        gap: 16rpx;
        padding: 16rpx 0;
    }

    &__order {
        min-width: 40rpx;
        font-size: 26rpx;
        font-weight: 700;
        color: #cbd5e1;
        text-align: center;

        &--top {
            color: #f97316;
        }
    }

    &__name {
        min-width: 110rpx;
        font-size: 26rpx;
        color: #334155;
    }

    &__bar-wrap {
        flex: 1;
        height: 16rpx;
        overflow: hidden;
        background: #f1f5f9;
        border-radius: 12rpx;
    }

    &__bar {
        height: 100%;
        background: linear-gradient(90deg, #7dd3fc, $hy-primary);
        border-radius: 12rpx;
    }

    &__count {
        min-width: 72rpx;
        font-size: 24rpx;
        font-weight: 600;
        color: $hy-primary;
        text-align: right;
    }
}
</style>
