<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { useMessage, useToast } from '@hy-app/ui';
import { deleteShareApi, getDailyDetailApi } from '@/api/module/daily';
import type { IDailyShare } from '@/api/types';
import { useToolsStore, useUserStore } from '@/store';
import {
    hasVideoSaveAbility,
    saveImageToAlbum,
    saveVideoToAlbum,
} from '@/utils/media-save';
import InfoCard from './components/info-card.vue';
import MediaViewer from './components/media-viewer.vue';

definePage({
    style: {
        navigationBarTitleText: '日常详情',
        navigationBarBackgroundColor: '#F0F9FF',
        navigationBarTextStyle: 'black',
        backgroundColor: '#F0F9FF',
    },
});

const toast = useToast();
const message = useMessage();
const toolsStore = useToolsStore();
const userStore = useUserStore();

const share = ref<IDailyShare | null>(null);
const loading = ref(true);
const currentFile = ref(0);
const savingMedia = ref(false);

/** 视频保存入口显隐（saveVideoToPhotosAlbum 不支持 H5） */
const showVideoSave = hasVideoSaveAbility();

const files = computed(() => share.value?.files ?? []);
const isVideo = computed(() => files.value[0]?.fileType === 'video');
const imageUrls = computed(() =>
    files.value.filter(f => f.fileType === 'image')
);

/** 保存入口显隐：视频看平台能力，图片有图即可保存 */
const showSave = computed(() =>
    isVideo.value ? showVideoSave : imageUrls.value.length > 0
);

const canDelete = computed(() => {
    if (!share.value || !userStore.isLogin) return false;
    return share.value.userId === userStore.userInfo?.id || userStore.isAdmin;
});

onLoad(options => {
    const id = options?.id as string | undefined;
    if (!id) {
        toast.error('参数错误');
        loading.value = false;
        return;
    }
    loadDetail(id);
});

const loadDetail = async (id: string) => {
    try {
        share.value = await getDailyDetailApi(id);
    } catch {
        /* 拦截器已提示 */
    } finally {
        loading.value = false;
    }
};

/** 点击轮播图预览大图（hy-swiper click 自带索引） */
const previewImage = (index?: number) => {
    if (!imageUrls.value.length) return;
    uni.previewImage({
        urls: imageUrls.value.map(i => i.url),
        current: index ?? currentFile.value,
    });
};

const handleDelete = () => {
    if (!share.value) return;
    // useMessage 驱动全局确认弹窗（confirm 回调返回 Promise 时按钮自动 loading）
    message.confirm({
        title: '删除日常',
        content: '删除后不可恢复，确定删除吗？',
        confirmText: '删除',
        confirm: async () => {
            try {
                await deleteShareApi(share.value!.id);
                uni.setStorageSync('need_refresh_feed', true);
                toast.success('已删除');
                setTimeout(() => {
                    uni.navigateBack({
                        fail: () =>
                            uni.switchTab({ url: '/pages/index/Index' }),
                    });
                }, 500);
            } catch {
                /* 拦截器已提示 */
            }
        },
    });
};

const goHome = () => {
    uni.switchTab({ url: '/pages/index/Index' });
};

/** 保存当前媒体到相册：图片存当前张，视频存视频文件 */
const handleSave = async () => {
    if (!share.value || savingMedia.value) return;
    if (isVideo.value) {
        const videoUrl = files.value[0]?.url ?? '';
        if (!videoUrl) return;
        savingMedia.value = true;
        try {
            await saveVideoToAlbum(videoUrl);
        } finally {
            savingMedia.value = false;
        }
        return;
    }
    const imageUrl = imageUrls.value[currentFile.value];
    if (!imageUrl) return;
    savingMedia.value = true;
    try {
        await saveImageToAlbum(imageUrl.url);
    } finally {
        savingMedia.value = false;
    }
};

/** 点击作者信息：进入用户主页 */
const goUserPage = () => {
    if (!share.value?.userId) return;
    uni.navigateTo({ url: `/pages/user/Index?id=${share.value.userId}` });
};
</script>

<template>
    <view class="detail">
        <!-- 加载中 -->
        <view v-if="loading" class="detail__loading">
            <hy-loading
                text="加载中..."
                mode="bars"
                :color="toolsStore.themeColor"
                direction="column"
            ></hy-loading>
        </view>

        <template v-else-if="share">
            <!-- 媒体画布：视频直接播放，多图横向滑动 -->
            <view class="detail__media">
                <media-viewer
                    v-model:current="currentFile"
                    :files="files"
                    @preview="previewImage"
                ></media-viewer>
            </view>

            <!-- 亮色信息卡片：作者行 + 操作 + 标题正文 + 统计 -->
            <info-card
                :share="share"
                :files="files"
                :image-count="imageUrls.length"
                :can-delete="canDelete"
                :saving="savingMedia"
                :show-save="showSave"
                @user="goUserPage"
                @save="handleSave"
                @delete="handleDelete"
            ></info-card>
        </template>

        <!-- 加载失败/无数据 -->
        <view v-else class="detail__none">
            <hy-empty
                :show="true"
                mode="content"
                :button="{ text: '返回首页', shape: 'circle' }"
                @click="goHome"
                description="动态不存在或已被删除"
            ></hy-empty>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.detail {
    /* #ifdef H5  */
    height: calc(100vh - 44px);
    /* #endif */
    /* #ifndef H5  */
    height: 100vh;
    /* #endif */
    display: flex;
    flex-direction: column;

    &__loading {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100vh;
    }

    &__media {
        position: relative;
        height: 62vh;
        background: #0f172a;
    }

    &__none {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding-top: 200rpx;
    }
}
</style>
