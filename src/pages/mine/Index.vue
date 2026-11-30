<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { useMessage, useToast } from '@hy-app/ui';
import { deleteShareApi, getUserDailyApi } from '@/api/module/daily';
import { uploadAvatarApi } from '@/api/module/user';
import type { IDailyShare } from '@/api/types';
import { useToolsStore, useUserStore } from '@/store';

definePage({
    style: {
        navigationStyle: 'custom',
    },
});

const toast = useToast();
const message = useMessage();
const toolsStore = useToolsStore();
const userStore = useUserStore();

const PAGE_SIZE = 12;

const shares = ref<IDailyShare[]>([]);
const pageNo = ref(1);
const pages = ref(1);
const total = ref(0);
const loadingMore = ref(false);

const avatarUrl = computed(() => userStore.userInfo?.avatar?.url ?? '');

const coverOf = (share: IDailyShare) => {
    const first = share.files?.[0];
    if (first) return first.url ?? '';
    return share.shareUrl ?? '';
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
        shares.value = reset
            ? (data.records ?? [])
            : shares.value.concat(data.records ?? []);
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
                shares.value = shares.value.filter(
                    item => item.id !== share.id
                );
                total.value = Math.max(0, total.value - 1);
                toast.success('已删除');
            } catch {
                /* 拦截器已提示 */
            }
        },
    });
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

/** 编辑资料 */
const goProfileEdit = () => {
    uni.navigateTo({ url: '/pages/profile-edit/Index' });
};

/** 进入个人主页（同用户详情页，展示资料与日常） */
const goUserDetail = () => {
    const id = userStore.userInfo?.id;
    if (!id) return;
    uni.navigateTo({ url: `/pages/user/Index?id=${id}` });
};

/** 修改密码（独立页面，含强度检测） */
const goPasswordPage = () => {
    uni.navigateTo({ url: '/pages/password/Index' });
};

/** 旅行者地域分布 */
const goRegionMap = () => {
    uni.navigateTo({ url: '/pages/region/Index' });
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
            <hy-empty
                description="登录后可发布与管理你的日常"
                :button="{ text: '去登录', shape: 'circle' }"
                @click="goLogin"
            ></hy-empty>
        </view>

        <!-- 已登录 -->
        <template v-else>
            <!-- 个人信息卡片（点击进入个人主页；头像/编辑按钮 stop 阻断冒泡） -->
            <view class="mine__profile" @tap="goUserDetail">
                <view class="mine__avatar" @tap.stop="changeAvatar">
                    <hy-avatar :src="avatarUrl" size="large"></hy-avatar>
                    <view class="mine__avatar--edit">
                        <hy-icon name="camera" color="#fff" size="12"></hy-icon>
                    </view>
                </view>
                <view class="mine__profile--info">
                    <view class="mine__profile--name-row">
                        <view
                            @tap.stop="goProfileEdit"
                            style="display: flex; gap: 5px"
                        >
                            <text class="mine__profile--name">{{
                                userStore.userInfo?.name ||
                                userStore.userInfo?.userName ||
                                '旅行者'
                            }}</text>
                            <hy-icon name="write" size="18" bold></hy-icon>
                        </view>
                        <role-tag :roles="userStore.userInfo?.roles"></role-tag>
                    </view>
                    <text class="mine__profile--signature">{{
                        userStore.userInfo?.signature ||
                        '这个人很懒，什么都没留下'
                    }}</text>
                    <text class="mine__profile--meta"
                        >账号：{{ userStore.userInfo?.userName }}</text
                    >
                </view>
            </view>

            <!-- 统计 -->
            <view class="mine__stat">
                <text class="mine__stat--num">{{ total }}</text>
                <text class="mine__stat--label">我的日常</text>
            </view>

            <!-- 日记横滑列表（hy-scroll-list：滑到最右自动加载下一页，自带滑动指示器） -->
            <hy-scroll-list
                v-if="shares.length"
                :indicator-active-color="toolsStore.themeColor"
                :indicator="false"
                @scroll-right="loadShares(false)"
            >
                <view class="mine__grid--track">
                    <view
                        v-for="share in shares"
                        :key="share.id"
                        class="mine__grid--item"
                        @tap="goDetail(share)"
                    >
                        <hy-image
                            :src="coverOf(share)"
                            width="100%"
                            height="400rpx"
                            mode="aspectFill"
                            bg-color="#E2E8F0"
                            radius="16"
                        ></hy-image>
                        <!-- 视频标识 -->
                        <view
                            v-if="share.files?.[0]?.fileType === 'video'"
                            class="mine__grid--video-tag"
                        >
                            <hy-icon
                                name="right"
                                color="#fff"
                                size="10"
                            ></hy-icon>
                        </view>
                        <!-- 删除按钮 -->
                        <view
                            class="mine__grid--delete"
                            @tap.stop="removeShare(share)"
                        >
                            <hy-icon
                                name="close"
                                color="#fff"
                                size="10"
                            ></hy-icon>
                        </view>
                        <text class="mine__grid--title">{{
                            share.title || '无标题'
                        }}</text>
                    </view>
                </view>
            </hy-scroll-list>
            <hy-empty
                v-else
                :show="true"
                mode="content"
                description="还没有发布过日常，点下方按钮发布第一条吧"
            ></hy-empty>

            <!-- 加载更多 -->
            <hy-loading
                v-if="loadingMore"
                text="加载中..."
                mode="spinner"
                :color="toolsStore.themeColor"
                text-color="#94A3B8"
                :text-size="11"
                :custom-style="{ padding: '32rpx 0' }"
            ></hy-loading>

            <!-- 设置（hy-card + hy-cell 标准列表） -->
            <hy-card
                :border-radius="14"
                box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                padding="0"
                margin="48rpx 0 0"
            >
                <hy-cell clickable :border="false">
                    <hy-cell-item
                        title="修改密码"
                        :icon="{ name: 'lock', color: '#64748B' }"
                        name="password"
                        @click="goPasswordPage"
                    ></hy-cell-item>
                    <hy-cell-item
                        name="logout"
                        :icon="{ name: 'export', color: '#EF4444' }"
                        @click="handleLogout"
                    >
                        <template #title>
                            <text class="mine__settings--danger">退出登录</text>
                        </template>
                        <!-- 覆盖右箭头：退出登录不展示跳转暗示 -->
                        <template #right-icon></template>
                    </hy-cell-item>
                </hy-cell>
            </hy-card>

            <!-- 浮动发布 -->
            <hy-float-button
                icon="camera"
                position="right-bottom"
                :gap="{ left: 24, right: 24, top: 24, bottom: 24 }"
                bg-color="#F97316"
                icon-color="#ffffff"
                @click="goPublish"
            ></hy-float-button>
        </template>
    </view>
</template>

<style lang="scss" scoped>
.mine {
    padding: 32rpx;
    box-sizing: border-box;
    /* #ifdef H5  */
    height: calc(100vh - 50px);
    /* #endif */
    /* #ifndef H5  */
    height: 100vh;
    /* #endif */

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
            background: rgba($hy-primary, 0.1);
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
        box-shadow: 0 8rpx 40rpx rgba($hy-primary, 0.08);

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
            background: $hy-primary;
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

    /* 横滑轨道（hy-scroll-list 为 virtualHost 组件，外部 class 不生效，样式仅作用于插槽内元素） */
    &__grid {
        &--track {
            /* 内联 flex：宽度随内容撑开，驱动横向滚动 */
            display: inline-flex;
            gap: 16rpx;
        }

        &--item {
            position: relative;
            width: 280rpx;
            flex-shrink: 0;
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

    /* 退出登录红字（#title 插槽内容，编译在本组件作用域） */
    &__settings--danger {
        font-size: 28rpx;
        color: #ef4444;
    }
}
</style>
