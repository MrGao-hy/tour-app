<script setup lang="ts">
import { computed } from 'vue';
import { IconConfig } from '@hy-app/ui';
import type { IUser } from '@/api/types';
import { useToolsStore } from '@/store';

/**
 * 用户主页信息卡：头像（点击预览）+ 昵称 + 角色标签 + 签名 + 资料标签
 * 容器样式由 hy-card 管理，组件只负责卡片内部内容
 */
interface IProps {
    /** 用户资料 */
    user?: IUser | null;
}

const props = withDefaults(defineProps<IProps>(), {
    user: null,
});

const toolsStore = useToolsStore();

const displayName = computed(
    () => props.user?.name || props.user?.userName || '旅行者'
);

const avatarUrl = computed(() => props.user?.avatar?.url ?? '');

/** 性别：0 女 / 1 男 / 其他未知不展示 */
const sexLabel = computed(() => {
    const raw = props.user?.sex;
    if (raw === undefined || raw === null || raw === '') return '';
    const num = Number(raw);
    if (num === 0) return '女';
    if (num === 1) return '男';
    return '';
});

/** 资料标签默认配色（天空蓝） */
const TAG_BLUE = toolsStore.themeColor;
/** 女生标签配色（粉色） */
const TAG_PINK = '#EC4899';

/** 资料标签：性别（女粉/男蓝）/ 星座 / 加入时间（其余进详细资料） */
const profileTags = computed(() => {
    const info = props.user;
    if (!info) return [];
    const tags: { icon: string; text: string; color: string }[] = [];
    if (sexLabel.value) {
        tags.push({
            icon: sexLabel.value === '女' ? IconConfig.FEMALE : IconConfig.MALE,
            text: sexLabel.value,
            color: sexLabel.value === '女' ? TAG_PINK : TAG_BLUE,
        });
    }
    if (info.constellation) {
        tags.push({ icon: 'star', text: info.constellation, color: TAG_BLUE });
    }
    if (info.createTime) {
        tags.push({
            icon: 'calendar',
            text: `加入于 ${info.createTime.slice(0, 10)}`,
            color: TAG_BLUE,
        });
    }
    return tags;
});

/** 点击头像预览大图 */
const previewAvatar = () => {
    if (!avatarUrl.value) return;
    uni.previewImage({ urls: [avatarUrl.value] });
};
</script>

<template>
    <hy-card
        :border-radius="14"
        box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
        margin="-80rpx 32rpx 0"
        padding="36rpx 24rpx"
        :show-foot="false"
        :custom-style="{ zIndex: 1 }"
    >
        <view class="profile-card__head">
            <view class="profile-card__avatar" @tap="previewAvatar">
                <hy-avatar :src="avatarUrl" size="large"></hy-avatar>
            </view>
            <view class="profile-card__info">
                <view class="profile-card__name-row">
                    <text class="profile-card__name">{{ displayName }}</text>
                    <role-tag :roles="user?.roles"></role-tag>
                </view>
                <text class="profile-card__signature">
                    {{ user?.signature || '这个人很懒，什么都没留下' }}
                </text>
            </view>
        </view>
        <!-- 资料标签 -->
        <view v-if="profileTags.length" class="profile-card__tags">
            <hy-tag
                v-for="tag in profileTags"
                :key="tag.icon + tag.text"
                :label="tag.text"
                shape="circle"
                size="small"
                plain
                plain-fill
                :border="false"
                :color="tag.color"
                :icon="{ name: tag.icon, color: tag.color }"
            ></hy-tag>
        </view>
    </hy-card>
</template>

<style lang="scss" scoped>
.profile-card {
    /* 元素样式（容器由 hy-card 管理） */
    &__head {
        display: flex;
        align-items: center;
        gap: 28rpx;
    }

    &__avatar {
        flex-shrink: 0;
    }

    &__info {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 10rpx;
        min-width: 0;
    }

    &__name-row {
        display: flex;
        align-items: center;
        gap: 16rpx;
    }

    &__name {
        overflow: hidden;
        font-size: 34rpx;
        font-weight: 700;
        color: #0c4a6e;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    &__signature {
        font-size: 24rpx;
        color: #64748b;
    }

    &__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 16rpx;
        margin-top: 28rpx;
    }
}
</style>
