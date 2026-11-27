import { getUserListApi } from '@/api/module/user';
import type { IUser } from '@/api/types';

/** 省级行政区简称映射：用户库里存的是全称（广东省），地图 GeoJSON 多为全称，
 *  但榜单展示与弹层标题用简称更清爽（如「广东 · 3 位旅行者」） */
const PROVINCE_SHORT_SUFFIX_RE = /(省|维吾尔自治区|回族自治区|壮族自治区|自治区|特别行政区)$/;

/** 省名展示：去后缀；直辖市（北京/上海/天津/重庆）保留原样 */
export function provinceShortName(name: string): string {
    return name.replace(PROVINCE_SHORT_SUFFIX_RE, '');
}

/** 单个省份的聚合结果 */
export interface IProvinceStat {
    /** 省全称（与用户 province 字段一致，用于地图名称匹配） */
    name: string;
    count: number;
    users: IUser[];
}

/** 全量地域分布统计结果 */
export interface IRegionStats {
    /** 旅行者总数（接口 total） */
    total: number;
    /** 覆盖省份数 */
    provinceCount: number;
    /** 覆盖城市数（市级去重，市为空不计） */
    cityCount: number;
    /** 省份分组（按人数倒序） */
    provinces: IProvinceStat[];
}

/** 分页拉取全部用户（PAGE_SIZE 拉满，减少请求轮次） */
async function fetchAllUsers(): Promise<IUser[]> {
    const PAGE_SIZE = 100;
    const users: IUser[] = [];
    let current = 1;
    let pages = 1;
    do {
        const data = await getUserListApi(current, PAGE_SIZE);
        users.push(...(data.records ?? []));
        pages = data.pages || 1;
        current = data.current ? data.current + 1 : current + 1;
    } while (current <= pages);
    return users;
}

/**
 * 统计用户地域分布：按 province 分组，组内保留用户用于下钻展示
 * province 为空（未填写所在地）的用户计入 total 但不出现在省份榜单
 */
export async function fetchRegionStats(): Promise<IRegionStats> {
    const users = await fetchAllUsers();
    const groupMap = new Map<string, IUser[]>();
    const citySet = new Set<string>();
    for (const user of users) {
        const city = user.city?.trim();
        if (city) citySet.add(`${user.province?.trim() ?? ''}-${city}`);
        const province = user.province?.trim();
        if (!province) continue;
        const bucket = groupMap.get(province);
        if (bucket) {
            bucket.push(user);
        } else {
            groupMap.set(province, [user]);
        }
    }
    const provinces: IProvinceStat[] = [...groupMap.entries()]
        .map(([name, list]) => ({ name, count: list.length, users: list }))
        .sort((a, b) => b.count - a.count);
    return {
        total: users.length,
        provinceCount: provinces.length,
        cityCount: citySet.size,
        provinces,
    };
}

/**
 * 通用用户分组：按指定地域字段（city 市级 / counties 区县级）聚合
 * 该字段为空的用户并入「其他」，返回按人数倒序的分组，结构同省份分组
 */
export function groupUsersByField(
    users: IUser[],
    field: 'city' | 'counties',
    emptyLabel = '其他'
): IProvinceStat[] {
    const groupMap = new Map<string, IUser[]>();
    for (const user of users) {
        const value = user[field]?.trim() || emptyLabel;
        const bucket = groupMap.get(value);
        if (bucket) {
            bucket.push(user);
        } else {
            groupMap.set(value, [user]);
        }
    }
    return [...groupMap.entries()]
        .map(([name, list]) => ({ name, count: list.length, users: list }))
        .sort((a, b) => b.count - a.count);
}

/** 省内城市下钻：省分组用户按 city 分组（市为空的并入「其他」） */
export function groupUsersByCity(province: IProvinceStat): IProvinceStat[] {
    return groupUsersByField(province.users, 'city');
}
