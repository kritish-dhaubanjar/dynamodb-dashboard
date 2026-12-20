<template>
  <div class="wrapper container-fluid py-4 px-5">
    <BreadCrumb v-if="route.name !== 'connect'" />
    <br />
    <RouterView />
    <div class="release position-fixed bottom-0 end-0">
      <span class="badge text-bg-secondary m-4 p-2">
        {{ tag }}
        <a
          v-if="tag !== remoteTag"
          class="text-white text-decoration-none"
          href="https://github.com/kritish-dhaubanjar/dynamodb-dashboard/releases"
        >
          &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; New Update!
        </a>
      </span>
    </div>
  </div>
</template>

<script async setup lang="ts">
  import store from "@/store";
  import { ref, provide, onBeforeMount } from "vue";
  import { useRoute } from "vue-router";
  import { getReleaseTag } from "@/services/repository";

  import BreadCrumb from "./components/common/bread-crumb.vue";

  provide("store", store);

  const route = useRoute();

  const tag = "v1.27.5";
  const remoteTag = ref(tag);

  onBeforeMount(async () => {
    try {
      const data = await getReleaseTag();
      remoteTag.value = data.tag_name;
    } catch (e) {
      void 0;
    }
  });
</script>

<style scoped>
  .wrapper {
    background-color: #f2f3f3;
    min-height: 100vh;
  }

  .release {
    z-index: 1026;
  }

  .release a {
    font-size: 12px;
    font-weight: bold;
  }
</style>
