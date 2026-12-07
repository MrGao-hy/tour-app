<script setup lang="ts">
import { IconConfig } from '@hy-app/ui';
import { reactive } from 'vue';
import type { IShareCover } from '@/api/types';

/**
 * 用户主页日常三列格子：图片缩略图 / 视频截图封面 + 播放图标 + 标题
 * 数据来自轻量封面接口（5.4），点击格子由页面跳转详情拉全量
 */
interface IProps {
    /** 分享封面列表 */
    shares: IShareCover[];
}

withDefaults(defineProps<IProps>(), {
    shares: () => [],
});

const emit = defineEmits<{
    (e: 'item', share: IShareCover): void;
}>();

/** 有可显示封面的格子：图片缩略图 / 已生成截图的视频（截图缺失时走渐变兜底） */
const hasCover = (share: IShareCover) => !!share.coverUrl;

/** H5 端启用可见区懒加载（原生 lazy-load 在 H5 无效）；小程序/App 端直接渲染 */
let lazyEnabled = false;
// #ifdef H5
lazyEnabled = true;
// #endif

/** 已进入视口（含提前量）的动态 id，进视口后才把真图交给 hy-image */
const visibleIds = reactive(new Set<string>());

const isVisible = (share: IShareCover) =>
    !lazyEnabled || visibleIds.has(share.shareId);

/** v-lazy 指令回调：首次进入视口即标记可见 */
const markVisible = (id: string) => () => {
    visibleIds.add(id);
};
</script>

<template>
    <view class="share-grid">
        <view
            v-for="share in shares"
            :key="share.shareId"
            class="share-grid__item"
            @tap="emit('item', share)"
        >
            <!-- #ifdef H5 -->
            <!-- H5 懒加载：同尺寸占位进入视口（提前 200px）后才换真图，避免一次性请求全部封面；
                 v-lazy 是自定义指令，小程序端模板编译器不支持，必须用条件编译隔离 -->
            <view
                v-if="hasCover(share) && !isVisible(share)"
                v-lazy="markVisible(share.shareId)"
                class="share-grid__placeholder"
            ></view>
            <!-- #endif -->
            <hy-image
                v-if="hasCover(share) && isVisible(share)"
                :src="share.coverUrl ?? ''"
                width="100%"
                height="300rpx"
                mode="aspectFill"
                bg-color="#E2E8F0"
                radius="16"
            ></hy-image>
            <!-- 视频标识：覆盖截图居中；截图缺失（coverUrl 为 null）时深色渐变兜底 -->
            <view
                v-if="share.coverType === 'video'"
                class="share-grid__video"
                :class="{ 'share-grid__video--fallback': !share.coverUrl }"
            >
                <hy-icon
                    :name="IconConfig.PLAY_CIRCLE_FILL"
                    color="#ffffff"
                    size="40"
                ></hy-icon>
            </view>

            <text class="share-grid__title">{{
                share.title || '无标题'
            }}</text>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.share-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 20rpx;
    padding: 0 32rpx;

    &__item {
        position: relative;
        width: calc((100% - 40rpx) / 3);
    }

    &__placeholder {
        height: 300rpx;
        /* 圆角与 hy-image radius=16(px) 对齐 */
        border-radius: 16px;
        background-color: #e2e8f0;
    }

    &__video {
        /* 有截图时绝对定位覆盖在 hy-image 上 */
        position: absolute;
        top: 0;
        right: 0;
        bottom: 0;
        left: 0;
        /* 圆角与 hy-image radius=16(px) 对齐 */
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 32rpx;
        overflow: hidden;

        /* 截图缺失兜底：深色渐变独立占位（300rpx 高） */
        &--fallback {
            position: relative;
            height: 300rpx;
            background: linear-gradient(135deg, #334155, #0f172a);
        }
    }

    &__title {
        display: block;
        margin-top: 10rpx;
        overflow: hidden;
        font-size: 22rpx;
        color: #334155;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}
</style>
