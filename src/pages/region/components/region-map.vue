<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import * as echarts from 'echarts/core';
import { MapChart } from 'echarts/charts';
import { TooltipComponent, VisualMapComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import UniEcharts from 'uni-echarts';
import { provideEcharts } from 'uni-echarts/shared';
import { useToolsStore } from '@/store';
import {
    groupUsersByCity,
    groupUsersByField,
    provinceShortName,
    type IProvinceStat,
} from '@/utils/region';

/** uni-echarts 按需注册：地图 + 提示框 + 热力图例 + Canvas 渲染器 */
echarts.use([MapChart, TooltipComponent, VisualMapComponent, CanvasRenderer]);
/** 组件级 provide：uni-echarts 组件由此获取 echarts 实例 */
provideEcharts(echarts);

/**
 * 中国地图卡片：uni-echarts 跨端渲染，全国 → 省 → 市逐级下钻
 * GeoJSON 多级兜底加载（本地静态/同源反代/DataV）+ 缓存 + 滚轮缩放桥接
 * 市级点击区县通过 county-tap 交给页面打开旅行者弹层
 */
interface IProps {
    /** 全国省份统计数据（全国层着色数据源，按人数倒序） */
    provinces: IProvinceStat[];
}

const props = withDefaults(defineProps<IProps>(), {
    provinces: () => [],
});

const emit = defineEmits<{
    (e: 'county-tap', city: IProvinceStat): void;
}>();

const toolsStore = useToolsStore();

/** 地图渲染态：geoLoading 加载 GeoJSON（全国/下钻共用）/ mapFailed 全国加载失败可重试 */
const geoLoading = ref(false);
const mapFailed = ref(false);

/** 地图层级：china 全国分布 / province 省级（市着色）/ city 市级（区县着色） */
const mapLevel = ref<'china' | 'province' | 'city'>('china');
/** 下钻态：省级层级时的省份、市级层级时的城市 */
const drilledProvince = ref<IProvinceStat | null>(null);
const drilledCity = ref<IProvinceStat | null>(null);
/** 已注册 echarts 地图名（逐级下钻后 buildMapOption 直接取用） */
const provinceMapName = ref('');
const cityMapName = ref('');
/** 当前缩放倍率（按钮缩放走重建 option；层级切换重置为基准值） */
const mapZoom = ref(1.15);

/** uni-echarts 组件实例（expose 的 chart/root），供滚轮事件自行桥接 */
interface IUniEchartsInstance {
    chart?: {
        isDisposed?: () => boolean;
        getZr: () => {
            handler: {
                dispatch: (
                    type: string,
                    event: Record<string, unknown>
                ) => void;
            };
        };
    };
    root?: { $el?: HTMLElement } | null;
}
const chartRef = ref<IUniEchartsInstance | null>(null);

/** DataV GeoJSON 兜底源（官方维护，省/市名全称与用户 province、city 字段一致） */
const GEO_JSON_BASE = 'https://geo.datav.aliyun.com/areas_v3/bound';
/** 本地静态 GeoJSON（src/static/geo，随站点部署；H5 同源加载不依赖外网） */
const LOCAL_GEO_BASE = `${import.meta.env.BASE_URL}static/geo`;
/** 同源反代 DataV 源（dev 走 vite proxy，生产走 nginx /geo-api/；未本地化的市县级走此层） */
const PROXY_GEO_BASE = '/geo-api';
/** GeoJSON storage 缓存 key 前缀（市级远程加载成功后缓存，命中免重复拉取） */
const GEO_CACHE_PREFIX = 'region-geo-v1-';
const MAP_REGISTER_NAME = 'china';
let geoRegistered = false;
/** 已注册地图名缓存（省级 GeoJSON 只拉一次） */
const registeredMaps = new Set<string>();
/** 全国/省级 GeoJSON 要素缓存（名称 → adcode 映射，供逐级下钻） */
let chinaGeoFeatures: IGeoJsonFeature[] = [];
let provinceGeoFeatures: IGeoJsonFeature[] = [];

/** DataV GeoJSON 要素（properties.name 全称、properties.adcode 行政区划码） */
interface IGeoJsonFeature {
    properties?: { name?: string; adcode?: number | string };
}

/** 地图配置：GeoJSON 注册完成后赋值，驱动 uni-echarts 渲染 */
const mapOption = ref<Record<string, unknown> | undefined>(undefined);

/** 全国层 visualMap 上限（最大的省人数） */
const topProvinceCount = computed(() => props.provinces[0]?.count ?? 1);

/** 面包屑当前层级名（省用简称，市名无「省」后缀不受影响） */
const currentLevelName = computed(() => {
    if (mapLevel.value === 'china') return '全国';
    if (mapLevel.value === 'province')
        return drilledProvince.value
            ? provinceShortName(drilledProvince.value.name)
            : '全国';
    return drilledCity.value?.name ?? '';
});

/** 请求 GeoJSON（校验 HTTP 状态与 features 结构，拦截网关错误页/XML） */
const requestGeoJson = (url: string) =>
    new Promise<object>((resolve, reject) => {
        uni.request({
            url,
            method: 'GET',
            timeout: 15000,
            success: res => {
                if (res.statusCode !== 200) {
                    reject(new Error(`geojson http ${res.statusCode}`));
                    return;
                }
                const data = res.data as { features?: unknown[] } | undefined;
                if (data && Array.isArray(data.features)) resolve(data);
                else reject(new Error('invalid geojson'));
            },
            fail: () => reject(new Error('geojson load failed')),
        });
    });

/** 拉取 GeoJSON 多级兜底：
 *  H5：本地静态 → 同源反代 /geo-api → DataV 直连；
 *  非 H5：同源反代（域名已在小程序后台白名单）→ DataV 直连。
 *  任一来源成功后写入 storage 缓存，下次命中零网络请求 */
const fetchGeoJson = (adcode: number | string): Promise<object> => {
    const cacheKey = `${GEO_CACHE_PREFIX}${adcode}`;
    const cached = uni.getStorageSync(cacheKey);
    if (cached) return Promise.resolve(cached);
    let data: Promise<object>;
    // #ifdef H5
    data = requestGeoJson(`${LOCAL_GEO_BASE}/${adcode}_full.json`)
        .catch(() => requestGeoJson(`${PROXY_GEO_BASE}/${adcode}_full.json`))
        .catch(() => requestGeoJson(`${GEO_JSON_BASE}/${adcode}_full.json`));
    // #endif
    // #ifndef H5
    data = requestGeoJson(`${PROXY_GEO_BASE}/${adcode}_full.json`).catch(() =>
        requestGeoJson(`${GEO_JSON_BASE}/${adcode}_full.json`)
    );
    // #endif
    return data.then(res => {
        try {
            uni.setStorageSync(cacheKey, res);
        } catch {
            /* storage 容量超限/受限时放弃缓存 */
        }
        return res;
    });
};

/** 拉取并注册全国地图 GeoJSON（本地源优先、DataV 兜底，失败可重试） */
const ensureGeoJson = async () => {
    if (geoRegistered) return;
    geoLoading.value = true;
    try {
        const data = await fetchGeoJson(100000);
        echarts.registerMap(MAP_REGISTER_NAME, data as never);
        chinaGeoFeatures =
            (data as { features?: IGeoJsonFeature[] }).features ?? [];
        geoRegistered = true;
    } catch (err) {
        mapFailed.value = true;
        throw err;
    } finally {
        geoLoading.value = false;
    }
};

/** 从 GeoJSON 要素缓存查 adcode */
const findAdcode = (features: IGeoJsonFeature[], name: string) =>
    features.find(f => f.properties?.name === name)?.properties?.adcode;

/** 拉取并注册下钻地图（同 adcode 只拉一次），返回地图名与首次拉取的要素 */
const registerDrillMap = async (adcode: number | string) => {
    const mapName = `${MAP_REGISTER_NAME}_${adcode}`;
    if (registeredMaps.has(mapName)) return { mapName, features: null };
    geoLoading.value = true;
    try {
        const data = await fetchGeoJson(adcode);
        echarts.registerMap(mapName, data as never);
        registeredMaps.add(mapName);
        return {
            mapName,
            features: (data as { features?: IGeoJsonFeature[] }).features ?? [],
        };
    } catch {
        uni.showToast({ title: '下级地图加载失败', icon: 'none' });
        return { mapName: '', features: null };
    } finally {
        geoLoading.value = false;
    }
};

/** 下钻到省级地图（市着色），并缓存市级 adcode 数据源 */
const drillToProvince = async (province: IProvinceStat) => {
    const adcode = findAdcode(chinaGeoFeatures, province.name);
    if (!adcode) return;
    const { mapName, features } = await registerDrillMap(adcode);
    if (!mapName) return;
    if (features?.length) provinceGeoFeatures = features;
    drilledProvince.value = province;
    drilledCity.value = null;
    provinceMapName.value = mapName;
    mapLevel.value = 'province';
    mapZoom.value = baseZoom();
    buildMapOption();
};

/** 下钻到市级地图（区县着色）；市无用户数据时展示空着色 */
const drillToCity = async (cityName: string) => {
    if (!drilledProvince.value) return;
    const adcode = findAdcode(provinceGeoFeatures, cityName);
    if (!adcode) return;
    const { mapName } = await registerDrillMap(adcode);
    if (!mapName) return;
    const cityStat = groupUsersByCity(drilledProvince.value).find(
        c => c.name === cityName
    ) ?? { name: cityName, count: 0, users: [] };
    drilledCity.value = cityStat;
    cityMapName.value = mapName;
    mapLevel.value = 'city';
    mapZoom.value = baseZoom();
    buildMapOption();
};

/** 面包屑返回指定层级 */
const backToLevel = (level: 'china' | 'province') => {
    mapLevel.value = level;
    if (level === 'china') {
        drilledProvince.value = null;
        drilledCity.value = null;
    } else {
        drilledCity.value = null;
    }
    mapZoom.value = baseZoom();
    buildMapOption();
};

/** 构建地图配置：全国按省份 / 省级按城市 / 市级按区县着色，roam 支持拖拽缩放 */
const buildMapOption = () => {
    if (!props.provinces.length) return;
    const isProvince = mapLevel.value === 'province' && drilledProvince.value;
    const isCity = mapLevel.value === 'city' && drilledCity.value;
    const groups = isCity
        ? groupUsersByField(drilledCity.value!.users, 'counties')
        : isProvince
          ? groupUsersByCity(drilledProvince.value!)
          : [];
    const max =
        isCity || isProvince
            ? (groups[0]?.count ?? 1)
            : Math.max(topProvinceCount.value, 1);
    mapOption.value = {
        tooltip: {
            trigger: 'item',
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
            borderWidth: 0,
            textStyle: { color: '#fff', fontSize: 12 },
            formatter: (params: { name?: string; value?: number }) =>
                `${params.name ?? ''} · ${params.value ?? 0} 位旅行者`,
        },
        visualMap: {
            min: 0,
            max,
            left: 20,
            bottom: 16,
            orient: 'vertical',
            itemWidth: 14,
            itemHeight: isCity ? 80 : 110,
            text: [`${max} 人`, '0 人'],
            textStyle: { color: '#64748B', fontSize: 10 },
            inRange: {
                color: [
                    '#BAE6FD',
                    '#7DD3FC',
                    '#38BDF8',
                    toolsStore.themeColor,
                    '#0284C7',
                ],
            },
        },
        series: [
            {
                type: 'map',
                map: isCity
                    ? cityMapName.value
                    : isProvince
                      ? provinceMapName.value
                      : MAP_REGISTER_NAME,
                roam: true,
                zoom: mapZoom.value,
                scaleLimit: { min: 0.8, max: 6 },
                itemStyle: {
                    areaColor: '#F1F5F9',
                    borderColor: '#FFFFFF',
                    borderWidth: 1,
                },
                emphasis: {
                    label: { show: true, color: '#FFFFFF', fontSize: 11 },
                    itemStyle: { areaColor: '#F97316' },
                },
                select: { disabled: true },
                data:
                    isCity || isProvince
                        ? groups.map(g => ({ name: g.name, value: g.count }))
                        : props.provinces.map(p => ({
                              name: p.name,
                              value: p.count,
                          })),
            },
        ],
    };
};

/** 缩放步进与范围（与 series.scaleLimit 一致） */
const ZOOM_STEP = 1.3;
const ZOOM_MIN = 0.8;
const ZOOM_MAX = 6;

const baseZoom = () => (mapLevel.value === 'china' ? 1.15 : 1);

/** 按钮/复位缩放：更新倍率后重建 option */
const setMapZoom = (value: number) => {
    mapZoom.value = Math.min(Math.max(value, ZOOM_MIN), ZOOM_MAX);
    buildMapOption();
};
const zoomIn = () => setMapZoom(mapZoom.value * ZOOM_STEP);
const zoomOut = () => setMapZoom(mapZoom.value / ZOOM_STEP);
const resetZoom = () => setMapZoom(baseZoom());

/** PC 滚轮缩放桥接：uni-echarts 仅在「无触屏设备」时桥接 wheel，
 *  触屏笔记本会被误判为移动端导致滚轮失效，这里在组件根元素补桥接 */
const onNativeWheel = (event: WheelEvent) => {
    const chart = chartRef.value?.chart;
    if (!chart || chart.isDisposed?.()) return;
    const el = chartRef.value?.root?.$el;
    const rect = el?.getBoundingClientRect?.();
    const x = rect ? event.clientX - rect.left : 0;
    const y = rect ? event.clientY - rect.top : 0;
    const legacy = event as WheelEvent & { wheelDelta?: number };
    const delta = legacy.wheelDelta ?? -event.deltaY;
    if (!delta) return;
    chart.getZr().handler.dispatch('mousewheel', {
        wheelDelta: delta,
        zrDelta: delta,
        zrX: x,
        zrY: y,
        offsetX: x,
        offsetY: y,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
        stopImmediatePropagation: () => undefined,
    });
    event.preventDefault();
};

/** 地图点击：逐级下钻（省→市→县）；县级层点击区县上抛页面打开弹层 */
const onMapClick = (params: { name?: string }) => {
    if (!params?.name) return;
    if (mapLevel.value === 'china') {
        const province = props.provinces.find(p => p.name === params.name);
        if (province) drillToProvince(province);
    } else if (mapLevel.value === 'province') {
        drillToCity(params.name);
    } else if (drilledCity.value) {
        emit('county-tap', drilledCity.value);
    }
};

/** 地图加载失败重试 */
const retryGeo = async () => {
    mapFailed.value = false;
    try {
        await ensureGeoJson();
        buildMapOption();
    } catch {
        /* 已置失败态 */
    }
};

/** 省份统计数据就绪后加载并注册全国地图（组件挂载即有数据也立即执行）；
 *  必须置于 ensureGeoJson/buildMapOption 声明之后，immediate 回调同步执行，
 *  提前声明会因 const TDZ 报 ReferenceError 且被 catch 静默吞掉 */
watch(
    () => props.provinces.length,
    async len => {
        if (!len || geoRegistered) return;
        try {
            await ensureGeoJson();
            buildMapOption();
        } catch {
            /* 加载失败已在 ensureGeoJson 内置 mapFailed，展示重试入口 */
        }
    },
    { immediate: true }
);
</script>

<template>
    <hy-card
        :border-radius="14"
        box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
        padding="24rpx"
        margin="0 0 24rpx"
        :show-foot="false"
    >
        <view v-if="geoLoading" class="region-map__state">
            <hy-loading
                show
                mode="circle"
                :color="toolsStore.themeColor"
                text="地图数据加载中..."
                :text-size="14"
                text-color="#94A3B8"
                direction="column"
            ></hy-loading>
        </view>
        <view v-else-if="mapFailed" class="region-map__state">
            <text class="region-map__state-text">地图数据加载失败</text>
            <hy-button
                text="重新加载"
                size="small"
                shape="circle"
                :color="toolsStore.themeColor"
                :custom-style="{
                    marginTop: '20rpx',
                    border: 'none',
                    paddingLeft: '40rpx',
                    paddingRight: '40rpx',
                }"
                @click="retryGeo"
            ></hy-button>
        </view>
        <template v-else>
            <!-- 层级面包屑：全国 / 省 / 市，逐级可返回 -->
            <view class="region-map__nav">
                <template v-if="mapLevel !== 'china'">
                    <view class="region-map__back" @tap="backToLevel('china')">
                        <hy-icon
                            name="left"
                            :color="toolsStore.themeColor"
                            size="14"
                        ></hy-icon>
                        <text>全国</text>
                    </view>
                    <text class="region-map__sep">/</text>
                </template>
                <template v-if="mapLevel === 'city'">
                    <view
                        class="region-map__back"
                        @tap="backToLevel('province')"
                    >
                        <text>{{
                            drilledProvince
                                ? provinceShortName(drilledProvince.name)
                                : ''
                        }}</text>
                    </view>
                    <text class="region-map__sep">/</text>
                </template>
                <text class="region-map__current">{{ currentLevelName }}</text>
            </view>
            <!-- 高度由普通 view 容器控制（rpx 跨端），组件 custom-style 填满容器 -->
            <view class="region-map__canvas">
                <uni-echarts
                    ref="chartRef"
                    :option="mapOption"
                    autoresize
                    :disable-scroll="true"
                    :custom-style="{ width: '100%', height: '100%' }"
                    @native:mousewheel="onNativeWheel"
                    @click="onMapClick"
                ></uni-echarts>
                <!-- 缩放控制：滚轮桥接不可用时（触屏设备/小程序端）兜底 -->
                <view class="region-map__zoom">
                    <view class="region-map__zoom-btn" @tap="zoomIn">
                        <hy-icon
                            name="plus"
                            color="#0C4A6E"
                            size="18"
                        ></hy-icon>
                    </view>
                    <view class="region-map__zoom-btn" @tap="zoomOut">
                        <hy-icon
                            name="minus"
                            color="#0C4A6E"
                            size="18"
                        ></hy-icon>
                    </view>
                    <view class="region-map__zoom-btn" @tap="resetZoom">
                        <hy-icon
                            name="home"
                            :color="toolsStore.themeColor"
                            size="16"
                        ></hy-icon>
                    </view>
                </view>
            </view>
            <view class="region-map__hint">
                <hy-icon
                    name="location"
                    :color="toolsStore.themeColor"
                    size="14"
                ></hy-icon>
                <text>{{
                    mapLevel === 'china'
                        ? '点击省份下钻 · 支持拖动缩放'
                        : mapLevel === 'province'
                          ? '点击城市查看区县分布'
                          : '点击区县查看当地旅行者'
                }}</text>
            </view>
        </template>
    </hy-card>
</template>

<style lang="scss" scoped>
.region-map {
    &__nav {
        display: flex;
        align-items: center;
        gap: 12rpx;
        padding-bottom: 16rpx;
    }

    &__back {
        display: flex;
        align-items: center;
        gap: 4rpx;
        padding: 8rpx 20rpx;
        background: $hy-background;
        border-radius: 999rpx;

        text {
            font-size: 24rpx;
            color: $hy-primary;
        }

        &:active {
            opacity: 0.7;
        }
    }

    &__sep {
        font-size: 24rpx;
        color: #cbd5e1;
    }

    &__current {
        font-size: 24rpx;
        font-weight: 600;
        color: #0c4a6e;
    }

    &__canvas {
        position: relative;
        width: 100%;
        height: 620rpx;
    }

    &__zoom {
        position: absolute;
        top: 12rpx;
        right: 12rpx;
        z-index: 2;
        display: flex;
        flex-direction: column;
        gap: 10rpx;
    }

    &__zoom-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 60rpx;
        height: 60rpx;
        background: $hy-background;
        border-radius: 16rpx;
        //box-shadow: 0 4rpx 20rpx rgba(, 0.18);

        &:active {
            background: $hy-background--active;
        }
    }

    &__state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 620rpx;
        gap: 8rpx;
    }

    &__state-text {
        margin-top: 16rpx;
        font-size: 24rpx;
        color: #94a3b8;
    }

    &__hint {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8rpx;
        padding-top: 8rpx;

        text {
            font-size: 22rpx;
            color: #94a3b8;
        }
    }
}
</style>
