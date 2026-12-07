<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { ILetterUser, IUserLetterGroup } from '@/api/module/user';
import { useToolsStore } from '@/store';

/**
 * 通讯录索引列表：hy-index-bar 接管滚动，右侧字母锚点 + 分组卡片 + 底部总数
 * 分组映射/关键词过滤由页面完成后传入，组件负责锚点定位与行内展示
 */
interface IProps {
    /** 页面分组序列：# 已映射「其他」、已按关键词过滤 */
    groups: IUserLetterGroup[];
    /** 底部总数文案 */
    totalText?: string;
    /** 是否展示底部总数 */
    showTotal?: boolean;
}

const props = withDefaults(defineProps<IProps>(), {
    totalText: '',
    showTotal: false,
});

const emit = defineEmits<{
    (e: 'item', id: string | number): void;
}>();

const toolsStore = useToolsStore();

/** 当前激活的索引，由 hy-index-bar 在滚动/点击时自动同步 */
const activeIndex = ref('');

/** 展示名称：服务端已按「真实姓名优先、用户名兜底」解析，此处仅兜底空值 */
const displayNameOf = (user: ILetterUser) => user.name || '旅行者';

const avatarOf = (user: ILetterUser) => user.avatar?.url ?? '';

/** 签名过长截断，避免撑破列表行 */
const signatureOf = (user: ILetterUser) => {
    const text = user.signature || '这个人很懒，什么都没留下';
    return text.length > 30 ? `${text.slice(0, 30)}…` : text;
};

/** 分组字母序列：驱动 index-bar 的 index-list 与重建 key。
 * 过滤后锚点卸载重挂载会被组件追加到注册表末尾，右侧默认顺序取注册序而非字母序，必须显式接管 */
const groupKeys = computed(() => props.groups.map(group => group.letter));

/** 分组序列变化时重置激活索引：key 重建后 v-model 为空，组件会自动激活首组，避免残留旧高亮 */
watch(groupKeys, () => {
    activeIndex.value = '';
});

/** 行点击转发（hy-cell-item click 载荷为 name，string | number） */
const onItem = (id: string | number) => {
    emit('item', id);
};
</script>

<template>
    <view class="user-index-list">
        <!-- index-list 显式接管右侧字母顺序，key 随分组序列重建以归位内部注册表，滚动吸顶并同步索引 -->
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
                class="user-index-list__group"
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
                            @click="onItem"
                        >
                            <template #icon>
                                <hy-avatar
                                    :src="avatarOf(user)"
                                    :size="40"
                                ></hy-avatar>
                            </template>
                            <template #title>
                                <view class="user-index-list__name-row">
                                    <text class="user-index-list__name">{{
                                        displayNameOf(user)
                                    }}</text>
                                    <role-tag :roles="user.roles"></role-tag>
                                </view>
                            </template>
                        </hy-cell-item>
                    </hy-cell>
                </hy-card>
            </view>

            <!-- 底部总数（分割线文案一体，未登录且无搜索时不展示；配色与 user 页 divider 规范一致） -->
            <hy-divider
                v-if="showTotal"
                :text="totalText"
                line-color="#E2E8F0"
            ></hy-divider>
        </hy-index-bar>
    </view>
</template>

<style lang="scss" scoped>
.user-index-list {
    height: 100%;
    /* 允许 flex 压缩，索引栏内部 scroll-view 才能正确滚动 */
    min-height: 0;
    box-sizing: border-box;

    /* 索引提示气泡跟随主题色（组件 scss 全量走 CSS 变量 token，根节点覆盖即可生效） */
    --hy-index-bar-toast-background: var(--hy-theme-color);

    /* 侧边索引栏：白色胶囊悬浮容器（组件 styleIsolation 为 shared，父级样式可穿透） */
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
