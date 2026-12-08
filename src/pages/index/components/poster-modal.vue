<script setup lang="ts">
import { ref, watch } from 'vue';
import { IconConfig, useToast } from '@hy-app/ui';
import type { IDailyShare } from '@/api/types';
import { useToolsStore } from '@/store';
import { generateSharePoster } from '@/utils/share-poster';

/**
 * 分享海报弹层：离屏 canvas 生成「封面 + 文案 + 二维码」海报，
 * 支持保存图片（H5 下 dataURL 经 a[download] 落盘）
 */
interface IProps {
    /** 是否展示 */
    show: boolean;
    /** 当前分享 */
    share: IDailyShare | null;
}

const props = withDefaults(defineProps<IProps>(), {
    share: null,
});

const emit = defineEmits<{
    (e: 'update:show', value: boolean): void;
}>();

const toast = useToast();
const toolsStore = useToolsStore();

const posterUrl = ref('');
const generating = ref(false);
/** 已生成海报对应的分享 ID（换分享后重新生成） */
const generatedId = ref('');

const close = () => emit('update:show', false);

const onOpen = async (show: boolean) => {
    if (!show || !props.share) return;
    if (generatedId.value === props.share.id && posterUrl.value) return;
    generating.value = true;
    try {
        posterUrl.value = await generateSharePoster(props.share);
        generatedId.value = props.share.id;
    } catch {
        toast.error('海报生成失败，请稍后重试');
        close();
    } finally {
        generating.value = false;
    }
};

watch(() => props.show, onOpen, { immediate: true });

/** 保存海报（dataURL 同源，a[download] 直接下载） */
const onSave = () => {
    if (!posterUrl.value) return;
    const a = document.createElement('a');
    a.href = posterUrl.value;
    a.download = `travel-share-${props.share?.id ?? 'poster'}.png`;
    a.click();
    toast.success('海报已保存');
};
</script>

<template>
    <hy-popup
        :show="show"
        mode="center"
        @close="close"
        @update:show="v => emit('update:show', v)"
    >
        <view class="poster-modal">
            <view class="poster-modal__header">
                <text class="poster-modal__title">分享海报</text>
                <view class="poster-modal__close" @tap="close">
                    <hy-icon
                        :name="IconConfig.CLOSE"
                        color="#94A3B8"
                        size="20"
                    ></hy-icon>
                </view>
            </view>

            <view class="poster-modal__body">
                <hy-loading
                    v-if="generating"
                    text="海报生成中..."
                    mode="spinner"
                    :color="toolsStore.themeColor"
                    text-color="#94A3B8"
                    :text-size="11"
                    direction="column"
                ></hy-loading>
                <image
                    v-else-if="posterUrl"
                    class="poster-modal__img"
                    :src="posterUrl"
                    mode="widthFix"
                ></image>
            </view>

            <view
                class="poster-modal__save"
                :style="{ backgroundColor: toolsStore.themeColor }"
                @tap="onSave"
            >
                保存图片
            </view>
        </view>
    </hy-popup>
</template>

<style lang="scss" scoped>
.poster-modal {
    display: flex;
    flex-direction: column;
    width: 640rpx;
    overflow: hidden;
    background-color: #fff;
    border-radius: 24rpx;

    &__header {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        height: 92rpx;
    }

    &__title {
        font-size: 30rpx;
        font-weight: 600;
        color: #0f172a;
    }

    &__close {
        position: absolute;
        right: 32rpx;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8rpx;
    }

    &__body {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 780rpx;
        background: #f1f5f9;
    }

    &__img {
        width: 500rpx;
    }

    &__save {
        margin: 24rpx 40rpx 40rpx;
        padding: 24rpx;
        font-size: 30rpx;
        font-weight: 600;
        color: #fff;
        text-align: center;
        border-radius: 999rpx;
        transition: opacity 0.2s;

        &:active {
            opacity: 0.8;
        }
    }
}
</style>
