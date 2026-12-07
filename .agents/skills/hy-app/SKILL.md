---

name: 'hy-app'
description: '基于 @hy-app/ui 的 uni-app Vue3 + TypeScript 开发辅助技能。用于页面、组件、表单、列表、布局、弹窗、网络请求、Hook、主题、SCSS 和多端开发任务。优先复用项目现有架构，并通过 hy-app MCP 查询最新组件 API、示例和平台兼容性。'
------------------------------------------------------------------------------------------------------------------------------------------------------------

# hy-app 开发技能

## 一、技能目标

本 Skill 用于辅助开发：

* uni-app 页面
* Vue3 组件
* TypeScript
* 表单
* 列表
* 布局
* 弹窗
* Toast
* 网络请求
* Hook
* SCSS
* 主题
* 微信小程序
* H5
* App

核心原则：

> 优先使用项目已有实现，其次使用 @hy-app/ui，最后才进行自定义实现。

---

# 二、核心执行原则

## 2.0 交互任务先定性（硬规则）

凡涉及页面交互、内容展示、组件选型的需求，无论改动多小（如加复制、加弹窗、加图标、加标签、加徽标）：
> 必须先调用 hy-app skill 的 MCP 查询流程（第六节），确认组件库是否已有对应组件与 API，再动手实现。
禁止把「小交互需求」当成纯逻辑改动直接手写 uni API（如 uni.setClipboardData、uni.showModal）。典型反例：长按复制实为组件选型问题（hy-tooltip），跳过查询直接手写即违反本节。

---

## 2.1 先检查，再修改

开始任务后先读取项目实际结构。

根据任务按需检查：

* package.json
* pages.config.ts
* uni.scss
* vite.config.ts
* src/api
* src/store
* 公共根页面
* 相关业务文件

不要无条件检查所有文件。

---

## 2.2 最小修改原则

只修改完成当前任务所需要的文件。

禁止：

* 无关重构
* 无关升级依赖
* 无关修改 ESLint
* 无关修改 Prettier
* 无关调整目录结构
* 删除用户已有代码
* 覆盖已有实现

---

# 三、环境检查

只有当前任务涉及对应能力时才检查。

## UI 页面 / 组件任务

检查：

* `@hy-app/ui`
* hy-app SCSS
* easycom
* 公共根页面

## API / 网络任务

检查：

* request.ts
* HTTP 封装
* Token 处理
* API 类型

## 普通 TypeScript

如果不涉及 UI：

> 不需要检查 hy-app UI 环境。

---

# 四、用户确认规则

以下操作必须先获得用户确认：

* 安装依赖
* 创建文件
* 修改 package.json
* 修改 pages.config.ts
* 修改 uni.scss
* 修改 vite.config.ts
* 创建公共根页面
* 创建 request.ts
* 修改全局配置
* 修改已有业务逻辑

如果宿主环境提供 `AskUserQuestion`：

> 必须优先使用。

禁止在没有用户确认的情况下执行上述修改。

---

# 五、依赖检查

检查：

```text
package.json
```

确认：

```text
@hy-app/ui
```

如果没有安装：

```text
pnpm add @hy-app/ui
```

或根据项目实际包管理器使用 npm / yarn。

必须先询问用户。

不要直接安装。

---

# 六、组件查询

生成 hy-app 组件代码之前：

> 必须优先查询组件文档。

查询降级顺序（四级，上一级未找到才进入下一级，详见 6.4）：

```text
hy-app MCP → 远程技能书 llms-full.txt → 官网 https://www.hy-design-uni.top/ → 源码 node_modules/@hy-app/ui
```

MCP 查询顺序：

```text
search_components
        ↓
get_component_api(section=all, detail=false)
        ↓
get_component_api(section="exposes") 查询组件 Methods
        ↓
check_platform_support
        ↓
get_component_examples(listOnly=true)
        ↓
validate_component_usage
```

---

## 6.1 componentName 规则

MCP 查询组件时：

> 统一使用小写 kebab-case，`hy-` 前缀可带可不带。

例如：

```text
hy-button            → componentName: hy-button / button
hy-count-down        → componentName: hy-count-down / count-down
hy-form-item         → componentName: hy-form-item / form-item
hy-swipe-action      → componentName: hy-swipe-action / swipe-action
hy-config-provider   → componentName: hy-config-provider / config-provider
```

hy-app MCP 匹配行为：

* 名称统一转小写后匹配，大小写不敏感
* `hy-` 前缀自动兼容：传 `button` 会自动补成 `hy-button`，传 `hy-button` 也会去掉前缀重查
* 不会做驼峰与连字符转换：`CountDown` 转小写后是 `countdown`，与索引中的 `count-down` 不一致，会返回「未找到组件」

---

## 6.2 不规范名称归一化

遇到以下不规范名称时：

> 必须先转换成规范 kebab-case，再调用 MCP。

| 输入（不规范） | 问题 | 转换后 |
| ------------- | ---------- | ------------- |
| `HyForm` | PascalCase | `hy-form` |
| `hyForm` | camelCase | `hy-form` |
| `hy_form` | snake_case | `hy-form` |
| `" form "` | 首尾空格 | `form` |
| `CountDown` | 驼峰 | `count-down` |
| `FormItem` | 驼峰 | `form-item` |

归一化步骤：

```text
1. 去掉首尾空格
2. 大小写边界拆词：hyForm → hy-Form、HYForm → HY-Form
3. 统一转小写
4. 下划线转连字符：hy_form → hy-form
```

禁止把未归一化的名称直接传给 MCP：

```text
get_component_api(componentName: "HyForm")    ✗ 未找到组件
get_component_api(componentName: "hy-form")   ✓
```

生成的代码中组件名同样必须使用规范 kebab-case：

```vue
<hy-form-item></hy-form-item>
```

---

## 6.3 search_components 用法

* 支持中文关键词：`query: "按钮"`、`query: "倒计时"`（匹配组件中文名 nameZh 与描述）
* 支持英文子串模糊匹配：`query: "count"` 可搜到 `hy-count-down`
* 可选 `category` 按分类过滤：

```text
基础组件 / 页面布局 / 列表与内容 / 数据与状态 / 表单录入
数据选择 / 弹层与反馈 / 导航与操作 / 业务组件 / 其他组件
```

* 最多返回 10 条结果
* 搜索关键词同样遵循 6.2 归一化规则

### 中文搜索防失败规则

搜索是子串匹配。中文对话时禁止把用户原话整句直接作为 query：

| 用户说法 | ✗ 禁止传参 | ✓ 正确传参 |
| --- | --- | --- |
| 帮我找一个瀑布流组件 | `query: "帮我找一个瀑布流组件"` | `query: "瀑布流"` |
| 有没有能上传文件的组件 | `query: "有没有能上传文件的组件"` | `query: "上传"` |
| 我想要倒计时功能 | `query: "我想要倒计时功能"` | `query: "倒计时"` |

MCP 服务端已内置中文口语别名兜底（如 弹窗、跑马灯、蒙层、吐司、省市区、安全区、状态栏等，query 中包含即可命中，整句也支持）；别名未覆盖时返回 `total: 0`，按顺序兜底，禁止直接断言「组件库没有该组件」：

```text
1. 缩短关键词：地址选择器 → 选择
2. 换同义说法：跑马灯 → 通知、底部导航 → 底部
3. 改用英文子串：瀑布流 → waterfall、选择器 → picker、上传 → upload
4. 读取 references/components.md 第八节分类快照，按分类锁定组件名后直接调用 get_component_api
```

注意：`hy-safe-bottom`、`hy-status-bar` 没有中文名，中文关键词搜不到，必须用英文名查询。

查询失败时的兜底：

```text
get_component_api 返回「未找到组件」
        ↓
按 6.2 归一化名称后重试
        ↓
仍失败则改用 search_components，用更短中文关键词或英文名模糊搜索
        ↓
中文搜索为 0 条时按「中文搜索防失败规则」处理
        ↓
从结果 name 字段取准确组件名
        ↓
重新调用 get_component_api
```

---

## 6.4 四级降级查询

组件 Props / Events / Methods、Hook、工具函数统一按以下顺序查询，上一级未找到才进入下一级：

```text
hy-app MCP
        ↓ 未找到或不可用
线上技能书 https://www.hy-design-uni.top/llms-full.txt（本地无副本，WebFetch 检索）
        ↓ 没有
官网 https://www.hy-design-uni.top/
        ↓ 没有
源码 node_modules/@hy-app/ui
```

### 第 1 级：hy-app MCP

先调用 hy-app MCP 服务查询组件属性：

| 查询目标 | MCP 工具 |
| ------- | ------- |
| 组件检索 | `search_components` |
| Props / Events / Slots | `get_component_api(section=all, detail=false)` |
| Methods | `get_component_api(section="exposes")` |
| Hook | `get_hook_doc` |
| 平台兼容性 | `check_platform_support` |
| 示例 / 用法校验 | `get_component_examples`、`validate_component_usage` |

完整流程按本节开头的 MCP 查询顺序执行，组件名遵循 6.1 / 6.2 规则。

MCP 未找到组件或服务不可用：

> 直接进入第 2 级本地技能书，禁止在本级跳去读源码。

MCP 已知失真（2026-12 实测预警，存疑时逐级交叉验证，禁止跳级）：

* `get_component_api` 的 props `type` 能力分级（2026-12 实测，MCP 1.2.1 本地构建起）：① 返回新增 `typeDefinitions` 字段——props 引用的库内类型（如 `FieldRuleMap`/`FormRule`/`FormValidateTrigger`）会随响应直接展开完整定义，无需再去 typing.d.ts 反查，优先读它；② 外部类型（如 `CSSProperties`）1.2.1 起也能正确标注（旧版退化 string）；③ `hy-form-item.rules` 仍返回 `any`——源码 `props.ts` 就是 `PropType<any>`，如实反映，具体结构在同请求的 `typeDefinitions.FormRule` 里；④ 数组类型 `[String, Number]`（如 labelWidth）→ 只取首项；⑤ 源码宽类型/解析失败时，仍按官网 API 表交叉验证
* props 列表不含组件内部样式默认值：如 `hy-tooltip__content` 默认 `white-space: nowrap`（长文本会撑破布局）仅源码 `index.scss` 可查，此类细节进第 4 级属正当路径
* `validate_component_usage` 对未知属性不拦截、返回 valid：校验通过 ≠ props 存在有效，不得作为属性有效性的证明
* 属性归属禁止张冠李戴：同库不同组件的相近属性（如 `hy-text` 的 `wordWrap`，enum normal/break-word/anywhere）不可带入其他组件；写入代码前必须确认目标组件 props 列表中存在该项

### 第 2 级：线上技能书 llms-full.txt

```text
https://www.hy-design-uni.top/llms-full.txt
```

* 官网全站文档聚合，实测约 1.7MB / 5 万行（持续增长，以实际为准）；本地不落盘（用户明确不维护副本）
* WebFetch 直接抓取时不按 query 返回片段，而是把全文写入本地缓存文件（返回值中的 "Content written to file: <路径>"）——拿到该路径后用 Grep/Select-String 在缓存文件内定位
* 禁止整体读取：定位后只读目标片段；带 `/en/` 前缀为英文页，不带前缀为中文页，优先读中文页
* 标记与内容可能错位（2026-12 实测：`url: /componentstooltip.md` 标记后接的是 API 工具函数内容，英文页 `url: /en/components/tooltip.md` 正常）——按标记定位扑空时，改用组件特征关键词（props 名如 copyText、组件描述句）全文检索行号后再读片段

| 查询目标 | 定位策略（标记优先，失败用关键词检索） |
| ------- | ------- |
| 组件 | `url: /components<Name>.md`，如 `url: /componentscountDown.md`；扑空则搜 props 名/描述句 |
| 工具函数 | `url: /api<Name>.md`，如 `url: /apiunitSwitch.md` |
| Hook | Hooks 章节，按 `## useToast` 等 Hook 名定位 |

### 第 3 级：官网

```text
https://www.hy-design-uni.top/components/<Name>.html
```

* 文档名使用小驼峰且不带 `hy-` 前缀：`hy-count-down` → `countDown`、`hy-form-item` → `formItem`
* 工具函数页为 `/api/<Name>.html`
* 使用 WebFetch 抓取页面并提取 API 表格
* 页面 404 说明无独立文档页，直接进入第 4 级

### 第 4 级：源码

```text
node_modules/@hy-app/ui
```

* Methods：查组件源码 `defineExpose` 与 `I*Expose` 类型
* Props / 类型定义：查 `.d.ts`

---

# 七、禁止猜测 API

禁止根据记忆猜测：

* Props
* Events
* Slots
* Exposes
* v-model
* Hook 参数
* 默认值
* 类型
* 枚举

优先从：

1. MCP
2. 线上技能书 llms-full.txt（https://www.hy-design-uni.top/llms-full.txt）
3. 官网 https://www.hy-design-uni.top/
4. node_modules 源码
5. `.d.ts`
6. 项目已有使用方式

确认。

如果无法确认：

> 不得编造 API。

---

# 八、组件使用原则

优先级：

```text
项目已有组件
      ↓
@hy-app/ui
      ↓
uni-app 官方组件
      ↓
自定义实现
```

如果 hy-app 已经存在对应组件：

> 不要重新手写相同功能。

组件详细列表：

> 读取 `references/components.md`

---

# 九、Hook

如果任务涉及：

* Toast
* Message（含 Alert / Confirm / 删除确认 / 操作确认 / 退出登录 / 任何二次确认弹窗 —— 凡是打算使用 `uni.showModal` 的场景，都属于 Message，必须先查 Hook）
* Share
* Popover
* Touch
* Queue
* Translate

查询顺序遵循 6.4 四级降级：

```text
hy-app MCP（get_hook_doc 等 Hook 文档）
        ↓ 未找到
llms-full.txt Hooks 章节（线上 https://www.hy-design-uni.top/llms-full.txt，按 ## useToast 等 Hook 名定位）
        ↓ 没有
官网 https://www.hy-design-uni.top/
        ↓ 没有
源码 node_modules/@hy-app/ui
```

本地速查，优先级低于 MCP 与线上文档：

```text
references/hooks.md
```

如果 MCP 提供 Hook 文档：

> 优先使用 MCP 最新 API。

禁止：

> 使用 `uni.showModal` 实现确认弹窗。统一使用 `useMessage().confirm()`，且调用页模板必须挂载无属性的 `<hy-modal />` 驱动实例；同页面存在自定义 `hy-modal`（带 `v-model`）时，为其显式传入 `:message="false"`，避免按钮点击被全局回调接管。

---

# 十、HTTP

如果任务涉及：

* API
* 登录
* 请求
* 上传
* 分页
* Token
* 响应处理

先检查项目是否已经存在 HTTP 封装。

优先复用：

```text
src/api/request.ts
src/utils/request.ts
src/service/request.ts
```

不要重复创建 Http 实例。

HTTP 规范：

> 读取 `references/http.md`

---

# 十一、SCSS

所有页面和组件样式：

```vue
<style lang="scss">
</style>
```

默认使用：

```text
rpx
```

优先使用 hy-app：

* SCSS 变量
* Mixin
* 公共 class
* 主题变量

详细规范：

> 读取 `references/scss.md`

---

# 十二、代码生成

页面默认使用：

```vue
<script setup lang="ts">
```

组件 Props 优先使用：

```ts
interface IProps {}
```

并使用：

```ts
defineProps
withDefaults
```

双向绑定优先：

```ts
defineModel
```

详细模板：

> 读取 `references/templates.md`

---

# 十三、多端

uni-app 项目默认考虑：

* MP-WEIXIN
* H5
* APP-PLUS

涉及以下内容必须检查平台：

* 文件上传
* 分享
* 路由
* Storage
* DOM
* window
* document
* Canvas
* scroll-view
* 静态资源
* 分包

详细规范：

> 读取 `references/platform.md`

---

# 十四、验证

生成代码后：

1. 调用 `validate_component_usage`
2. 如果宿主提供 `GetDiagnostics`，执行诊断
3. 修复发现的问题
4. 再次验证

禁止：

> 没有执行诊断却声称“0 错误”。

---

# 十五、错误处理

发现错误：

```text
定位
 ↓
读取相关代码
 ↓
最小范围修复
 ↓
重新验证
```

禁止通过以下方式掩盖错误：

```text
@ts-ignore
大量 any
eslint-disable
关闭 TypeScript
```

除非确实必要，并说明原因。

---

# 十六、最终汇报

完成后简洁说明：

```text
完成。

环境：
✓ 已复用 @hy-app/ui
✓ 已复用现有 request.ts

组件：
✓ hy-card
✓ hy-flex
✓ hy-list

验证：
✓ API 已确认
✓ 平台兼容性已确认
✓ 诊断通过
```

只报告实际执行过的内容。

---

# 十七、Reference 按需读取规则

不要一次读取所有 references。

根据任务按需读取：

| 任务            | Reference       |
| ------------- | --------------- |
| UI 组件         | `components.md` |
| Hook          | `hooks.md`      |
| HTTP / API    | `http.md`       |
| SCSS          | `scss.md`       |
| 页面模板          | `templates.md`  |
| 微信 / H5 / App | `platform.md`   |

核心原则：

> **按需加载，避免无关 Token 消耗。**
