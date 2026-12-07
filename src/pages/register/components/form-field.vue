<script setup lang="ts">
/**
 * 注册页表单字段容器（标签 + 必填/选填标识 + 错误就近提示）
 * 输入控件由默认插槽提供，blur 校验等逻辑仍由页面持有
 */
interface IProps {
    /** 字段标签 */
    label: string;
    /** 必填标识（红星） */
    required?: boolean;
    /** 选填标识（灰底徽标） */
    optional?: boolean;
    /** 错误文案（非空时展示在输入框下方） */
    error?: string;
}

withDefaults(defineProps<IProps>(), {
    required: false,
    optional: false,
    error: '',
});
</script>

<template>
    <view class="form-field">
        <view class="form-field__label">
            <text>{{ label }}</text>
            <text v-if="required" class="form-field__label--required">*</text>
            <text v-else-if="optional" class="form-field__label--optional"
                >选填</text
            >
        </view>
        <slot></slot>
        <view v-if="error" class="form-field__error">
            <hy-icon name="info" color="#EF4444" size="12"></hy-icon>
            <text>{{ error }}</text>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.form-field {
    padding: 16rpx 0;

    &__label {
        display: flex;
        align-items: center;
        gap: 8rpx;
        margin-bottom: 10rpx;
        font-size: 24rpx;
        color: #475569;

        &--required {
            color: #ef4444;
        }

        &--optional {
            padding: 2rpx 12rpx;
            font-size: 20rpx;
            color: #94a3b8;
            background: #f1f5f9;
            border-radius: 8rpx;
        }
    }

    /* 图标 + 文字组合反馈（不只靠颜色传达） */
    &__error {
        display: flex;
        align-items: center;
        gap: 8rpx;
        margin-top: 8rpx;
        font-size: 22rpx;
        color: #ef4444;
    }
}
</style>
