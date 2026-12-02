<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import * as echarts from 'echarts/core';
import { MapChart } from 'echarts/charts';
import { TooltipComponent, VisualMapComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import UniEcharts from 'uni-echarts';
import { provideEcharts } from 'uni-echarts/shared';
import type { IUser } from '@/api/types';
import { useToolsStore, useUserStore } from '@/store';
import {
    fetchRegionStats,
    groupUsersByCity,
    groupUsersByField,
    provinceShortName,
    type IProvinceStat,
    type IRegionStats,
} from '@/utils/region';

/** uni-echarts 按需注册：地图 + 提示框 + 热力图例 + Canvas 渲染器 */
echarts.use([MapChart, TooltipComponent, VisualMapComponent, CanvasRenderer]);
/** 页面级 provide：uni-echarts 组件由此获取 echarts 实例 */
provideEcharts(echarts);

definePage({
    style: {
        navigationBarTitleText: '旅行者分布',
        navigationBarBackgroundColor: '#F0F9FF',
        navigationBarTextStyle: 'black',
        backgroundColor: '#F0F9FF',
    },
});

const toolsStore = useToolsStore();
const userStore = useUserStore();

const stats = ref<IRegionStats | null>(null);
const loading = ref(true);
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

/** 弹层展示的用户集合主体与分组维度（省级来源按市分组、市级按区县分组） */
const sheetGroup = ref<IProvinceStat | null>(null);
const sheetField = ref<'city' | 'counties'>('city');
const sheetShow = ref(false);

const isEmpty = computed(
    () => !loading.value && (!stats.value || stats.value.total === 0)
);

/** 榜单条形宽度基准（最大的省） */
const maxCount = computed(() => stats.value?.provinces[0]?.count ?? 1);

/** 弹层内地域分组（按人数倒序，维度随打开来源：市/区县） */
const sheetGroups = computed(() =>
    sheetGroup.value
        ? groupUsersByField(sheetGroup.value.users, sheetField.value)
        : []
);

/** 面包屑当前层级名（省用简称，市名无「省」后缀不受影响） */
const currentLevelName = computed(() => {
    if (mapLevel.value === 'china') return '全国';
    if (mapLevel.value === 'province')
        return drilledProvince.value
            ? provinceShortName(drilledProvince.value.name)
            : '全国';
    return drilledCity.value?.name ?? '';
});

const avatarOf = (user: IUser) => user.avatar?.url ?? '';
const displayNameOf = (user: IUser) => user.name || user.userName || '旅行者';
const signatureOf = (user: IUser) => {
    const text = user.signature || '这个人很懒，什么都没留下';
    return text.length > 24 ? `${text.slice(0, 24)}…` : text;
};
const shortNameOf = (province: IProvinceStat | null) =>
    province ? provinceShortName(province.name) : '';

/** 统计用户地域分布（分页拉全量后前端聚合） */
const loadStats = async () => {
    loading.value = true;
    try {
        stats.value = await fetchRegionStats();
        if (stats.value.provinces.length) {
            await ensureGeoJson();
            buildMapOption();
        }
    } catch {
        /* 拦截器已提示 */
    } finally {
        loading.value = false;
    }
};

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
    if (!stats.value) return;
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
            : Math.max(maxCount.value, 1);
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
                        : stats.value.provinces.map(p => ({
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

/** 地图点击：逐级下钻（省→市→县）；县级层点击区县打开旅行者弹层 */
const onMapClick = (params: { name?: string }) => {
    if (!params?.name) return;
    if (mapLevel.value === 'china') {
        const province = stats.value?.provinces.find(
            p => p.name === params.name
        );
        if (province) drillToProvince(province);
    } else if (mapLevel.value === 'province') {
        drillToCity(params.name);
    } else if (drilledCity.value) {
        openSheet(drilledCity.value, 'counties');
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

/** 打开弹层：省级来源按市分组、市级来源按区县分组 */
const openSheet = (group: IProvinceStat, field: 'city' | 'counties') => {
    sheetGroup.value = group;
    sheetField.value = field;
    sheetShow.value = true;
};

const closeSheet = () => {
    sheetShow.value = false;
};

/** 弹层内点击用户：进入用户主页（弹层保持打开，返回后可继续浏览） */
const goUser = (user: IUser) => {
    uni.navigateTo({ url: `/pages/user/Index?id=${user.id}` });
};

const goLogin = () => {
    uni.navigateTo({ url: '/pages/login/Index' });
};

onLoad(() => {
    // 未登录时 /user/list 不可访问：展示空态引导登录
    if (!userStore.isLogin) {
        loading.value = false;
        return;
    }
    if (!userStore.userInfo) {
        userStore.fetchUserInfo().catch(() => undefined);
    }
    loadStats();
});
</script>

<template>
    <view class="region">
        <!-- 未登录 -->
        <hy-empty
            v-if="!userStore.isLogin"
            :show="true"
            mode="content"
            description="登录后查看旅行者地域分布"
            :button="{ text: '去登录', shape: 'circle' }"
            @click="goLogin"
        ></hy-empty>

        <template v-else>
            <!-- 顶部统计条 -->
            <hy-card
                v-if="stats"
                :border-radius="14"
                box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                padding="32rpx 0"
                margin="0 0 24rpx"
                :body-style="{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-around',
                }"
                :show-foot="false"
            >
                <view class="region__stat--item">
                    <text class="region__stat--num">{{ stats.total }}</text>
                    <text class="region__stat--label">旅行者</text>
                </view>
                <view class="region__stat--item">
                    <text class="region__stat--num">{{
                        stats.provinceCount
                    }}</text>
                    <text class="region__stat--label">覆盖省份</text>
                </view>
                <view class="region__stat--item">
                    <text class="region__stat--num">{{ stats.cityCount }}</text>
                    <text class="region__stat--label">覆盖城市</text>
                </view>
            </hy-card>

            <!-- 中国地图（uni-echarts 跨端渲染：微信小程序 canvas2d / H5 legacy canvas） -->
            <hy-card
                v-if="stats && stats.provinces.length"
                :border-radius="14"
                box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                padding="24rpx"
                margin="0 0 24rpx"
                :show-foot="false"
            >
                <view v-if="geoLoading" class="region__map--state">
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
                <view v-else-if="mapFailed" class="region__map--state">
                    <text class="region__map--state-text"
                        >地图数据加载失败</text
                    >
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
                    <view class="region__map--nav">
                        <template v-if="mapLevel !== 'china'">
                            <view
                                class="region__map--back"
                                @tap="backToLevel('china')"
                            >
                                <hy-icon
                                    name="left"
                                    :color="toolsStore.themeColor"
                                    size="14"
                                ></hy-icon>
                                <text>全国</text>
                            </view>
                            <text class="region__map--nav-sep">/</text>
                        </template>
                        <template v-if="mapLevel === 'city'">
                            <view
                                class="region__map--back"
                                @tap="backToLevel('province')"
                            >
                                <text>{{
                                    drilledProvince
                                        ? provinceShortName(
                                              drilledProvince.name
                                          )
                                        : ''
                                }}</text>
                            </view>
                            <text class="region__map--nav-sep">/</text>
                        </template>
                        <text class="region__map--nav-current">{{
                            currentLevelName
                        }}</text>
                    </view>
                    <!-- 高度由普通 view 容器控制（rpx 跨端），组件 custom-style 填满容器 -->
                    <view class="region__map--canvas">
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
                        <view class="region__map--zoom">
                            <view class="region__map--zoom-btn" @tap="zoomIn">
                                <hy-icon
                                    name="plus"
                                    color="#0C4A6E"
                                    size="18"
                                ></hy-icon>
                            </view>
                            <view class="region__map--zoom-btn" @tap="zoomOut">
                                <hy-icon
                                    name="minus"
                                    color="#0C4A6E"
                                    size="18"
                                ></hy-icon>
                            </view>
                            <view
                                class="region__map--zoom-btn"
                                @tap="resetZoom"
                            >
                                <hy-icon
                                    name="home"
                                    :color="toolsStore.themeColor"
                                    size="16"
                                ></hy-icon>
                            </view>
                        </view>
                    </view>
                    <view class="region__map--hint">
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

            <!-- 省份榜单（全端，H5 端作为地图下方排行补充） -->
            <hy-card
                v-if="stats && stats.provinces.length"
                :border-radius="14"
                box-shadow="0 8rpx 40rpx rgba(14, 165, 233, 0.08)"
                padding="32rpx 24rpx"
                margin="0"
                :show-foot="false"
            >
                <view class="region__rank--title">
                    <text>省份排行</text>
                    <text class="region__rank--title-tip"
                        >{{ stats.provinceCount }} 个省份有旅行者落脚</text
                    >
                </view>
                <view
                    v-for="(province, index) in stats.provinces"
                    :key="province.name"
                    class="region__rank--row"
                    @tap="openSheet(province, 'city')"
                >
                    <text
                        class="region__rank--order"
                        :class="{ 'region__rank--order-top': index < 3 }"
                        >{{ index + 1 }}</text
                    >
                    <text class="region__rank--name">{{
                        provinceShortName(province.name)
                    }}</text>
                    <view class="region__rank--bar-wrap">
                        <view
                            class="region__rank--bar"
                            :style="{
                                width: `${Math.max((province.count / maxCount) * 100, 8)}%`,
                            }"
                        ></view>
                    </view>
                    <text class="region__rank--count"
                        >{{ province.count }} 人</text
                    >
                    <hy-icon name="right" color="#CBD5E1" size="14"></hy-icon>
                </view>
            </hy-card>

            <!-- 加载中 -->
            <view v-if="loading" class="region__loading">
                <hy-loading
                    show
                    mode="circle"
                    :color="toolsStore.themeColor"
                    text="加载中..."
                    :text-size="14"
                    text-color="#94A3B8"
                    direction="column"
                ></hy-loading>
            </view>

            <!-- 空状态 -->
            <hy-empty
                v-if="isEmpty"
                :show="true"
                mode="content"
                description="还没有旅行者填写所在地，快去编辑资料选择你的城市吧"
            ></hy-empty>

            <!-- 省份用户弹层 -->
            <hy-popup
                :show="sheetShow"
                mode="bottom"
                :round="32"
                closeable
                :lock-scroll="true"
                @close="closeSheet"
            >
                <view v-if="sheetGroup" class="region__sheet">
                    <view class="region__sheet--head">
                        <hy-icon
                            name="location"
                            :color="toolsStore.themeColor"
                            size="18"
                        ></hy-icon>
                        <text class="region__sheet--title"
                            >{{ shortNameOf(sheetGroup) }} ·
                            {{ sheetGroup.count }} 位旅行者</text
                        >
                    </view>
                    <scroll-view scroll-y class="region__sheet--body">
                        <view
                            v-for="group in sheetGroups"
                            :key="group.name"
                            class="region__sheet--group"
                        >
                            <view class="region__sheet--city">
                                <text class="region__sheet--city-name">{{
                                    group.name
                                }}</text>
                                <text class="region__sheet--city-count"
                                    >{{ group.count }} 人</text
                                >
                            </view>
                            <view
                                v-for="user in group.users"
                                :key="user.id"
                                class="region__sheet--user"
                                @tap="goUser(user)"
                            >
                                <hy-avatar
                                    :src="avatarOf(user)"
                                    :size="40"
                                ></hy-avatar>
                                <view class="region__sheet--user-meta">
                                    <text class="region__sheet--user-name">{{
                                        displayNameOf(user)
                                    }}</text>
                                    <text class="region__sheet--user-sign">{{
                                        signatureOf(user)
                                    }}</text>
                                </view>
                                <hy-icon
                                    name="right"
                                    color="#CBD5E1"
                                    size="14"
                                ></hy-icon>
                            </view>
                        </view>
                    </scroll-view>
                </view>
            </hy-popup>
        </template>
    </view>
</template>

<style lang="scss" scoped>
.region {
    padding: 24rpx 32rpx calc(48rpx + env(safe-area-inset-bottom));
    box-sizing: border-box;
    background-color: $hy-background;

    /* 三个卡片容器（统计/地图/榜单）的圆角、阴影、内边距由 hy-card 统一提供 */
    &__stat {
        &--item {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 8rpx;
        }

        &--num {
            font-size: 40rpx;
            font-weight: 700;
            color: #0c4a6e;
        }

        &--label {
            font-size: 22rpx;
            color: #94a3b8;
        }
    }

    &__map {
        &--nav {
            display: flex;
            align-items: center;
            gap: 12rpx;
            padding-bottom: 16rpx;
        }

        &--back {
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

        &--nav-sep {
            font-size: 24rpx;
            color: #cbd5e1;
        }

        &--nav-current {
            font-size: 24rpx;
            font-weight: 600;
            color: #0c4a6e;
        }

        &--canvas {
            position: relative;
            width: 100%;
            height: 620rpx;
        }

        &--zoom {
            position: absolute;
            top: 12rpx;
            right: 12rpx;
            z-index: 2;
            display: flex;
            flex-direction: column;
            gap: 10rpx;
        }

        &--zoom-btn {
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

        &--state {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 620rpx;
            gap: 8rpx;
        }

        &--state-text {
            margin-top: 16rpx;
            font-size: 24rpx;
            color: #94a3b8;
        }

        &--hint {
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

    &__rank {
        &--title {
            display: flex;
            align-items: baseline;
            gap: 16rpx;
            margin-bottom: 24rpx;
            font-size: 30rpx;
            font-weight: 700;
            color: #0c4a6e;
        }

        &--title-tip {
            font-size: 22rpx;
            font-weight: 400;
            color: #94a3b8;
        }

        &--row {
            display: flex;
            align-items: center;
            gap: 16rpx;
            padding: 16rpx 0;
        }

        &--order {
            min-width: 40rpx;
            font-size: 26rpx;
            font-weight: 700;
            color: #cbd5e1;
            text-align: center;

            &-top {
                color: #f97316;
            }
        }

        &--name {
            min-width: 110rpx;
            font-size: 26rpx;
            color: #334155;
        }

        &--bar-wrap {
            flex: 1;
            height: 16rpx;
            overflow: hidden;
            background: #f1f5f9;
            border-radius: 12rpx;
        }

        &--bar {
            height: 100%;
            background: linear-gradient(90deg, #7dd3fc, $hy-primary);
            border-radius: 12rpx;
        }

        &--count {
            min-width: 72rpx;
            font-size: 24rpx;
            font-weight: 600;
            color: $hy-primary;
            text-align: right;
        }
    }

    &__loading {
        display: flex;
        align-items: center;
        justify-content: center;
        padding-top: 200rpx;
    }

    &__sheet {
        padding: 48rpx 32rpx 16rpx;

        &--head {
            display: flex;
            align-items: center;
            gap: 12rpx;
            margin-bottom: 24rpx;
        }

        &--title {
            font-size: 32rpx;
            font-weight: 700;
            color: #0c4a6e;
        }

        &--body {
            max-height: 52vh;
        }

        &--group {
            margin-bottom: 24rpx;
        }

        &--city {
            display: flex;
            align-items: center;
            gap: 12rpx;
            padding: 12rpx 0;

            &-name {
                font-size: 26rpx;
                font-weight: 600;
                color: #64748b;
            }

            &-count {
                font-size: 22rpx;
                color: #94a3b8;
            }
        }

        &--user {
            display: flex;
            align-items: center;
            gap: 20rpx;
            padding: 16rpx 8rpx;
            border-radius: 20rpx;

            &:active {
                background: $hy-background;
            }
        }

        &--user-meta {
            display: flex;
            flex: 1;
            flex-direction: column;
            gap: 4rpx;
            overflow: hidden;
        }

        &--user-name {
            font-size: 28rpx;
            font-weight: 600;
            color: #0c4a6e;
        }

        &--user-sign {
            overflow: hidden;
            font-size: 22rpx;
            color: #94a3b8;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }
}
</style>
