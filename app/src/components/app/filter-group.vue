<template>
  <div :class="isRoot ? '' : 'border rounded-0 p-2 mb-2'">
    <div class="d-flex align-items-center mb-2">
      <label class="me-2 mb-0">Match</label>
      <select
        class="form-select rounded-0 w-auto"
        v-model="group.operator"
      >
        <option value="and">ALL (AND)</option>
        <option value="or">ANY (OR)</option>
      </select>
    </div>

    <template
      v-for="(item, i) of group.items"
      :key="i"
    >
      <FilterGroup
        v-if="item.items"
        :group="item"
        :headers="headers"
        @remove="removeItem(i)"
      />

      <div
        v-else
        class="row"
      >
        <div class="col-6 col-xl-2">
          <label class="mb-1">Attribute Name</label>
          <SearchDropdown
            v-model="item.name"
            :items="headers"
            placeholder="Enter attribute name"
            @select="(value) => (item.name = value)"
          />
        </div>
        <div class="col-6 col-xl-2">
          <label class="mb-1">Condition</label>
          <select
            class="form-select mb-1 rounded-0"
            v-model="item.condition"
            @change="evaluateValue(item)"
          >
            <option
              v-for="{ label, value } of conditionsFor(item.type)"
              :key="value"
              :value="value"
            >
              {{ label }}
            </option>
          </select>
        </div>
        <div class="col-6 col-xl-2">
          <label class="mb-1">Type</label>
          <select
            class="form-select mb-1 rounded-0"
            v-model="item.type"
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
        <div class="col-6 col-xl-4">
          <label class="mb-1">Value</label>
          <div class="d-flex mb-2">
            <div class="row w-100 gx-0">
              <div :class="item.condition === 'between' ? 'col-6' : 'col-12'">
                <input
                  type="text"
                  class="form-control rounded-0"
                  placeholder="Enter attribute value"
                  v-model="item.value"
                  :disabled="['attribute_exists', 'attribute_not_exists'].includes(item.condition)"
                />
              </div>
              <div
                class="col-6 ps-2"
                :class="{ 'd-none': item.condition !== 'between' }"
              >
                <input
                  type="text"
                  class="form-control rounded-0"
                  placeholder="Enter attribute value"
                  v-model="item.value2"
                />
              </div>
            </div>
            <div class="ms-3 d-none d-xl-block">
              <button
                type="button"
                @click="removeItem(i)"
                class="btn btn-outline-danger rounded-0 d-none d-xl-block"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
        <div class="col-12 col-xl-2">
          <button
            type="button"
            @click="removeItem(i)"
            class="btn btn-outline-danger rounded-0 mt-2 mb-2 d-block d-xl-none"
          >
            Remove
          </button>
        </div>
      </div>
    </template>

    <div class="mt-2">
      <button
        type="button"
        class="btn btn-outline-secondary rounded-0"
        @click="addFilter"
      >
        Add Filter
      </button>
      <button
        type="button"
        class="btn btn-outline-secondary rounded-0 ms-2"
        @click="addGroup"
      >
        Add Group
      </button>
      <button
        v-if="!isRoot"
        type="button"
        class="btn btn-outline-danger rounded-0 ms-2"
        @click="emit('remove')"
      >
        Remove Group
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
  import FILTER_CONDITIONS_BY_TYPE from "@/constants/conditions";
  import SearchDropdown from "@/components/common/SearchDropdown.vue";

  defineOptions({ name: "FilterGroup" });

  const props = defineProps<{
    group: { operator: "and" | "or"; items: any[] };
    headers: string[];
    isRoot?: boolean;
  }>();

  const emit = defineEmits<{
    (e: "remove"): void;
  }>();

  const conditionsFor = (type: string) => {
    return FILTER_CONDITIONS_BY_TYPE[type as keyof typeof FILTER_CONDITIONS_BY_TYPE] ?? [];
  };

  const newFilter = () => {
    return {
      name: "",
      type: "S",
      value: "",
      value2: "",
      condition: "=",
    };
  };

  const addFilter = () => {
    props.group.items.push(newFilter());
  };

  const addGroup = () => {
    props.group.items.push({ operator: "and", items: [newFilter()] });
  };

  const removeItem = (index: number) => {
    props.group.items.splice(index, 1);
  };

  const evaluateValue = (item: any) => {
    if (["attribute_exists", "attribute_not_exists"].includes(item.condition)) {
      item.value = "";
      item.value2 = "";
    }
  };
</script>
