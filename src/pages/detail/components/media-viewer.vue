<script setup lang="ts">
import { computed } from 'vue';
import type { IUploadFileRecord } from '@/api/types';

/**
 * 详情页媒体画布：视频直接播放，多图横滑 + 自定义胶囊指示器 + 点击预览
 * current 由页面持有（保存到相册需定位当前图片），通过 v-model:current 双向同步
 */
interface IProps {
    /** 文件列表 */
    files: IUploadFileRecord[];
}

const props = defineProps<IProps>();

const currentModel = defineModel<number>('current', { default: 0 });

const emit = defineEmits<{ 
    (e: 'preview', index: number): void;
}>();

const isVideo = computed(() => props.files[0]?.fileType === 'video');
const imageUrls = computed<string[]>(() =>
    props.files
        .filter(f => f.fileType === 'image')
        .map(f => f.url ?? '')
);

/** 点击轮播图预览大图（hy-swiper click 自带索引） */
const onSwiperClick = (index?: number) => {
    emit('preview', index ?? currentModel.value);
};
</script>

<template>
    <view class="media-viewer">
        <video
            v-if="isVideo"
            class="media-viewer__video"
            :src="files[0]?.url"
            :controls="true"
            :show-center-play-btn="true"
            object-fit="contain"
            :autoplay="false"
            play-strategy="1"
        ></video>

        <hy-swiper
            v-else-if="imageUrls.length"
            class="media-viewer__swiper"
            :list="imageUrls"
            v-model:current="currentModel"
            :duration="250"
            :autoplay="false"
            img-mode="aspectFill"
            height="62vh"
            :radius="0"
            bg-color="#0F172A"
            @click="onSwiperClick"
        >
            <!-- 自定义指示器：激活点拉长为白色胶囊 -->
            <template #indicator>
                <view
                    v-if="imageUrls.length > 1"
                    class="media-viewer__indicator"
                >
                    <view
                        v-for="(url, index) in imageUrls"
                        :key="index"
                        class="media-viewer__dot"
                        :class="{
                            'media-viewer__dot--active': index === currentModel,
                        }"
                    ></view>
                </view>
            </template>
        </hy-swiper>
    </view>
</template>

<style lang="scss" scoped>
.media-viewer {
    width: 100%;
    height: 100%;

    &__video,
    &__swiper {
        width: 100%;
        height: 100%;
    }

    &__indicator {
        position: absolute;
        bottom: 24rpx;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        gap: 12rpx;
        z-index: 20;
    }

    &__dot {
        width: 12rpx;
        height: 12rpx;
        background: rgba(255, 255, 255, 0.4);
        border-radius: 50%;
        transition: all 0.2s;

        &--active {
            width: 32rpx;
            background: #fff;
            border-radius: 12rpx;
        }
    }
}
</style>
