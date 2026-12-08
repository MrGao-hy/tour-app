<script setup lang="ts">
import { computed, ref, type CSSProperties } from 'vue';
import { IconConfig, useToast } from '@hy-app/ui';
import type { IDailyShare } from '@/api/types';
import { saveImageToAlbum } from '@/utils/media-save';
import PosterModal from './poster-modal.vue';

/**
 * 分享面板（仅 H5）：下载 / 私信 / 分享图片（海报二维码）/ 复制链接 / 举报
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

const shareTitle = computed(() => {
    const s = props.share;
    return s?.title || s?.content || `${s?.userName || '旅行者'}的旅行日常`;
});

/** 分享详情页链接（H5 hash 路由） */
const shareLink = computed(
    () =>
        `${window.location.origin}${window.location.pathname}#/pages/detail/Index?id=${props.share?.id ?? ''}`
);

/** 复制到剪贴板的文案 */
const copyText = computed(
    () => `我在「旅行日常」发现一条分享：${shareTitle.value} ${shareLink.value}`
);

/** 举报理由选项 */
const reportActions = [
    '违法违规',
    '色情低俗',
    '网络诈骗',
    '不友善内容',
    '侵权抄袭',
    '其他问题',
].map(name => ({ name }));

const reportVisible = ref(false);
const posterVisible = ref(false);

const close = () => emit('update:show', false);

/** 下载：图片走保存相册（浏览器下载），视频新窗口打开另存 */
const onDownload = () => {
    const file = props.share?.files?.[0];
    if (file?.fileType === 'video') {
        window.open(file.url, '_blank');
        toast.show('已在新窗口打开，可右键另存视频');
    } else {
        const url = file?.url || props.share?.shareUrl;
        if (!url) {
            toast.show('暂无可下载的内容');
            return;
        }
        saveImageToAlbum(url);
    }
    close();
};

/** 私信为占位能力，点击给出提示 */
const onMessage = () => {
    toast.show('私信功能即将开放，敬请期待');
    close();
};

/** 关闭分享面板后弹出海报生成弹层 */
const onPoster = () => {
    close();
    posterVisible.value = true;
};

const onCopyLink = () => {
    uni.setClipboardData({
        data: copyText.value,
        success: () => toast.success('分享链接已复制'),
    });
    close();
};

/** 关闭分享面板后弹出举报理由选择 */
const onReport = () => {
    close();
    reportVisible.value = true;
};

/** 举报为占位提交，选择理由后即反馈成功 */
const onReportSelect = () => {
    reportVisible.value = false;
    toast.success('举报成功，感谢反馈');
};

/** 宫格操作项 */
interface IShareActionVo {
    icon: string;
    label: string;
    handler: () => void;
}

/** 分享面板操作项（hy-grid 横排，点击由组件 emit 整项后分发） */
const shareActions: IShareActionVo[] = [
    {
        icon: IconConfig.DOWNLOAD,
        label: '下载',
        handler: onDownload,
    },
    {
        icon: IconConfig.MESSAGE_FILL,
        label: '私信',
        handler: onMessage,
    },
    {
        icon: IconConfig.PIC_FILL,
        label: '分享图片',
        handler: onPoster,
    },
    {
        icon: IconConfig.LINK,
        label: '复制链接',
        handler: onCopyLink,
    },
    {
        icon: IconConfig.CAUTION_FILL,
        label: '举报',
        handler: onReport,
    },
];
</script>

<template>
    <hy-action-sheet
        :model-value="show"
        title="分享给朋友"
        cancel-text="取消"
        round="24rpx"
        @update:model-value="v => emit('update:show', v)"
        @close="close"
        @cancel="close"
    >
        <view class="share-panel">
            <hy-grid
                :list="shareActions"
                :col="5"
                :gap="8"
                :custom-style="{ marginBottom: '40rpx' }"
            >
                <template #default="{ record }">
                    <hy-flex vertical align="center" @tap="record.handler()">
                        <view class="share-panel__grid-icon">
                            <hy-icon
                                :name="record.icon"
                                size="26"
                                @click="close"
                            ></hy-icon>
                        </view>
                        <text class="share-panel__grid-text">{{
                            record.label
                        }}</text>
                    </hy-flex>
                </template>
            </hy-grid>
        </view>
    </hy-action-sheet>

    <!-- 举报理由选择 -->
    <hy-action-sheet
        v-model="reportVisible"
        title="选择举报原因"
        cancel-text="取消"
        :actions="reportActions"
        round="24rpx"
        @select="onReportSelect"
    >
    </hy-action-sheet>

    <!-- 分享海报（封面 + 文案 + 二维码） -->
    <poster-modal v-model:show="posterVisible" :share="share"></poster-modal>
</template>

<style lang="scss" scoped>
.share-panel {
    padding: 24rpx 32rpx 8rpx;

    &__grid {
        &-icon {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 95rpx;
            height: 95rpx;
            background-color: $hy-background--close;
            border-radius: $hy-radius-circle;
        }

        &-text {
            margin-top: 20rpx;
        }
    }
}
</style>
