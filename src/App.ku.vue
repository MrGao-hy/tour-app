<script setup lang="ts">
import { useToolsStore } from '@/store';

const toolsStore = useToolsStore();
</script>

<template>
    <hy-config-provider :theme-color="toolsStore.themeColor">
        <KuRootView />

        <hy-toast></hy-toast>
        <hy-modal :message="true"></hy-modal>
    </hy-config-provider>
</template>

<style lang="scss"></style>
