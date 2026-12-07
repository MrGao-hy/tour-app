<script setup lang="ts">
import { computed } from 'vue';
import type { IUser } from '@/api/types';

/**
 * 用户主页详细资料卡：手机/QQ/身份证/邮箱等资料行（容器由 hy-card 管理）
 * copyable 行用 hy-tooltip 长按弹出气泡一键复制
 */
interface IProps {
    /** 用户资料 */
    user?: IUser | null;
}

const props = withDefaults(defineProps<IProps>(), {
    user: null,
});

/** 详细资料行（无值的字段不展示；copyable 项支持长按复制原文） */
const detailRows = computed(() => {
    const info = props.user;
    if (!info) return [];
    const rows: { label: string; value: string; copyable?: boolean }[] = [];
    const push = (label: string, value?: string, copyable = false) => {
        if (value) rows.push({ label, value, copyable });
    };
    push('手机号', info.phone, true);
    push('QQ号', info.qq, true);
    push('身份证', info.idCard, true);
    push('邮箱', info.email, true);
    push('抖音号', info.douyinId);
    push('生日', info.birthDate?.slice(0, 10));
    const region = [info.province, info.city, info.counties]
        .filter(Boolean)
        .join(' ');
    push('所在地', region);
    push('详细地址', info.address);
    push('学校', info.school);
    push('学历', info.education);
    push('专业', info.major);
    return rows;
});
</script>

<template>
    <hy-card
        v-if="detailRows.length"
        :border-radius="14"
        box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
        margin="24rpx 32rpx 0"
        padding="28rpx 24rpx"
        :show-foot="false"
    >
        <view class="detail-info-card__title">详细资料</view>
        <view
            v-for="row in detailRows"
            :key="row.label"
            class="detail-info-card__row"
        >
            <text class="detail-info-card__label">{{ row.label }}</text>
            <!-- 手机号/QQ/身份证/邮箱：hy-tooltip 长按弹出气泡一键复制，自带复制成功提示 -->
            <hy-tooltip
                v-if="row.copyable"
                :text="row.value"
                :copy-text="row.value"
                size="12"
                color="#334155"
                placement="top"
                :custom-style="{
                    flex: 1,
                    /* 组件默认 white-space: nowrap，长号必须显式开换行 */
                    whiteSpace: 'normal',
                    wordBreak: 'break-all',
                }"
            ></hy-tooltip>
            <text v-else class="detail-info-card__value">{{
                row.value
            }}</text>
        </view>
    </hy-card>
</template>

<style lang="scss" scoped>
.detail-info-card {
    /* 元素样式（容器由 hy-card 管理） */
    &__title {
        margin-bottom: 8rpx;
        font-size: 28rpx;
        font-weight: 700;
        color: #0c4a6e;
    }

    &__row {
        display: flex;
        align-items: flex-start;
        gap: 24rpx;
        padding: 16rpx 0;
    }

    &__label {
        flex-shrink: 0;
        width: 140rpx;
        font-size: 24rpx;
        color: #94a3b8;
    }

    &__value {
        flex: 1;
        font-size: 24rpx;
        color: #334155;
        word-break: break-all;
    }
}
</style>
