<template>
  <div class="d-flex flex-wrap align-items-center px-4 pt-3 gap-2">
    <label
      for="select-attributes"
      class="text-nowrap"
    >
      Attributes
    </label>

    <span
      v-for="name in attributes"
      :key="name"
      class="badge rounded-pill text-bg-primary d-inline-flex align-items-center fw-normal"
    >
      <span class="attribute-name">{{ name }}</span>
      <button
        type="button"
        class="btn-close btn-close-white ms-2"
        :aria-label="`Hide ${name}`"
        @click="remove(name)"
      ></button>
    </span>

    <SearchDropdown
      id="select-attributes"
      ref="dropdownRef"
      v-model="search"
      :items="options"
      :placeholder="attributes.length ? 'Add an attribute' : 'All attributes are shown'"
      @select="add"
      @keydown.enter.prevent="add(search)"
    />

    <button
      v-if="attributes.length"
      type="button"
      class="btn btn-link btn-sm"
      @click="update([])"
    >
      Show all
    </button>
  </div>
</template>

<script setup lang="ts">
  import { computed, inject, ref, watch } from "vue";

  import { loadAttributes, saveAttributes } from "@/utils/attributes";
  import SearchDropdown from "@/components/common/SearchDropdown.vue";

  const props = defineProps<{ tableName: string }>();

  const store: any = inject("store");

  const search = ref("");
  const dropdownRef = ref<{ clear: () => void } | null>(null);

  const attributes = computed<string[]>(() => store.ui.state.table.attributes);

  // The partition key is always shown.
  const options = computed<string[]>(() =>
    store.ui.state.table.headers.slice(1).filter((name: string) => !attributes.value.includes(name)),
  );

  const clear = () => {
    search.value = "";
    dropdownRef.value?.clear();
  };

  const update = (names: string[]) => {
    store.ui.setters.setAttributes(names);
    saveAttributes(props.tableName, names);
  };

  const add = (name: string) => {
    clear();

    const isShown = name === store.ui.state.table.headers[0] || attributes.value.includes(name);

    if (name && !isShown) update([...attributes.value, name]);
  };

  const remove = (name: string) => update(attributes.value.filter((attribute) => attribute !== name));

  watch(
    () => props.tableName,
    (tableName) => {
      clear();
      store.ui.setters.setAttributes(tableName ? loadAttributes(tableName) : []);
    },
    { immediate: true },
  );
</script>

<style scoped>
  .attribute-name {
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .btn-close {
    font-size: 0.6em;
  }

  :deep(.dropdown input) {
    margin-bottom: 0 !important;
  }

  :deep(.dropdown-menu) {
    margin-top: 0;
  }
</style>
