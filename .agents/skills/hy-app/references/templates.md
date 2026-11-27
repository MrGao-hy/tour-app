# hy-app 页面与组件模板

## 一、标准页面

```vue
<script setup lang="ts">

</script>

<template>
  <hy-card>
    <hy-flex
        direction="column"
        gap="20rpx"
    >
      <!-- 页面内容 -->
    </hy-flex>
  </hy-card>
</template>

<style lang="scss">

</style>
```

> 页面内容容器统一使用 `hy-card`。

---

# 二、表单

```vue
<script setup lang="ts">

  interface FormData {
    username: string;
    phone: string;
  }

  const formData: FormData = {
    username: '',
    phone: '',
  };

</script>

<template>
  <hy-form
      ref="formRef"
      :model="formData"
      :rules="rules"
  >
    <hy-card>
      <hy-form-item
          label="用户名"
          prop="username"
      >
        <hy-input
            v-model="formData.username"
            placeholder="请输入用户名"
        />
      </hy-form-item>

      <hy-form-item
          label="手机号"
          prop="phone"
      >
        <hy-input
            v-model="formData.phone"
            placeholder="请输入手机号"
        />
      </hy-form-item>
    </hy-card>
  </hy-form>
</template>

<style lang="scss">

</style>
```

实际 Props / Rules：

> 必须通过 MCP 确认。

---

# 三、虚拟列表

```vue
<template>
  <hy-list
      @load="onLoad"
      :finished="finished"
  >
    <hy-card
        v-for="item in list"
        :key="item.id"
    >
      <hy-flex
          direction="column"
          gap="10rpx"
      >
        <hy-text
            :size="32"
            :bold="true"
        >
          {{ item.title }}
        </hy-text>

        <hy-text
            :size="24"
            color="--hy-text-color--2"
        >
          {{ item.desc }}
        </hy-text>
      </hy-flex>
    </hy-card>

    <hy-divider :text="loadMoreState" />
  </hy-list>
</template>
```

列表底部加载更多状态使用 `hy-divider`，`text` 支持三个状态值：

```html
<!-- 加载更多 -->
<hy-divider text="loadMore"></hy-divider>
<!-- 加载中 -->
<hy-divider text="loading"></hy-divider>
<!-- 没有更多 -->
<hy-divider text="noMore"></hy-divider>
```

```ts
const loadMoreState = ref<'loadMore' | 'loading' | 'noMore'>('loadMore');
```

> `loadMoreState` 与 `hy-list` 的加载逻辑联动，加载中设为 `loading`，全部加载完设为 `noMore`。

---

# 四、详情页

推荐结构：

```vue
<script setup lang="ts">

</script>

<template>
  <hy-card>
    <!-- 详情内容 -->
  </hy-card>

  <hy-card>
    <!-- 更多信息 -->
  </hy-card>

  <hy-submit-bar>
    <!-- 操作 -->
  </hy-submit-bar>
</template>

<style lang="scss">

</style>
```

实际 `hy-submit-bar` API：

> 必须查询 MCP。

---

# 五、弹窗页面

```vue
<script setup lang="ts">
  import {
    useMessage,
    useToast,
  } from '@hy-app/ui';

  const message = useMessage();
  const toast = useToast();
</script>


<template>
  <!-- 页面 -->

  <hy-modal />
  <hy-toast />
</template>
```

---

# 六、图标

统一通过 `IconConfig` 常量使用图标，禁止手写图标名字符串：

```ts
import { IconConfig } from '@hy-app/ui';
```

```vue
<hy-icon :name="IconConfig.LOCK" />
```

注意：

* `IconConfig` 从 `@hy-app/ui` 导出，键名为大写下划线（如 `LOCK`、`SEARCH`），值为 kebab-case 图标名
* 完整键名列表以源码 `libs/config/icon.ts` 或 `.d.ts` 为准，不确定时按四级降级查询确认
* `hy-icon` 其他属性（`size`、`color`、`bold` 等）使用前通过 MCP 确认

---

# 七、图片

图片类组件（`hy-image` 等）尺寸必须通过 props 传入：

```vue
<!--  尺寸必须用 props -->
<hy-image
    :src="url"
    mode="aspectFill"
    width="100%"
    height="320rpx"
></hy-image>
```

注意：

* 组件开启 `virtualHost` 后，外部通过样式设置的宽高不生效，尺寸必须走 props
* `mode`、`radius`、`shape` 等其他属性使用前通过 MCP 确认

---

# 八、样式定制

修改组件样式统一使用 `custom-style`，添加类名统一使用 `custom-class`：

```vue
<hy-card
    custom-class="my-card"
    :custom-style="{ background: 'var(--hy-bg-color--container)' }"
>
    <!-- 内容 -->
</hy-card>
```

注意：

* `custom-style` 类型为 `CSSProperties`，通过 `:` 绑定对象
* hy-app 组件统一提供 `custom-style` / `custom-class`，优先于外部样式选择器

---

# 九、组件模板

```vue


<script setup lang="ts">
  interface IProps {
    title?: string;
  }

  withDefaults(
      defineProps<IProps>(),
      {
        title: '',
      },
  );
</script>


<template>
    <view class="hy-example">
        <slot />
    </view>
</template>

<style lang="scss">
.hy-example {
}
</style>
```

---

# 十、defineModel

需要双向绑定时：

```ts
const modelValue = defineModel<string>({
    default: '',
});
```

使用：

```vue
<input v-model="modelValue" />
```

如果需要多个 model：

> 根据 Vue3 当前项目版本确认支持情况。

---

# 十一、Props

推荐：

```ts
interface IProps {
    title?: string;
    disabled?: boolean;
}

const props = withDefaults(
    defineProps<IProps>(),
    {
        title: '',
        disabled: false,
    },
);
```

---

# 十二、Emits

推荐：

```ts
const emit = defineEmits<{
    change: [value: string];
    submit: [];
}>();
```

---

# 十三、新建页面代码原则

页面必须：

* 使用 `<script setup lang="ts">`
* 类型明确
* 样式使用 SCSS
* 默认使用 rpx
* 优先使用 hy-app
* 不重复实现已有功能
* 不猜组件 API
* 图标统一使用 `IconConfig` 常量
* 图片类组件尺寸必须通过 props 传入（virtualHost）
* 修改组件样式用 `custom-style`，添加类名用 `custom-class`
* 考虑多端
