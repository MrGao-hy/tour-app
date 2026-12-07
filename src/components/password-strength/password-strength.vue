<script setup lang="ts">
import { computed } from 'vue';

/**
 * 密码强度检测（register / password 页共用，easycom 自动注册）
 * 强度条 + 规则达成清单；密码为空时仅不显示强度条，规则清单常驻引导输入
 */
interface IProps {
    /** 待检测的密码 */
    password?: string;
}

const props = withDefaults(defineProps<IProps>(), {
    password: '',
});

/** 强度检测规则（与后端口径保持一致） */
const RULES = [
    { label: '8位以上', test: (p: string) => p.length >= 8 },
    { label: '小写字母', test: (p: string) => /[a-z]/.test(p) },
    { label: '大写字母', test: (p: string) => /[A-Z]/.test(p) },
    { label: '数字', test: (p: string) => /\d/.test(p) },
    { label: '特殊符号', test: (p: string) => /[^a-zA-Z0-9]/.test(p) },
];

const passedCount = computed(
    () => RULES.filter(r => r.test(props.password)).length
);

/** 强度：-1 未输入 / 0 弱 / 1 中 / 2 强 */
const strength = computed(() => {
    const pwd = props.password;
    if (!pwd) return -1;
    if (pwd.length < 6) return 0;
    if (passedCount.value >= 5) return 2;
    if (passedCount.value >= 3) return 1;
    return 0;
});

const STRENGTH_META = [
    { label: '弱', color: '#EF4444' },
    { label: '中', color: '#F97316' },
    { label: '强', color: '#22C55E' },
] as const;

/** 当前强度元信息（未输入时取弱档占位） */
const strengthMeta = computed(() => STRENGTH_META[Math.max(strength.value, 0)]);
</script>

<template>
    <view class="password-strength">
        <!-- 强度条 -->
        <view v-if="strength >= 0" class="password-strength__meter">
            <view class="password-strength__meter--bars">
                <view
                    v-for="(meta, i) in STRENGTH_META"
                    :key="meta.label"
                    class="password-strength__meter--bar"
                    :style="
                        strength >= i ? { backgroundColor: meta.color } : {}
                    "
                ></view>
            </view>
            <text
                class="password-strength__meter--label"
                :style="{ color: strengthMeta.color }"
            >
                {{ strengthMeta.label }}
            </text>
        </view>

        <!-- 规则达成项 -->
        <view class="password-strength__rules">
            <view
                v-for="rule in RULES"
                :key="rule.label"
                class="password-strength__rules--item"
                :class="{
                    'password-strength__rules--item-on': rule.test(password),
                }"
            >
                <hy-icon
                    :name="rule.test(password) ? 'check-circle' : 'circle'"
                    :color="rule.test(password) ? '#22C55E' : '#CBD5E1'"
                    size="12"
                ></hy-icon>
                <text>{{ rule.label }}</text>
            </view>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.password-strength {
    &__meter {
        display: flex;
        align-items: center;
        gap: 20rpx;
        margin-top: 16rpx;

        &--bars {
            display: flex;
            flex: 1;
            gap: 10rpx;
        }

        &--bar {
            flex: 1;
            height: 10rpx;
            background: #e2e8f0;
            border-radius: 6rpx;
            transition: background-color 0.2s;
        }

        &--label {
            flex-shrink: 0;
            font-size: 22rpx;
            font-weight: 600;
        }
    }

    &__rules {
        display: flex;
        flex-wrap: wrap;
        gap: 12rpx 24rpx;
        margin-top: 14rpx;

        &--item {
            display: flex;
            align-items: center;
            gap: 6rpx;
            font-size: 20rpx;
            color: #94a3b8;
            transition: color 0.2s;

            &-on {
                color: #22c55e;
            }
        }
    }
}
</style>
