<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { useMessage, useToast } from '@hy-app/ui';
import { deleteShareApi, getDailyDetailApi } from '@/api/module/daily';
import type { IDailyShare } from '@/api/types';
import { useUserStore } from '@/store';
import { resolveFileUrl } from '@/utils/file';
import { hasVideoSaveAbility, saveImageToAlbum, saveVideoToAlbum } from '@/utils/media-save';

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
    files.value.filter(f => f.fileType === 'image').map(f => resolveFileUrl(f.url))
);
const avatarUrl = computed(() => resolveFileUrl(share.value?.avatar?.url));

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

const onSwiperChange = (e: { detail: { current: number } }) => {
    currentFile.value = e.detail.current;
};

const previewImage = () => {
    if (!imageUrls.value.length) return;
    uni.previewImage({ urls: imageUrls.value, current: currentFile.value });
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
                        fail: () => uni.switchTab({ url: '/pages/index/Index' }),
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
        const videoUrl = resolveFileUrl(files.value[0]?.url);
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
        await saveImageToAlbum(imageUrl);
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
            <hy-icon name="loading" color="#0EA5E9" size="28" is-rotate></hy-icon>
        </view>

        <template v-else-if="share">
            <!-- 媒体画布：视频直接播放，多图横向滑动 -->
            <view class="detail__media">
                <video
                    v-if="isVideo"
                    :id="`detail_video_${share.id}`"
                    class="detail__media--video"
                    :src="resolveFileUrl(files[0]?.url)"
                    :controls="true"
                    :show-center-play-btn="true"
                    object-fit="contain"
                    :autoplay="false"
                    play-strategy="1"
                ></video>

                <swiper
                    v-else-if="imageUrls.length"
                    class="detail__media--swiper"
                    :current="currentFile"
                    :duration="250"
                    @change="onSwiperChange"
                >
                    <swiper-item v-for="(url, index) in imageUrls" :key="index">
                        <view class="detail__media--image" @tap="previewImage">
                            <hy-image
                                :src="url"
                                width="100%"
                                height="100%"
                                mode="aspectFit"
                                bg-color="#0F172A"
                            ></hy-image>
                        </view>
                    </swiper-item>
                </swiper>

                <view v-else class="detail__media--none">
                    <hy-empty :show="true" mode="content" description="该分享暂无文件"></hy-empty>
                </view>

                <!-- 多图指示器 -->
                <view v-if="imageUrls.length > 1" class="detail__media--indicator">
                    <view
                        v-for="(url, index) in imageUrls"
                        :key="index"
                        class="detail__media--dot"
                        :class="{ 'detail__media--dot-active': index === currentFile }"
                    ></view>
                </view>
                <view v-if="imageUrls.length > 1" class="detail__media--count">
                    {{ currentFile + 1 }} / {{ imageUrls.length }}
                </view>
            </view>

            <!-- 亮色信息卡片 -->
            <view class="detail__info">
                <view class="detail__info--head">
                    <view class="detail__info--user" @tap="goUserPage">
                        <hy-avatar :src="avatarUrl" size="small"></hy-avatar>
                        <view class="detail__info--user-meta">
                            <text class="detail__info--name">@{{ share.userName || '旅行者' }}</text>
                            <text class="detail__info--time">发布于 {{ share.createTime }}</text>
                        </view>
                    </view>
                    <view class="detail__info--ops">
                        <view
                            v-if="isVideo ? showVideoSave : imageUrls.length"
                            class="detail__info--save"
                            @tap="handleSave"
                        >
                            <hy-icon name="download" color="#0EA5E9" size="20"></hy-icon>
                            <text class="detail__info--save-text">{{ savingMedia ? '保存中' : '保存' }}</text>
                        </view>
                        <view v-if="canDelete" class="detail__info--delete" @tap="handleDelete">
                            <hy-icon name="delete" color="#EF4444" size="20"></hy-icon>
                            <text class="detail__info--delete-text">删除</text>
                        </view>
                    </view>
                </view>

                <text v-if="share.title" class="detail__info--title"># {{ share.title }}</text>
                <text v-if="share.content" class="detail__info--content">{{ share.content }}</text>

                <view class="detail__info--stats">
                    <text class="detail__info--stat">{{ files.length }} 个文件</text>
                    <text v-if="imageUrls.length > 1" class="detail__info--stat">左右滑动查看</text>
                </view>
            </view>
        </template>

        <!-- 加载失败/无数据 -->
        <view v-else class="detail__none">
            <hy-empty :show="true" mode="content" description="动态不存在或已被删除"></hy-empty>
            <hy-button
                text="返回首页"
                shape="circle"
                color="#0EA5E9"
                :custom-style="{ width: '280rpx', marginTop: '24rpx', border: 'none' }"
                @click="goHome"
            ></hy-button>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.detail {
    min-height: 100vh;
    background-color: #f0f9ff;

    &__loading {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 80vh;
    }

    &__media {
        position: relative;
        height: 62vh;
        background: #0f172a;

        &--video,
        &--swiper,
        &--image {
            width: 100%;
            height: 100%;
        }

        &--none {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            height: 100%;
        }

        &--indicator {
            position: absolute;
            bottom: 24rpx;
            left: 50%;
            transform: translateX(-50%);
            display: flex;
            gap: 12rpx;
            z-index: 20;
        }

        &--dot {
            width: 12rpx;
            height: 12rpx;
            background: rgba(255, 255, 255, 0.4);
            border-radius: 50%;
            transition: all 0.2s;

            &-active {
                width: 32rpx;
                background: #fff;
                border-radius: 12rpx;
            }
        }

        &--count {
            position: absolute;
            top: 24rpx;
            right: 24rpx;
            z-index: 20;
            padding: 8rpx 24rpx;
            font-size: 24rpx;
            color: rgba(255, 255, 255, 0.9);
            background: rgba(15, 23, 42, 0.45);
            border-radius: 28rpx;
        }
    }

    &__info {
        display: flex;
        flex-direction: column;
        gap: 20rpx;
        min-height: 38vh;
        padding: 40rpx 32rpx calc(env(safe-area-inset-bottom) + 48rpx);
        margin-top: -32rpx;
        background: #fff;
        border-radius: 32rpx 32rpx 0 0;

        &--head {
            display: flex;
            align-items: center;
            justify-content: space-between;
        }

        &--user {
            display: flex;
            align-items: center;
            gap: 20rpx;
        }

        &--user-meta {
            display: flex;
            flex-direction: column;
            gap: 6rpx;
        }

        &--name {
            font-size: 30rpx;
            font-weight: 600;
            color: #0c4a6e;
        }

        &--time {
            font-size: 22rpx;
            color: #94a3b8;
        }

        &--ops {
            display: flex;
            align-items: center;
            gap: 16rpx;
        }

        &--save {
            display: flex;
            align-items: center;
            gap: 8rpx;
            padding: 12rpx 24rpx;
            background: rgba(14, 165, 233, 0.08);
            border-radius: 24rpx;
        }

        &--save-text {
            font-size: 24rpx;
            color: #0ea5e9;
        }

        &--delete {
            display: flex;
            align-items: center;
            gap: 8rpx;
            padding: 12rpx 24rpx;
            background: rgba(239, 68, 68, 0.08);
            border-radius: 24rpx;
        }

        &--delete-text {
            font-size: 24rpx;
            color: #ef4444;
        }

        &--title {
            font-size: 34rpx;
            font-weight: 700;
            color: #0c4a6e;
        }

        &--content {
            font-size: 28rpx;
            line-height: 1.7;
            color: #334155;
            word-break: break-all;
        }

        &--stats {
            display: flex;
            gap: 24rpx;
            padding-top: 16rpx;
            margin-top: 8rpx;
            border-top: 1rpx solid #f1f5f9;
        }

        &--stat {
            font-size: 22rpx;
            color: #94a3b8;
        }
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
