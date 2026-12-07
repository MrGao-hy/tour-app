<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { getUserListLetterApi } from '@/api/module/user';
import type { ILetterUser, IUserLetterGroup } from '@/api/module/user';
import { useToolsStore, useUserStore } from '@/store';
import UserIndexList from './components/user-index-list.vue';

/** 无法识别首字母（空名/数字/emoji 开头）时的展示分组名：服务端归入 #，但 # 会破坏 H5 端锚点 id 的选择器查询，映射为「其他」 */
const OTHER_KEY = '其他';

definePage({
    style: {
        navigationStyle: 'custom',
    },
});

const toolsStore = useToolsStore();
const userStore = useUserStore();

/** 服务端通讯录分组：letter 字母升序、# 组末尾、组内按姓名拼音序 */
const letterGroups = ref<IUserLetterGroup[]>([]);
const firstLoading = ref(true);

const emptyText = computed(() => {
    if (keyword.value.trim()) return '未找到相关旅行者，换个关键词试试';
    return userStore.isLogin
        ? '还没有旅行者加入，快去分享第一条日常吧'
        : '登录后查看全部旅行者';
});

/** 搜索关键词：按显示名模糊过滤 */
const keyword = ref('');

/** 展示名称：服务端已按「真实姓名优先、用户名兜底」解析，此处仅兜底空值（列表行内展示的同名函数在 user-index-list 内） */
const displayNameOf = (user: ILetterUser) => user.name || '旅行者';

/** 页面分组序列：# 组映射为「其他」（保锚点定位），再应用关键词过滤（空组移除，字母序沿用服务端） */
const groups = computed<IUserLetterGroup[]>(() => {
    const mapped = letterGroups.value.map(group =>
        group.letter === '#' ? { ...group, letter: OTHER_KEY } : group
    );
    const kw = keyword.value.trim().toLowerCase();
    if (!kw) return mapped;
    return mapped
        .map(group => ({
            ...group,
            users: group.users.filter(user =>
                displayNameOf(user).toLowerCase().includes(kw)
            ),
        }))
        .filter(group => group.users.length);
});

/** 用户总数：新接口无独立 total 字段，按分组人数求和 */
const total = computed(() =>
    letterGroups.value.reduce((sum, group) => sum + group.users.length, 0)
);

/** 底部总数文案：搜索时展示命中数量 */
const totalText = computed(() => {
    if (keyword.value.trim()) {
        const count = groups.value.reduce(
            (sum, group) => sum + group.users.length,
            0
        );
        return `共找到 ${count} 位旅行者`;
    }
    return `${total.value} 位旅行者已加入`;
});

/** 底部总数显隐：有数据或搜索中（未登录且无搜索时不展示） */
const showTotal = computed(() => total.value > 0 || !!keyword.value);

/** 加载通讯录分组（服务端按姓氏拼音首字母分组，含特殊姓氏多音字读音修正） */
const loadGroups = async () => {
    firstLoading.value = true;
    try {
        letterGroups.value = await getUserListLetterApi();
    } catch {
        /* 拦截器已提示 */
    } finally {
        firstLoading.value = false;
    }
};

/** tabBar 页：每次展示时刷新，保证新注册用户可见；未登录清空列表 */
onMounted(() => {
    if (userStore.isLogin) {
        loadGroups();
    } else {
        letterGroups.value = [];
        firstLoading.value = false;
    }
});

/** 进入用户主页（hy-cell-item click 载荷为 name，string | number） */
const goUser = (id: string | number) => {
    uni.navigateTo({ url: `/pages/user/Index?id=${id}` });
};

/** 旅行者地域分布 */
const goRegionMap = () => {
    uni.navigateTo({ url: '/pages/region/Index' });
};

/** 空态点击：未登录时引导去登录 */
const onEmptyClick = () => {
    if (!userStore.isLogin) {
        uni.navigateTo({ url: '/pages/login/Index' });
    }
};
</script>

<template>
    <view class="users">
        <!-- 顶部（搜索过滤 + 分布地图入口） -->
        <view class="users__top">
            <hy-search
                v-model="keyword"
                :show-action="false"
                placeholder="搜索旅行者"
            ></hy-search>
            <hy-tag
                label="分布地图"
                shape="circle"
                plain
                plain-fill
                :border="false"
                :color="toolsStore.themeColor"
                :icon="{ name: 'location' }"
                @click="goRegionMap"
            ></hy-tag>
        </view>

        <!-- 首屏加载 -->
        <view v-if="firstLoading" class="users__loading">
            <hy-loading
                text="加载中..."
                mode="spinner"
                :color="toolsStore.themeColor"
                direction="column"
            ></hy-loading>
        </view>

        <!-- 用户列表（锚点定位/滚动吸顶/索引穿透样式在 user-index-list 内处理） -->
        <view v-else-if="groups.length" class="users__body">
            <user-index-list
                :groups="groups"
                :total-text="totalText"
                :show-total="showTotal"
                @item="goUser"
            ></user-index-list>
        </view>

        <!-- 空状态（未登录带去登录按钮） -->
        <hy-empty
            v-else
            :show="true"
            mode="content"
            :description="emptyText"
            :button="
                userStore.isLogin
                    ? undefined
                    : { text: '去登录', shape: 'circle' }
            "
            @click="onEmptyClick"
        ></hy-empty>
    </view>
</template>

<style lang="scss" scoped>
.users {
    /* 固定视口高度，滚动交给 hy-index-bar 内部 scroll-view（H5 扣除底部 tabBar 占位） */
    display: flex;
    flex-direction: column;
    /* #ifdef H5  */
    height: calc(100vh - 50px);
    /* #endif */
    /* #ifndef H5  */
    height: 100vh;
    /* #endif */

    padding: 0 32rpx;
    box-sizing: border-box;

    &__top {
        display: flex;
        align-items: center;
        gap: 16rpx;
        padding: 16rpx 0;
    }

    &__body {
        flex: 1;
        /* 允许 flex 压缩，索引栏内部 scroll-view 才能正确滚动 */
        min-height: 0;
    }

    &__loading {
        display: flex;
        align-items: center;
        justify-content: center;
        padding-top: 200rpx;
    }
}
</style>
