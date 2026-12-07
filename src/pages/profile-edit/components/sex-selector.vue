<script setup lang="ts">
import { IconConfig } from '@hy-app/ui';
import { useToolsStore } from '@/store';

/**
 * 性别选择器：大触摸块（≥44px 目标），选中态主色填充
 * 点击已选项可取消选择，v-model 值为 '1' 男 / '0' 女 / '' 未选
 */
const model = defineModel<string>({ default: '' });

const toolsStore = useToolsStore();

/** 性别选项：1 男 / 0 女 */
const SEX_OPTIONS = [
    {
        value: '1',
        label: '男',
        icon: IconConfig.MALE,
        color: toolsStore.themeColor,
    },
    { value: '0', label: '女', icon: IconConfig.FEMALE, color: '#EC4899' },
];

/** 点击已选中的性别可取消选择 */
const onSelectSex = (value: string) => {
    model.value = model.value === value ? '' : value;
};
</script>

<template>
    <hy-flex
        wrap="wrap"
        align="center"
        :gap="10"
        :custom-style="{ padding: '8rpx 0' }"
    >
        <!-- 大触摸块（≥44px 目标），选中态主色填充 -->
        <view
            v-for="opt in SEX_OPTIONS"
            :key="opt.value"
            class="sex-selector__block"
            :class="{ 'sex-selector__block--on': model === opt.value }"
            :style="
                model === opt.value
                    ? {
                          backgroundColor: opt.color,
                          borderColor: opt.color,
                      }
                    : {}
            "
            @tap="onSelectSex(opt.value)"
        >
            <hy-icon
                :name="opt.icon"
                :color="model === opt.value ? '#ffffff' : opt.color"
                size="16"
            ></hy-icon>
            <text>{{ opt.label }}</text>
        </view>
        <text v-if="!model" class="sex-selector__tip"
            >点击选择，再次点击可取消</text
        >
    </hy-flex>
</template>

<style lang="scss" scoped>
.sex-selector {
    /* 大触摸块（flex 布局由 hy-flex 承担） */
    &__block {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10rpx;
        min-width: 160rpx;
        height: 80rpx;
        padding: 0 32rpx;
        font-size: 26rpx;
        color: #475569;
        background: $hy-background;
        border: 2rpx solid #bae6fd;
        border-radius: 40rpx;
        transition: all 0.2s ease;

        &--on {
            color: #ffffff;
            font-weight: 600;
            box-shadow: 0 8rpx 20rpx rgba($hy-primary, 0.3);
        }
    }

    &__tip {
        font-size: 22rpx;
        color: #64748b;
    }
}
</style>
