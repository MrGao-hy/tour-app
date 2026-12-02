<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { getAllUsersApi } from '@/api/module/user';
import type { IUser } from '@/api/types';
import { useToolsStore, useUserStore } from '@/store';

/** 无法识别首字母（数字/符号开头）时的分组名；不用 # 是因其会破坏 H5 端锚点 id 的选择器查询 */
const OTHER_KEY = '其他';

definePage({
    style: {
        navigationStyle: 'custom',
    },
});

const toolsStore = useToolsStore();
const userStore = useUserStore();

const users = ref<IUser[]>([]);
const total = ref(0);
const firstLoading = ref(true);
/** 当前激活的索引，由 hy-index-bar 在滚动/点击时自动同步 */
const activeIndex = ref('');

/** 按首字母分组的用户集合 */
interface IUserGroup {
    letter: string;
    users: IUser[];
}

const emptyText = computed(() => {
    if (keyword.value.trim()) return '未找到相关旅行者，换个关键词试试';
    return userStore.isLogin
        ? '还没有旅行者加入，快去分享第一条日常吧'
        : '登录后查看全部旅行者';
});

/** 搜索关键词：按显示名模糊过滤 */
const keyword = ref('');

const avatarOf = (user: IUser) => user.avatar?.url ?? '';

const displayNameOf = (user: IUser) => user.name || user.userName || '旅行者';

/** 签名过长截断，避免撑破列表行 */
const signatureOf = (user: IUser) => {
    const text = user.signature || '这个人很懒，什么都没留下';
    return text.length > 30 ? `${text.slice(0, 30)}…` : text;
};

/** 按关键词过滤后的用户集合（匹配显示名，忽略大小写） */
const filteredUsers = computed(() => {
    const kw = keyword.value.trim().toLowerCase();
    if (!kw) return users.value;
    return users.value.filter(user =>
        displayNameOf(user).toLowerCase().includes(kw)
    );
});

/** 底部总数文案：搜索时展示命中数量 */
const totalText = computed(() =>
    keyword.value.trim()
        ? `共找到 ${filteredUsers.value.length} 位旅行者`
        : `${total.value} 位旅行者已加入`
);

/** 拼音分界字：每组拼音的起始代表字，与汉字按 zh 拼音序 localeCompare 对比定位首字母 */
const PINYIN_BOUNDS: [string, string][] = [
    ['A', '阿'],
    ['B', '芭'],
    ['C', '擦'],
    ['D', '搭'],
    ['E', '蛾'],
    ['F', '发'],
    ['G', '噶'],
    ['H', '哈'],
    ['J', '击'],
    ['K', '喀'],
    ['L', '垃'],
    ['M', '妈'],
    ['N', '拿'],
    ['O', '哦'],
    ['P', '啪'],
    ['Q', '七'],
    ['R', '然'],
    ['S', '撒'],
    ['T', '塌'],
    ['W', '挖'],
    ['X', '昔'],
    ['Y', '压'],
    ['Z', '匝'],
];

/** 取显示名首字母：英文直接大写，汉字与分界字逐组对比，其余归入"其他" */
const firstLetterOf = (name: string) => {
    const char = (name || '').trim().charAt(0);
    if (!char) return OTHER_KEY;
    const upper = char.toUpperCase();
    if (/[A-Z]/.test(upper)) return upper;
    if (/[\u4e00-\u9fa5]/.test(char)) {
        let letter = OTHER_KEY;
        for (const [key, bound] of PINYIN_BOUNDS) {
            if (char.localeCompare(bound, 'zh-CN-u-co-pinyin') >= 0) {
                letter = key;
            } else {
                break;
            }
        }
        return letter;
    }
    return OTHER_KEY;
};

/** 过滤后的用户按首字母分组：A→Z 字母序，组内按名称拼音序，无法识别的"其他"组置于末尾 */
const groups = computed<IUserGroup[]>(() => {
    const map = new Map<string, IUser[]>();
    for (const user of filteredUsers.value) {
        const letter = firstLetterOf(displayNameOf(user));
        const bucket = map.get(letter);
        if (bucket) {
            bucket.push(user);
        } else {
            map.set(letter, [user]);
        }
    }
    const byName = (a: IUser, b: IUser) =>
        displayNameOf(a).localeCompare(displayNameOf(b), 'zh-CN-u-co-pinyin');
    return [...map.entries()]
        .sort(([a], [b]) => {
            if (a === OTHER_KEY) return 1;
            if (b === OTHER_KEY) return -1;
            return a.localeCompare(b);
        })
        .map(([letter, list]) => ({ letter, users: list.sort(byName) }));
});

/** 分组字母序列：驱动 index-bar 的 index-list 与重建 key。
 * 过滤后锚点卸载重挂载会被组件追加到注册表末尾，右侧默认顺序取注册序而非字母序，必须显式接管 */
const groupKeys = computed(() => groups.value.map((group) => group.letter));

/** 分组序列变化时重置激活索引：key 重建后 v-model 为空，组件会自动激活首组，避免残留旧高亮 */
watch(groupKeys, () => {
    activeIndex.value = '';
});

/** 加载全部用户（循环翻页取完，用于本地按首字母分组） */
const loadUsers = async () => {
    firstLoading.value = true;
    try {
        const result = await getAllUsersApi();
        users.value = result.users;
        total.value = result.total;
    } catch {
        /* 拦截器已提示 */
    } finally {
        firstLoading.value = false;
    }
};

/** tabBar 页：每次展示时刷新，保证新注册用户可见；未登录清空列表 */
onShow(() => {
    if (userStore.isLogin) {
        loadUsers();
    } else {
        users.value = [];
        total.value = 0;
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

        <!-- 用户列表（hy-index-bar 接管滚动；index-list 显式接管右侧字母顺序，key 随分组序列重建以归位内部注册表，滚动吸顶并同步索引） -->
        <view v-else-if="groups.length" class="users__body">
            <hy-index-bar
                v-model="activeIndex"
                :key="groupKeys.join(',')"
                :index-list="groupKeys"
                :width="24"
                :index-size="11"
                index-color="#94A3B8"
                active-index-color="#FFFFFF"
                :active-index-bg-color="toolsStore.themeColor"
            >
                <view
                    v-for="group in groups"
                    :key="group.letter"
                    class="users__group"
                >
                    <hy-index-anchor :index="group.letter"></hy-index-anchor>
                    <hy-card
                        :border-radius="14"
                        box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                        padding="0"
                        margin="8rpx 0 24rpx"
                    >
                        <hy-cell clickable :is-right-icon="false">
                            <hy-cell-item
                                v-for="user in group.users"
                                :key="user.id"
                                :sub="signatureOf(user)"
                                :name="user.id"
                                @click="goUser"
                            >
                                <template #icon>
                                    <hy-avatar
                                        :src="avatarOf(user)"
                                        :size="40"
                                    ></hy-avatar>
                                </template>
                                <template #title>
                                    <view class="users__name-row">
                                        <text class="users__name">{{
                                            displayNameOf(user)
                                        }}</text>
                                        <role-tag
                                            :roles="user.roles"
                                        ></role-tag>
                                    </view>
                                </template>
                            </hy-cell-item>
                        </hy-cell>
                    </hy-card>
                </view>

                <!-- 底部总数（分割线文案一体，未登录且无搜索时不展示；配色与 user 页 divider 规范一致） -->
                <hy-divider
                    v-if="total || keyword"
                    :text="totalText"
                    line-color="#E2E8F0"
                ></hy-divider>
            </hy-index-bar>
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

    /* 索引提示气泡跟随主题色（组件 scss 全量走 CSS 变量 token，页面覆盖即可生效） */
    --hy-index-bar-toast-background: var(--hy-theme-color);

    /* 侧边索引栏：白色胶囊悬浮容器（组件 styleIsolation 为 shared，页面样式可穿透） */
    :deep(.hy-index-bar__index--list) {
        padding: 12rpx 6rpx;
        background: rgba(255, 255, 255, 0.85);
        border-radius: 32rpx;
        box-shadow: 0 4rpx 20rpx rgb(14 165 233 / 0.14);
        z-index: 999999;
    }

    /* 字母行距拉开，触控热区更舒适 */
    :deep(.hy-index-bar__index--list__item) {
        margin: 6rpx 0;
    }

    /* 激活圆点浮起阴影，与白字蓝底配合 */
    :deep(.hy-index-bar__index--list__item.is-active) {
        box-shadow: 0 2rpx 12rpx rgba($hy-primary, 0.45);
    }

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

    &__name-row {
        display: flex;
        align-items: center;
        gap: 12rpx;
    }

    &__name {
        font-size: 28rpx;
        font-weight: 600;
        color: #0c4a6e;
    }
}
</style>
