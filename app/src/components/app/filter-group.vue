<template>
  <div>
    <div
      v-if="filters.length > 1"
      class="d-flex align-items-center mb-2"
    >
      Match
      <select
        class="form-select form-select-sm rounded-0 w-auto mx-2"
        aria-label="How to combine the filters"
        v-model="operator"
      >
        <option value="and">all (and)</option>
        <option value="or">any (or)</option>
      </select>
      of the filters
    </div>

    <template
      v-for="(filter, i) of filters"
      :key="i"
    >
      <div
        v-if="isFilterGroup(filter)"
        class="filter-group border-start border-3 ps-3 py-2 my-2"
      >
        <FilterGroup
          v-model:filters="filter.filters"
          v-model:operator="filter.operator"
          :attributes="attributes"
          :id="`${id}-${i}`"
          @remove="removeFilter(i)"
        />
      </div>

      <div
        class="row"
        v-else
      >
        <div class="col-6 col-xl-2">
          <label class="mb-1">Attribute Name</label>
          <SearchDropdown
            v-model="filter.name"
            :items="attributes"
            placeholder="Enter attribute name"
            :id="`${id}-${i}-name`"
          />
        </div>
        <div class="col-6 col-xl-2">
          <label class="mb-1">Type</label>
          <select
            class="form-select mb-1 rounded-0"
            v-model="filter.type"
          >
            <option value="S">String</option>
            <option value="N">Number</option>
            <option
              value="B"
              disabled
            >
              Binary (Unsupported)
            </option>
            <option value="BOOL">Boolean</option>
            <option value="NULL">Null</option>
          </select>
        </div>
        <div class="col-6 col-xl-2">
          <label class="mb-1">Condition</label>
          <select
            class="form-select mb-1 rounded-0"
            v-model="filter.condition"
            @change="evaluateValue(filter)"
          >
            <option
              v-for="{ label, value } of FILTER_CONDITIONS_BY_TYPE[filter.type]"
              :key="value"
              :value="value"
            >
              {{ label }}
            </option>
          </select>
        </div>
        <div class="col-6 col-xl-4">
          <label class="mb-1">Value</label>
          <div class="d-flex mb-2">
            <div class="row w-100 gx-0">
              <div :class="filter.condition === 'between' ? 'col-6' : 'col-12'">
                <input
                  type="text"
                  class="form-control rounded-0"
                  placeholder="Enter attribute value"
                  v-model="filter.value"
                  :disabled="['attribute_exists', 'attribute_not_exists'].includes(filter.condition)"
                />
              </div>
              <!--  -->
              <div
                class="col-6 ps-2"
                :class="{
                  'd-none': filter.condition !== 'between',
                }"
              >
                <input
                  type="text"
                  class="form-control rounded-0"
                  placeholder="Enter attribute value"
                  v-model="filter.value2"
                />
              </div>
            </div>
            <div class="ms-3 d-none d-xl-block">
              <button
                type="button"
                @click="removeFilter(i)"
                class="btn btn-outline-secondary rounded-0 d-none d-xl-block"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
        <div class="col-12 col-xl-2">
          <button
            type="button"
            @click="removeFilter(i)"
            class="btn btn-outline-secondary rounded-0 mt-1 d-block d-xl-none mt-2 float-end"
          >
            Remove
          </button>
        </div>
      </div>
    </template>

    <button
      type="button"
      class="btn btn-outline-secondary rounded-0 mt-2"
      @click="filters = [...filters, createFilter()]"
    >
      Add Filter
    </button>

    <button
      type="button"
      class="btn btn-outline-secondary rounded-0 mt-2 ms-2"
      @click="filters = [...filters, createFilterGroup()]"
    >
      Add Group
    </button>

    <button
      v-if="isNested"
      type="button"
      class="btn btn-outline-secondary rounded-0 mt-2 ms-2"
      @click="emit('remove')"
    >
      Remove Group
    </button>
  </div>
</template>

<script setup lang="ts">
  import { computed } from "vue";

  import FILTER_CONDITIONS_BY_TYPE from "@/constants/conditions";
  import SearchDropdown from "@/components/common/SearchDropdown.vue";
  import { createFilter, createFilterGroup, isFilterGroup } from "@/utils/filters";
  import type { Filter, FilterGroup as Group, Operator } from "@/utils/filters";

  // The component uses itself for nested groups.
  defineOptions({ name: "FilterGroup" });

  const filters = defineModel<Group["filters"]>("filters", { required: true });
  const operator = defineModel<Operator>("operator", { required: true });

  const props = defineProps<{ attributes: string[]; id: string }>();
  const emit = defineEmits<{ (e: "remove"): void }>();

  const isNested = computed(() => props.id !== "filters");

  const removeFilter = (index: number) => {
    filters.value = filters.value.filter((_filter, i) => i !== index);
  };

  const evaluateValue = (filter: Filter) => {
    if (["attribute_exists", "attribute_not_exists"].includes(filter.condition)) {
      filter.value = "";
      filter.value2 = "";
    }
  };
</script>
