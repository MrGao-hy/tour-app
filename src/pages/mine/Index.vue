<script setup lang="ts">
import { computed, ref } from 'vue';
import { onReachBottom, onShow } from '@dcloudio/uni-app';
import { useMessage, useToast } from '@hy-app/ui';
import { deleteShareApi, getUserDailyApi } from '@/api/module/daily';
import { changePasswordApi, uploadAvatarApi } from '@/api/module/user';
import type { IDailyShare } from '@/api/types';
import { useUserStore } from '@/store';
import { resolveFileUrl } from '@/utils/file';

definePage({
    style: {
        navigationStyle: 'custom'
    },
});

const toast = useToast();
const message = useMessage();
const userStore = useUserStore();

const PAGE_SIZE = 12;

const shares = ref<IDailyShare[]>([]);
const pageNo = ref(1);
const pages = ref(1);
const total = ref(0);
const loadingMore = ref(false);

/* 修改密码弹窗 */
const showPwdModal = ref(false);
const oldPwd = ref('');
const newPwd = ref('');
const pwdSubmitting = ref(false);

const roleLabel = computed(() => {
    const roles = userStore.userInfo?.roles ?? [];
    return roles.map(r => r.label).join(' / ');
});

const avatarUrl = computed(() => resolveFileUrl(userStore.userInfo?.avatar?.url));

const coverOf = (share: IDailyShare) => {
    const first = share.files?.[0];
    if (first) return resolveFileUrl(first.url);
    return resolveFileUrl(share.shareUrl);
};

const loadShares = async (reset = true) => {
    if (!userStore.isLogin) {
        shares.value = [];
        return;
    }
    const targetPage = reset ? 1 : pageNo.value + 1;
    if (!reset && (loadingMore.value || pageNo.value >= pages.value)) return;

    if (reset) {
        pageNo.value = 1;
    } else {
        loadingMore.value = true;
    }
    try {
        const data = await getUserDailyApi(targetPage, PAGE_SIZE);
        shares.value = reset ? (data.records ?? []) : shares.value.concat(data.records ?? []);
        pageNo.value = data.current || targetPage;
        pages.value = data.pages || 1;
        total.value = data.total ?? shares.value.length;
    } catch {
        /* 拦截器已提示 */
    } finally {
        loadingMore.value = false;
    }
};

/** 进入页面刷新：token 失效拦截器会引导登录 */
onShow(() => {
    if (userStore.isLogin && !userStore.userInfo) {
        userStore.fetchUserInfo().catch(() => undefined);
    }
    loadShares();
});

onReachBottom(() => {
    if (pageNo.value < pages.value) {
        loadShares(false);
    }
});

/** 更换头像 */
const changeAvatar = () => {
    uni.chooseImage({
        count: 1,
        success: async res => {
            const filePath = res.tempFilePaths?.[0];
            if (!filePath) return;
            try {
                await uploadAvatarApi(filePath);
                await userStore.fetchUserInfo();
                toast.success('头像已更新');
            } catch {
                /* 已提示 */
            }
        },
    });
};

const goDetail = (share: IDailyShare) => {
    uni.navigateTo({ url: `/pages/detail/Index?id=${share.id}` });
};

const removeShare = (share: IDailyShare) => {
    // useMessage 驱动全局确认弹窗（confirm 回调返回 Promise 时按钮自动 loading）
    message.confirm({
        title: '删除日常',
        content: '删除后不可恢复，确定删除吗？',
        confirmText: '删除',
        confirm: async () => {
            try {
                await deleteShareApi(share.id);
                shares.value = shares.value.filter(item => item.id !== share.id);
                total.value = Math.max(0, total.value - 1);
                toast.success('已删除');
            } catch {
                /* 拦截器已提示 */
            }
        },
    });
};

/** 提交修改密码（成功后需重新登录） */
const submitChangePwd = async () => {
    if (!oldPwd.value || !newPwd.value) {
        toast.warning('请填写完整');
        return;
    }
    if (newPwd.value.length < 6) {
        toast.warning('新密码至少 6 位');
        return;
    }
    pwdSubmitting.value = true;
    try {
        await changePasswordApi(oldPwd.value, newPwd.value);
        showPwdModal.value = false;
        oldPwd.value = '';
        newPwd.value = '';
        toast.success('修改成功，请重新登录');
        setTimeout(() => {
            userStore.logout();
            uni.navigateTo({ url: '/pages/login/Index' });
        }, 800);
    } catch {
        /* 拦截器已提示 */
    } finally {
        pwdSubmitting.value = false;
    }
};

const handleLogout = () => {
    message.confirm({
        title: '退出登录',
        content: '确定退出当前账号吗？',
        confirmText: '退出',
        confirm: () => {
            userStore.logout();
            shares.value = [];
            toast.success('已退出登录');
        },
    });
};

const goLogin = () => {
    uni.navigateTo({ url: '/pages/login/Index' });
};

const goPublish = () => {
    uni.navigateTo({ url: '/pages/publish/Index' });
};
</script>

<template>
    <view class="mine">
        <!-- 未登录 -->
        <view v-if="!userStore.isLogin" class="mine__guest">
            <view class="mine__guest--icon">
                <hy-icon name="mine" color="#94A3B8" size="60"></hy-icon>
            </view>
            <text class="mine__guest--text">登录后可发布与管理你的日常</text>
            <hy-button
                text="去登录"
                shape="circle"
                color="#0EA5E9"
                :custom-style="{ width: '320rpx', marginTop: '40rpx', border: 'none' }"
                @click="goLogin"
            ></hy-button>
        </view>

        <!-- 已登录 -->
        <template v-else>
            <!-- 个人信息卡片 -->
            <view class="mine__profile">
                <view class="mine__avatar" @tap="changeAvatar">
                    <hy-avatar :src="avatarUrl" size="large"></hy-avatar>
                    <view class="mine__avatar--edit">
                        <hy-icon name="camera" color="#fff" size="12"></hy-icon>
                    </view>
                </view>
                <view class="mine__profile--info">
                    <view class="mine__profile--name-row">
                        <text class="mine__profile--name">{{ userStore.userInfo?.name || userStore.userInfo?.userName || '旅行者' }}</text>
                        <text v-if="roleLabel" class="mine__profile--role">{{ roleLabel }}</text>
                    </view>
                    <text class="mine__profile--signature">{{ userStore.userInfo?.signature || '这个人很懒，什么都没留下' }}</text>
                    <text class="mine__profile--meta">账号：{{ userStore.userInfo?.userName }}</text>
                </view>
            </view>

            <!-- 统计 -->
            <view class="mine__stat">
                <text class="mine__stat--num">{{ total }}</text>
                <text class="mine__stat--label">我的日常</text>
            </view>

            <!-- 日记宫格 -->
            <view v-if="shares.length" class="mine__grid">
                <view v-for="share in shares" :key="share.id" class="mine__grid--item" @tap="goDetail(share)">
                    <hy-image
                        :src="coverOf(share)"
                        width="100%"
                        height="300rpx"
                        mode="aspectFill"
                        bg-color="#E2E8F0"
                        radius="16"
                    ></hy-image>
                    <!-- 视频标识 -->
                    <view v-if="share.files?.[0]?.fileType === 'video'" class="mine__grid--video-tag">
                        <hy-icon name="right" color="#fff" size="10"></hy-icon>
                    </view>
                    <!-- 删除按钮 -->
                    <view class="mine__grid--delete" @tap.stop="removeShare(share)">
                        <hy-icon name="close" color="#fff" size="10"></hy-icon>
                    </view>
                    <text class="mine__grid--title">{{ share.title || '无标题' }}</text>
                </view>
            </view>
            <hy-empty
                v-else
                :show="true"
                mode="content"
                description="还没有发布过日常，点下方按钮发布第一条吧"
            ></hy-empty>

            <!-- 加载更多 -->
            <view v-if="loadingMore" class="mine__loading">
                <hy-icon name="loading" color="#0EA5E9" size="18" is-rotate></hy-icon>
                <text class="mine__loading--text">加载中...</text>
            </view>

            <!-- 设置 -->
            <view class="mine__settings">
                <view class="mine__settings--item" @tap="showPwdModal = true">
                    <hy-icon name="lock" color="#64748B" size="20"></hy-icon>
                    <text class="mine__settings--text">修改密码</text>
                    <hy-icon name="right" color="#CBD5E1" size="14"></hy-icon>
                </view>
                <view class="mine__settings--item" @tap="handleLogout">
                    <hy-icon name="export" color="#EF4444" size="20"></hy-icon>
                    <text class="mine__settings--text mine__settings--text-danger">退出登录</text>
                    <view class="mine__settings--placeholder"></view>
                </view>
            </view>

            <!-- 浮动发布 -->
            <hy-float-button
                icon="camera"
                position="right-bottom"
                :gap="{ left: 24, right: 24, top: 24, bottom: 24 }"
                bg-color="#F97316"
                icon-color="#ffffff"
                @click="goPublish"
            ></hy-float-button>

            <!-- 修改密码弹窗 -->
            <hy-modal
                v-model="showPwdModal"
                :message="false"
                title="修改密码"
                confirm-text="确认修改"
                cancel-text="取消"
                :show-cancel-button="true"
                :auto-close="false"
                :loading="pwdSubmitting"
                @confirm="submitChangePwd"
            >
                <view class="mine__pwd-form">
                    <hy-input
                        v-model="oldPwd"
                        password
                        placeholder="原密码"
                        :custom-style="{ backgroundColor: 'rgba(0,0,0,0.05)', padding: '10rpx 20rpx' }"
                    ></hy-input>
                    <hy-input
                        v-model="newPwd"
                        password
                        placeholder="新密码（至少 6 位）"
                        :custom-style="{ backgroundColor: 'rgba(0,0,0,0.05)', padding: '10rpx 20rpx' }"
                    ></hy-input>
                </view>
            </hy-modal>
        </template>
    </view>
</template>

<style lang="scss" scoped>
.mine {
    min-height: 100vh;
    padding: 32rpx;
    box-sizing: border-box;
    background-color: #f0f9ff;

    &__guest {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding-top: 240rpx;

        &--icon {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 160rpx;
            height: 160rpx;
            margin-bottom: 32rpx;
            background: rgba(14, 165, 233, 0.1);
            border-radius: 50%;
        }

        &--text {
            font-size: 26rpx;
            color: #64748b;
        }
    }

    &__profile {
        display: flex;
        align-items: center;
        gap: 28rpx;
        padding: 40rpx 24rpx;
        background: #fff;
        border-radius: 28rpx;
        box-shadow: 0 8rpx 40rpx rgba(14, 165, 233, 0.08);

        &--info {
            display: flex;
            flex: 1;
            flex-direction: column;
            gap: 10rpx;
        }

        &--name-row {
            display: flex;
            align-items: center;
            gap: 16rpx;
        }

        &--name {
            font-size: 34rpx;
            font-weight: 700;
            color: #0c4a6e;
        }

        &--role {
            padding: 4rpx 16rpx;
            font-size: 20rpx;
            color: #0ea5e9;
            background: rgba(14, 165, 233, 0.1);
            border-radius: 16rpx;
        }

        &--signature {
            font-size: 24rpx;
            color: #64748b;
        }

        &--meta {
            font-size: 22rpx;
            color: #94a3b8;
        }
    }

    &__avatar {
        position: relative;

        &--edit {
            position: absolute;
            right: 0;
            bottom: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 40rpx;
            height: 40rpx;
            background: #0ea5e9;
            border: 4rpx solid #fff;
            border-radius: 50%;
            box-sizing: content-box;
        }
    }

    &__stat {
        display: flex;
        align-items: baseline;
        gap: 12rpx;
        padding: 32rpx 8rpx 24rpx;

        &--num {
            font-size: 44rpx;
            font-weight: 700;
            color: #0c4a6e;
        }

        &--label {
            font-size: 24rpx;
            color: #64748b;
        }
    }

    &__grid {
        display: flex;
        flex-wrap: wrap;
        gap: 20rpx;

        &--item {
            position: relative;
            width: calc((100% - 40rpx) / 3);
        }

        &--video-tag {
            position: absolute;
            top: 12rpx;
            left: 12rpx;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 40rpx;
            height: 40rpx;
            background: rgba(0, 0, 0, 0.55);
            border-radius: 50%;
        }

        &--delete {
            position: absolute;
            top: 8rpx;
            right: 8rpx;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 36rpx;
            height: 36rpx;
            background: rgba(0, 0, 0, 0.55);
            border-radius: 50%;
        }

        &--title {
            display: block;
            margin-top: 10rpx;
            overflow: hidden;
            font-size: 22rpx;
            color: #334155;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    &__loading {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12rpx;
        padding: 32rpx 0;

        &--text {
            font-size: 22rpx;
            color: #94a3b8;
        }
    }

    &__settings {
        margin-top: 48rpx;
        background: #fff;
        border-radius: 28rpx;
        box-shadow: 0 8rpx 40rpx rgba(14, 165, 233, 0.08);

        &--item {
            display: flex;
            align-items: center;
            gap: 20rpx;
            padding: 30rpx 28rpx;

            &:active {
                background: #f1f5f9;
            }
        }

        &--text {
            flex: 1;
            font-size: 28rpx;
            color: #334155;

            &-danger {
                color: #ef4444;
            }
        }

        &--placeholder {
            width: 28rpx;
        }
    }

    &__pwd-form {
        display: flex;
        flex-direction: column;
        gap: 20rpx;
        padding: 24rpx 8rpx;
    }
}
</style>
