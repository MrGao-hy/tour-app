import type { Directive } from 'vue';

/**
 * v-lazy：元素首次进入视口（含 rootMargin 提前量）时触发一次回调，随后停止观察。
 * 仅 H5 编译生效：H5 端原生 image 不支持 lazy-load 属性，列表页用它做可见区懒加载；
 * 小程序/App 端由 image 原生 lazy-load 兜底，本指令为空操作。
 */
type LazyCallback = () => void;

interface ILazyElement extends HTMLElement {
    __lazyObserver?: IntersectionObserver;
}

const lazy: Directive<ILazyElement, LazyCallback | undefined> = {
    mounted(el, binding) {
        // #ifdef H5
        const onVisible = binding.value;
        if (typeof onVisible !== 'function') return;
        const observer = new IntersectionObserver(
            entries => {
                if (entries.some(entry => entry.isIntersecting)) {
                    onVisible();
                    observer.unobserve(el);
                    observer.disconnect();
                    el.__lazyObserver = undefined;
                }
            },
            /* 提前 200px 预加载，滚动过程中图片基本已就绪 */
            { rootMargin: '200px 0px' }
        );
        observer.observe(el);
        el.__lazyObserver = observer;
        // #endif
    },
    unmounted(el) {
        // #ifdef H5
        el.__lazyObserver?.disconnect();
        el.__lazyObserver = undefined;
        // #endif
    },
};

export default lazy;
