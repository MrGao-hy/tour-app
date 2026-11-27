# tour-app · 旅行日常分享

一个移动端的「旅行日常分享」社区应用：用图文和短视频记录你的旅行与生活日常，浏览别人的分享，就像一个专属于旅行者的朋友圈。

采用抖音式的沉浸式全屏信息流，上下滑动即可刷动态；也可以进入详情页慢慢看大图、读故事。

> 亮色天空蓝主题，清新简洁，适合旅行场景。

## 它能做什么

- **刷动态**：首页沉浸式全屏信息流，上下滑动切换动态；视频自动播放、单击暂停，图文可左右滑动多图浏览
- **发日常**：随手发布旅行中的照片或短视频，支持一次上传多个文件（发布前需登录）
- **看详情**：查看动态大图预览、视频播放、作者与发布时间等完整信息
- **账号体系**：注册 / 登录（支持用户名或手机号 + 图形验证码）、修改密码、上传头像、编辑个人资料
- **我的主页**：集中管理自己的日常分享与个人信息
- **内容管理**：自己的动态可随时删除；管理员（admin / manager）可管理所有动态

## 支持平台

| 平台 | 状态 |
| --- | --- |
| H5（浏览器） | ✅ |
| 微信小程序 | ✅ |
| App（Android / iOS / 鸿蒙） | ✅ 代码已适配 |

## 快速体验

```bash
pnpm install        # 安装依赖
pnpm dev:h5         # 浏览器打开 H5 版本
```

微信小程序：

```bash
pnpm dev:mp-weixin  # 用微信开发者工具导入 dist/dev/mp-weixin
```

> 注意：需要先在本地启动 tour-server 后端服务（默认 `http://127.0.0.1:8090`），否则只有界面没有数据。

## 功能页面一览

| 页面 | 说明 |
| --- | --- |
| 首页 | 全屏沉浸式信息流，滑动刷动态（视频自动播放、多图滑动） |
| 发布 | 上传图片/视频，配标题和文字，发布日常 |
| 详情 | 动态完整内容：大图预览、视频播放、作者信息 |
| 登录 / 注册 | 账号密码登录、图形验证码、一键注册 |
| 我的 | 个人中心：资料编辑、头像上传、修改密码、我的日常 |

## 技术栈

uni-app（Vue 3 + TypeScript + Vite）+ [hy-app UI 组件库](https://www.npmjs.com/package/@hy-app/ui) + Pinia，一套代码多端运行。

- **路由**：@uni-helper/vite-plugin-uni-pages，`pages.config.ts` 自动生成 `src/pages.json`
- **请求**：@hy-app/ui 内置 `Http` 封装，统一注入 token、处理未登录跳转
- **规范**：ESLint + Prettier + vue-tsc

## 常用命令

```bash
pnpm dev:h5          # H5 开发
pnpm dev:mp-weixin   # 微信小程序开发
pnpm build:h5        # H5 构建
pnpm build:mp-weixin # 微信小程序构建
pnpm lint            # 代码检查
pnpm type-check      # 类型检查
```

## 目录结构

```
src
├── api/            # 接口定义（user 用户 / daily 日常）与请求封装
├── composables/    # 组合式函数
├── config/         # 多端环境与后端地址配置
├── pages/          # 六大功能页面
├── store/          # Pinia 状态（user 登录态、tools 工具）
├── utils/          # 文件与多平台上传工具
└── main.ts         # 应用入口
```

## 后端对接说明

- 后端为 tour-server，默认地址 `http://127.0.0.1:8090`，配置见 `src/config/env.ts`
- H5 端走 Vite 代理（`/api` → 后端），小程序 / App 端直连后端；小程序真机调试需改为局域网 IP 并勾选「不校验合法域名」
- 统一响应 `{ code, message, data }`，`code === 0` 为成功；token 通过请求头 `Authorization` 传递（无 Bearer 前缀）
