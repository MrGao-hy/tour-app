<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import type { IUser } from '@/api/types';
import { useToolsStore, useUserStore } from '@/store';
import {
    fetchRegionStats,
    type IProvinceStat,
    type IRegionStats,
} from '@/utils/region';
import ProvinceRank from './components/province-rank.vue';
import RegionMap from './components/region-map.vue';
import RegionSheet from './components/region-sheet.vue';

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

/** 弹层展示的用户集合主体与分组维度（省级来源按市分组、市级按区县分组） */
const sheetGroup = ref<IProvinceStat | null>(null);
const sheetField = ref<'city' | 'counties'>('city');
const sheetShow = ref(false);

const isEmpty = computed(
    () => !loading.value && (!stats.value || stats.value.total === 0)
);

/** 统计用户地域分布（分页拉全量后前端聚合）；GeoJSON 加载与地图构建由 region-map 内部处理 */
const loadStats = async () => {
    loading.value = true;
    try {
        stats.value = await fetchRegionStats();
    } catch {
        /* 拦截器已提示 */
    } finally {
        loading.value = false;
    }
};

/** 打开弹层：省级来源按市分组、市级来源按区县分组 */
const openSheet = (group: IProvinceStat, field: 'city' | 'counties') => {
    sheetGroup.value = group;
    sheetField.value = field;
    sheetShow.value = true;
};

/** 榜单行点击：按市分组打开弹层 */
const onRankItem = (province: IProvinceStat) => {
    openSheet(province, 'city');
};

/** 市级地图点击区县：按区县分组打开弹层 */
const onCountyTap = (city: IProvinceStat) => {
    openSheet(city, 'counties');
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

            <!-- 中国地图（下钻/缩放/GeoJSON 兜底加载内聚在组件内） -->
            <region-map
                v-if="stats && stats.provinces.length"
                :provinces="stats.provinces"
                @county-tap="onCountyTap"
            ></region-map>

            <!-- 省份榜单（全端，H5 端作为地图下方排行补充） -->
            <province-rank
                v-if="stats && stats.provinces.length"
                :provinces="stats.provinces"
                @item="onRankItem"
            ></province-rank>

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

            <!-- 省/市旅行者弹层（分组与展示内聚在组件内） -->
            <region-sheet
                v-model:show="sheetShow"
                :group="sheetGroup"
                :field="sheetField"
                @user="goUser"
            ></region-sheet>
        </template>
    </view>
</template>

<style lang="scss" scoped>
.region {
    padding: 24rpx 32rpx calc(48rpx + env(safe-area-inset-bottom));
    box-sizing: border-box;
    background-color: $hy-background;

    /* 统计条元素样式（容器由 hy-card 统一提供圆角阴影） */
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

    &__loading {
        display: flex;
        align-items: center;
        justify-content: center;
        padding-top: 200rpx;
    }
}
</style>
