<script setup lang="ts">
import { computed, ref } from 'vue';
import { useToast } from '@hy-app/ui';
import { useToolsStore } from '@/store';
import { createShareByFileIdsApi } from '@/api';
import { publishDaily } from '@/utils/upload';
import {
    CHUNK_UPLOAD_CANCELED,
    CHUNK_UPLOAD_PAUSED,
    chunkUploadFile,
    removeChunkUploadTasks,
    type ChunkUploadHandle,
} from '@/utils/chunk-upload';
import type { IUploadFileRecord } from '@/api/types';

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
const paused = ref(false);
/** 分片全部传完，正在调用分享创建接口 */
const submitting = ref(false);
const progress = ref(0);
/** 进行中的分片上传句柄（暂停/取消时操作） */
let activeHandles: ChunkUploadHandle[] = [];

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

/** 按字节加权聚合各文件进度（size 缺省时等权平均） */
const aggregateProgress = (percents: number[]) => {
    const sizes = fileList.value.map(item => item.size || 0);
    const total = sizes.reduce((acc, size) => acc + size, 0);
    if (!total) return Math.round(percents.reduce((acc, p) => acc + p, 0) / percents.length);
    return Math.round(percents.reduce((acc, p, i) => acc + (sizes[i] / total) * p, 0));
};

/**
 * H5 发布：全部文件分片上传（断点续传）→ 按原顺序 fileIds 创建分享
 * 暂停/失败时保留任务，重新点击发布自动从断点续传
 */
const startChunkUpload = async () => {
    const percents = fileList.value.map(() => 0);
    const records: (IUploadFileRecord | undefined)[] = fileList.value.map(() => undefined);
    activeHandles = fileList.value.map((item, index) =>
        chunkUploadFile({
            url: item.url,
            name: item.name,
            onProgress: percent => {
                percents[index] = percent;
                progress.value = aggregateProgress(percents);
            },
        })
    );
    activeHandles.forEach((handle, index) => {
        handle.promise.then(rec => {
            records[index] = rec;
            percents[index] = 100;
            progress.value = aggregateProgress(percents);
        });
    });

    try {
        await Promise.all(activeHandles.map(handle => handle.promise));
        // 全部文件合并完成，按选择顺序组装 fileIds（第一个作封面）
        submitting.value = true;
        await createShareByFileIdsApi({
            fileIds: records.map(rec => rec!.id),
            title: title.value.trim(),
            content: content.value.trim(),
        });
        removeChunkUploadTasks(activeHandles.map(handle => handle.fileKey));
        uni.setStorageSync('need_refresh_feed', true);
        toast.success('发布成功');
        setTimeout(() => uni.navigateBack(), 600);
    } catch (err) {
        if (err === CHUNK_UPLOAD_PAUSED) {
            // 暂停：保持 publishing 态，等待「继续发布」重新拉起续传
            paused.value = true;
            return;
        }
        if (err === CHUNK_UPLOAD_CANCELED) {
            toast.show('已取消上传');
        } else {
            toast.warning('上传中断，已传部分已保留，重新发布将自动续传');
        }
    } finally {
        activeHandles = [];
        submitting.value = false;
        if (paused.value) return;
        publishing.value = false;
        progress.value = 0;
    }
};

const handlePublish = async () => {
    if (!fileList.value.length) {
        toast.warning('请至少选择一个图片或视频');
        return;
    }
    paused.value = false;
    publishing.value = true;
    progress.value = 0;
    // #ifdef H5
    await startChunkUpload();
    // #endif
    // #ifndef H5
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
    // #endif
};

/** 暂停：中断在途分片，已传分片与服务端会话保留 */
const handlePause = () => {
    activeHandles.forEach(handle => handle.pause());
};

/** 继续：重新发起上传，已完成文件复用 fileId，未完成文件自动续传 */
const handleResume = () => {
    paused.value = false;
    startChunkUpload();
};

/** 取消：请求服务端清理全部分片并移除本地任务 */
const handleCancelUpload = () => {
    activeHandles.forEach(handle => handle.cancel());
};

/** 底部主按钮：上传中禁点；暂停态点击继续 */
const onFooterClick = () => {
    if (publishing.value) {
        if (paused.value) handleResume();
        return;
    }
    handlePublish();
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
        <view v-if="publishing && (progress > 0 || paused)" class="publish__progress">
            <hy-line-progress :percentage="progress" height="8" :active-color="toolsStore.themeColor"></hy-line-progress>
            <text class="publish__progress--text">
                {{
                    submitting
                        ? '正在发布...'
                        : paused
                          ? `已暂停 ${progress}%，继续发布将从断点续传`
                          : `上传中 ${progress}%`
                }}
            </text>
            <text v-if="publishing && !paused && !submitting" class="publish__progress--action" @click="handlePause">暂停</text>
        </view>

        <!-- 发布按钮 -->
        <view class="publish__footer">
            <hy-button
                :text="paused ? '继续发布' : '发布'"
                shape="circle"
                :color="toolsStore.themeColor"
                :loading="publishing && !paused"
                :loading-text="submitting ? '发布中...' : '上传中...'"
                :custom-style="{ border: 'none' }"
                @click="onFooterClick"
            ></hy-button>
            <hy-button
                v-if="paused"
                text="取消上传"
                shape="circle"
                color="#94A3B8"
                :custom-style="{ border: 'none', marginTop: '20rpx' }"
                @click="handleCancelUpload"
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

        &--action {
            display: inline-block;
            margin-top: 12rpx;
            font-size: 24rpx;
            color: #0ea5e9;
        }
    }

    &__footer {
        padding-bottom: calc(env(safe-area-inset-bottom) + 40rpx);
    }
}
</style>
