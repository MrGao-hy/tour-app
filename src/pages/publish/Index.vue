<script setup lang="ts">
import { computed, ref } from 'vue';
import { useToast } from '@hy-app/ui';
import { useToolsStore } from '@/store';
import { publishDaily } from '@/utils/upload';

definePage({
    style: {
        navigationBarTitleText: '发布日常',
        navigationBarBackgroundColor: '#F0F9FF',
        navigationBarTextStyle: 'black',
        backgroundColor: '#F0F9FF',
    },
});

const toast = useToast();
const toolsStore = useToolsStore();

/** hy-upload 文件项（与组件内 FileVo 结构兼容，H5 端附带原始文件名） */
interface ILocalFile {
    url: string;
    name?: string;
    type?: 'image' | 'video' | 'file';
    size?: number;
    isImage?: boolean;
    isVideo?: boolean;
}

/** hy-upload afterRead 事件参数（放宽为 FileVo 超集以兼容事件签名） */
interface IAfterReadParams {
    file: Partial<ILocalFile> | Partial<ILocalFile>[];
    name?: string;
    index?: number;
}

const fileList = ref<ILocalFile[]>([]);
const title = ref('');
const content = ref('');
const publishing = ref(false);
const progress = ref(0);

/** 后端发布接口无多文件追加入口：非 H5 平台仅支持单文件 */
const maxCount = computed(() => {
    // #ifdef H5
    return 9;
    // #endif
    // #ifndef H5
    return 1;
    // #endif
});

/** 选择结果并入列表（过滤无本地地址的项） */
const onAfterRead = (params: IAfterReadParams) => {
    const files = (Array.isArray(params.file) ? params.file : [params.file]).filter(
        (item): item is ILocalFile => !!item.url
    );
    fileList.value = fileList.value.concat(files);
};

const handlePublish = async () => {
    if (!fileList.value.length) {
        toast.warning('请至少选择一个图片或视频');
        return;
    }
    publishing.value = true;
    progress.value = 0;
    try {
        await publishDaily({
            // 透传原始文件名，保证后端按真实后缀（如 .mp4）存储而非 .bin
            files: fileList.value.map(item => ({ url: item.url, name: item.name })),
            title: title.value.trim(),
            content: content.value.trim(),
            onProgress: percent => {
                progress.value = percent;
            },
        });
        uni.setStorageSync('need_refresh_feed', true);
        toast.success('发布成功');
        setTimeout(() => uni.navigateBack(), 600);
    } catch {
        /* 工具层已提示 */
    } finally {
        publishing.value = false;
    }
};
</script>

<template>
    <view class="publish">
        <hy-card
            :border-radius="16"
            box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
            margin="0 0 40rpx"
            padding="40rpx 32rpx"
            :show-foot="false"
        >
            <!-- 文件选择 -->
            <view class="publish__section">
                <text class="publish__label">{{ maxCount > 1 ? `照片/视频（最多 ${maxCount} 个）` : '照片/视频（1 个）' }}</text>
                <hy-upload
                    accept="media"
                    :file-list="fileList"
                    :max-count="maxCount"
                    :multiple="maxCount > 1"
                    upload-text="上传"
                    :width="200"
                    :height="200"
                    :deletable="!publishing"
                    :custom-style="{ marginTop: '16rpx' }"
                    @after-read="onAfterRead"
                ></hy-upload>
                <text class="publish__tip">首个文件将作为封面展示</text>
            </view>

            <!-- 标题 -->
            <view class="publish__section">
                <text class="publish__label">标题</text>
                <hy-input
                    v-model="title"
                    placeholder="给这条日常起个标题（选填）"
                    :maxlength="30"
                    border="bottom"
                    :custom-style="{ color: '#0C4A6E', padding: '20rpx 0', borderColor: '#E2E8F0' }"
                ></hy-input>
            </view>

            <!-- 文案 -->
            <view class="publish__section">
                <text class="publish__label">想说的话</text>
                <hy-textarea
                    v-model="content"
                    placeholder="记录此刻的心情..."
                    :maxlength="500"
                    count
                    height="200"
                    :custom-style="{ color: '#0C4A6E', backgroundColor: '#F1F5F9', borderRadius: '20rpx', padding: '20rpx' }"
                ></hy-textarea>
            </view>
        </hy-card>

        <!-- 上传进度 -->
        <view v-if="publishing && progress > 0" class="publish__progress">
            <hy-line-progress :percentage="progress" height="8" :active-color="toolsStore.themeColor"></hy-line-progress>
            <text class="publish__progress--text">上传中 {{ progress }}%</text>
        </view>

        <!-- 发布按钮 -->
        <view class="publish__footer">
            <hy-button
                text="发布"
                shape="circle"
                :color="toolsStore.themeColor"
                :loading="publishing"
                loading-text="发布中..."
                :custom-style="{ border: 'none' }"
                @click="handlePublish"
            ></hy-button>
        </view>
    </view>
</template>

<style lang="scss" scoped>
.publish {
    display: flex;
    flex-direction: column;
    padding: 32rpx;
    box-sizing: border-box;
    background-color: $hy-background;

    &__section {
        margin-bottom: 40rpx;
    }

    &__label {
        display: block;
        margin-bottom: 8rpx;
        font-size: 28rpx;
        font-weight: 600;
    }

    &__tip {
        display: block;
        margin-top: 12rpx;
        font-size: 22rpx;
        color: #94a3b8;
    }

    &__progress {
        margin-bottom: 32rpx;

        &--text {
            display: block;
            margin-top: 12rpx;
            font-size: 22rpx;
            color: #64748b;
        }
    }

    &__footer {
        padding-bottom: calc(env(safe-area-inset-bottom) + 40rpx);
    }
}
</style>
