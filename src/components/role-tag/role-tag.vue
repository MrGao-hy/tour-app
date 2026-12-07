<script setup lang="ts">
import { computed } from 'vue';
import type { IRole } from '@/api/types';
import { useToolsStore } from '@/store';

const toolsStore = useToolsStore();

/**
 * 用户角色标签（hy-tag 封装，easycom 自动注册）
 * 多角色时按权限优先级只展示最高角色：
 * 超级管理员=贵族黑金（黑字+香槟金底） / 管理员=贵族金 / VIP=红 / 普通=天空蓝(主色)
 * 金系徽章取自 ui-ux-pro-max Trust&Authority 规范（gold badge），黑金为最高等级
 */
interface IProps {
    /** 角色列表（后端 IRole[]，或通讯录接口的 value 字符串数组） */
    roles?: (IRole | string)[];
}

const props = withDefaults(defineProps<IProps>(), {
    roles: () => [],
});

/** 角色视觉与权限优先级（priority 越大越优先展示） */
interface IRoleView {
    priority: number;
    /** 文字色 */
    color: string;
    /** 显式底色（缺省走 hy-tag plain-fill 按 color 混白；需传入时因组件内会被覆盖，经 customStyle 注入） */
    bgColor?: string;
}

const ROLE_VIEWS: Record<string, IRoleView> = {
    superadmin: {
        priority: 4,
        color: '#262626',
        bgColor: 'rgba(212, 175, 55, 0.25)',
    },
    admin: { priority: 3, color: '#A16207', bgColor: 'rgba(212, 175, 55, 0.15)' },
    manager: { priority: 3, color: '#A16207', bgColor: 'rgba(212, 175, 55, 0.15)' },
    vip: { priority: 2, color: '#EF4444' },
    normal: { priority: 1, color: toolsStore.themeColor },
};

/** value 归一化：小写去分隔符，super_admin / super-admin / SuperAdmin 均命中 */
const keyOf = (role: IRole | string) =>
    (typeof role === 'string' ? role : role.value || '')
        .toLowerCase()
        .replace(/[\s_-]/g, '');

/** 字符串角色的兜底中文标签（通讯录接口只返回 value 列表，无 label） */
const STRING_ROLE_LABELS: Record<string, string> = {
    superadmin: '超级管理员',
    admin: '管理员',
    manager: '管理员',
    vip: 'VIP',
    normal: '普通用户',
};

/** 权限最高的角色（同级取先返回的），无角色返回 null 不渲染 */
const topRoleView = computed(() => {
    let best: { label: string; view: IRoleView } | null = null;
    for (const role of props.roles) {
        const key = keyOf(role);
        const view = ROLE_VIEWS[key] ?? ROLE_VIEWS.normal;
        const label =
            typeof role === 'string'
                ? STRING_ROLE_LABELS[key] ?? role
                : role.label;
        if (!best || view.priority > best.view.priority) {
            best = { label, view };
        }
    }
    return best;
});
</script>

<template>
    <view v-if="topRoleView" class="role-tag">
        <hy-tag
            :label="topRoleView.label"
            shape="circle"
            size="small"
            plain
            plain-fill
            :border="false"
            :color="topRoleView.view.color"
            :custom-style="
                topRoleView.view.bgColor
                    ? { background: topRoleView.view.bgColor }
                    : undefined
            "
        ></hy-tag>
    </view>
</template>

<style lang="scss" scoped>
.role-tag {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 8rpx;
}
</style>
