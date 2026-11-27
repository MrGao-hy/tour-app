import { defineUniPages } from '@uni-helper/vite-plugin-uni-pages'

export default defineUniPages({
  globalStyle: {
    navigationBarTitleText: '初始化项目',
    navigationBarBackgroundColor: '@navBgColor',
    navigationBarTextStyle: '@navTxtStyle',
    backgroundColor: '@bgColor',
    backgroundTextStyle: '@bgTxtStyle',
    backgroundColorTop: '@bgColorTop',
    backgroundColorBottom: '@bgColorBottom',
  },
  tabBar: {
    color: '#94A3B8',
    selectedColor: '#0EA5E9',
    borderStyle: 'black',
    backgroundColor: '#FFFFFF',
    list: [
      {
        pagePath: 'pages/index/Index',
        text: '首页',
      },
      {
        pagePath: 'pages/users/Index',
        text: '旅行者',
      },
      {
        pagePath: 'pages/mine/Index',
        text: '我的',
      }
    ]
  },
  easycom: {
    autoscan: true,
    custom: {
      '^hy-(.*)': '@hy-app/ui/components/hy-$1/hy-$1.vue'
    }
  }
})
