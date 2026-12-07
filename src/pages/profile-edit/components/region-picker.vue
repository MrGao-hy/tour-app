<script setup lang="ts">
import { computed, ref } from 'vue';
import { useToast } from '@hy-app/ui';

/**
 * 省市区级联选择：触发行 + hy-cascader 弹层
 * 数据来自 china-division 官方行政区划包（jsdelivr 优先，unpkg 兜底），本地缓存避免重复拉取
 * 省/市/县区通过 v-model:province / city / counties 与表单双向同步
 */
const province = defineModel<string>('province', { default: '' });
const city = defineModel<string>('city', { default: '' });
const counties = defineModel<string>('counties', { default: '' });

const toast = useToast();

/** 省市区数据：china-division 官方行政区划包（jsdelivr 优先，unpkg 兼底） */
const REGION_SOURCES = [
    'https://cdn.jsdelivr.net/npm/china-division@2.7.0/dist/pca-code.json',
    'https://unpkg.com/china-division@2.7.0/dist/pca-code.json',
];
const REGION_CACHE_KEY = 'region-pca-v1';

type RegionOption = { label: string; value: string; children?: RegionOption[] };

const showRegionPicker = ref(false);
const regionLoading = ref(false);
const regionOptions = ref<RegionOption[]>([]);

/** hy-cascader v-model 结构：value/label 存名称，与 options 一致，用于打开时回显定位 */
const regionValue = ref<{ value: string[]; label: string[] }>({
    value: [],
    label: [],
});

/** 所在地展示文本 */
const regionText = computed(() =>
    [province.value, city.value, counties.value].filter(Boolean).join(' ')
);

/** 打开选择器前，把表单已有值写入 v-model，实现回显定位（缺市/区的旧数据自动停在上一级） */
const syncRegionValue = () => {
    const names = [province.value, city.value, counties.value].filter(Boolean);
    regionValue.value = { value: names, label: names };
};

/** 拉取省市区树：优先内存/本地缓存，均无则请求远程 JSON */
const ensureRegionOptions = async () => {
    if (regionOptions.value.length) {
        syncRegionValue();
        showRegionPicker.value = true;
        return;
    }
    const cached = uni.getStorageSync(REGION_CACHE_KEY) as
        | RegionOption[]
        | null;
    if (cached && cached.length) {
        regionOptions.value = cached;
        syncRegionValue();
        showRegionPicker.value = true;
        return;
    }
    regionLoading.value = true;
    try {
        const tree = await fetchRegionTree();
        regionOptions.value = tree;
        try {
            uni.setStorageSync(REGION_CACHE_KEY, tree);
        } catch {
            /* 缓存超限不影响本次使用 */
        }
        syncRegionValue();
        showRegionPicker.value = true;
    } catch {
        toast.warning('行政区划数据加载失败，请检查网络');
    } finally {
        regionLoading.value = false;
    }
};

const fetchRegionTree = () =>
    new Promise<RegionOption[]>((resolve, reject) => {
        const trySource = (index: number) => {
            if (index >= REGION_SOURCES.length) {
                reject(new Error('all sources failed'));
                return;
            }
            uni.request({
                url: REGION_SOURCES[index],
                method: 'GET',
                timeout: 10000,
                success: res => {
                    const data = res.data as {
                        name: string;
                        children?: { name: string }[];
                    }[];
                    if (!Array.isArray(data) || !data.length) {
                        trySource(index + 1);
                        return;
                    }
                    // 映射为级联结构：value 存名称，表单直接落库
                    const mapTree = (
                        nodes: {
                            name: string;
                            children?: { name: string }[];
                        }[]
                    ): RegionOption[] =>
                        nodes.map(node => ({
                            label: node.name,
                            value: node.name,
                            ...(node.children
                                ? { children: mapTree(node.children) }
                                : {}),
                        }));
                    resolve(mapTree(data));
                },
                fail: () => trySource(index + 1),
            });
        };
        trySource(0);
    });

/** 级联确认：拆分省/市/县区，并同步 v-model 供下次打开定位 */
const onRegionConfirm = (payload: {
    value: (string | number)[];
    label: string[];
}) => {
    const [p = '', c = '', d = ''] = payload.label;
    province.value = p;
    city.value = c;
    counties.value = d;
    // options 的 value 恒为名称字符串，组件通用类型为 string | number，此处收窄
    regionValue.value = {
        value: payload.value as string[],
        label: payload.label,
    };
};
</script>

<template>
    <view class="region-picker" @tap="ensureRegionOptions">
        <text
            class="region-picker__value"
            :class="{
                'region-picker__value--placeholder': !province,
            }"
        >
            {{ regionText || '请选择省 / 市 / 县区' }}
        </text>
        <hy-icon
            :name="regionLoading ? 'loading' : 'arrow-down'"
            color="#94A3B8"
            size="14"
            :is-rotate="regionLoading"
        ></hy-icon>
    </view>
    <hy-cascader
        v-model="regionValue"
        v-model:show="showRegionPicker"
        :options="regionOptions"
        title="选择所在地"
        @confirm="onRegionConfirm"
    ></hy-cascader>
</template>

<style lang="scss" scoped>
.region-picker {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20rpx 24rpx;
    font-size: 28rpx;
    color: #0c4a6e;
    background: $hy-background;
    border-radius: 16rpx;

    &:active {
        background: #bae6fd;
    }

    &__value--placeholder {
        color: #94a3b8;
    }
}
</style>
