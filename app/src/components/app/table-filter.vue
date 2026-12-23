<template>
  <form
    @submit.stop.prevent="run"
    class="accordion shadow-sm"
    id="scan-query"
  >
    <div class="accordion-item rounded-0 border-0">
      <h2 class="accordion-header">
        <button
          class="accordion-button"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#collapseOne"
          aria-expanded="true"
          aria-controls="collapseOne"
        >
          <div>
            <h5 class="mb-0">Scan/Query Items</h5>
            <small>Scan/query a table or index</small>
          </div>
        </button>
      </h2>
      <div
        id="collapseOne"
        class="accordion-collapse collapse show"
        data-bs-parent="#scan-query"
      >
        <div class="accordion-body">
          <p>Scan/query a table or index</p>

          <div class="d-flex">
            <div
              class="btn-group"
              role="group"
            >
              <button
                type="button"
                @click="setOperation('SCAN')"
                class="btn btn-outline-secondary rounded-0 px-4"
                :class="{ active: operation === 'SCAN' }"
              >
                SCAN
              </button>
              <button
                type="button"
                @click="setOperation('QUERY')"
                class="btn btn-outline-secondary rounded-0 px-4"
                :class="{ active: operation === 'QUERY' }"
              >
                QUERY
              </button>
            </div>

            <select
              class="form-select rounded-0 ms-3"
              :value="indexName"
              @change="updateIndexName"
            >
              <option disabled>Table</option>
              <option :value="table.TableName">&nbsp;&nbsp;&nbsp;&nbsp;{{ TableName }}</option>
              <option disabled>Global Secondary Index</option>
              <option
                :value="gsi.IndexName"
                v-for="gsi of GlobalSecondaryIndexes"
                :key="gsi.IndexName"
              >
                &nbsp;&nbsp;&nbsp;&nbsp;{{ gsi.IndexName }}
              </option>
              <option disabled>Local Secondary Index</option>
              <option
                :value="lsi.IndexName"
                v-for="lsi of LocalSecondaryIndexes"
                :key="lsi.IndexName"
              >
                &nbsp;&nbsp;&nbsp;&nbsp;{{ lsi.IndexName }}
              </option>
            </select>
          </div>

          <br />

          <!-- QUERY -->
          <div v-if="operation === 'QUERY'">
            <div class="row">
              <div class="col-xl-7">
                <div v-if="pk">{{ pk?.AttributeName }} (Partition key)</div>
                <div class="input-group mb-3 mt-1">
                  <span class="input-group-text rounded-0">{{ pk?.AttributeType }}</span>
                  <input
                    placeholder="Enter partition key value"
                    type="text"
                    class="form-control rounded-0"
                    :class="{
                      'is-invalid': Object.keys(errors.keys.pk.value).length,
                    }"
                    required
                    v-model="parameters.keys.pk.value"
                  />

                  <div
                    class="invalid-feedback"
                    v-for="errorMessage of errors.keys.pk.value"
                    :key="errorMessage"
                  >
                    {{ errorMessage }}
                  </div>
                </div>
              </div>
            </div>

            <div
              class="row"
              v-if="sk"
            >
              <div v-if="sk">{{ sk?.AttributeName }} (Sort key)</div>
              <!-- https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Query.html -->
              <div class="col-md-2 col-xl-1">
                <select
                  class="form-select mt-1 rounded-0"
                  v-model="parameters.keys.sk.condition"
                >
                  <option value="=">=</option>
                  <option value="<=">&lt;=</option>
                  <option value="<">&lt;</option>
                  <option value=">=">&gt;=</option>
                  <option value=">">&gt;</option>
                  <option value="between">Between</option>
                  <!-- S only -->
                  <option
                    value="begins_with"
                    v-if="sk?.AttributeType === 'S'"
                  >
                    Begins with
                  </option>
                </select>
              </div>
              <div class="col-md-6 col-xl-4">
                <div class="row">
                  <div :class="parameters.keys.sk.condition === 'between' ? 'col-6' : 'col-12'">
                    <div class="input-group mb-3 mt-1">
                      <span class="input-group-text rounded-0">{{ sk?.AttributeType }}</span>
                      <input
                        type="text"
                        placeholder="Enter sort key value"
                        class="form-control rounded-0"
                        v-model="parameters.keys.sk.value1"
                      />
                    </div>
                  </div>

                  <div
                    class="col-6"
                    v-if="parameters.keys.sk.condition === 'between'"
                  >
                    <div class="input-group mb-3 mt-1">
                      <span class="input-group-text rounded-0">{{ sk?.AttributeType }}</span>
                      <input
                        type="text"
                        placeholder="Enter sort key value"
                        class="form-control rounded-0"
                        v-model="parameters.keys.sk.value2"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div class="col-md-3 col-xl-1">
                <div class="text-nowrap mb-3 pt-1 mt-2">
                  <input
                    v-model="parameters.keys.sk.scanIndexForward"
                    class="form-check-input me-1"
                    type="checkbox"
                    id="scanIndexForward"
                  />
                  <label
                    class="form-check-label"
                    for="scanIndexForward"
                  >
                    Sort ascending
                  </label>
                </div>
              </div>
            </div>
          </div>

          <hr class="my-2" />

          <!-- SCAN -->
          <div
            class="accordion accordion-flush"
            id="filters"
          >
            <div class="accordion-item">
              <h2
                class="accordion-header"
                id="flush-headingOne"
              >
                <button
                  class="accordion-button collapsed bg-transparent ps-0 fw-bold"
                  type="button"
                  data-bs-toggle="collapse"
                  data-bs-target="#flush-collapseOne"
                  aria-expanded="false"
                  aria-controls="flush-collapseOne"
                >
                  Filters
                </button>
              </h2>
              <div
                id="flush-collapseOne"
                ref="collapseRef"
                class="accordion-collapse collapse"
                aria-labelledby="flush-headingOne"
                data-bs-parent="#filters"
              >
                <div class="accordion-body p-0">
                  <FilterGroup
                    id="filters"
                    v-model:filters="parameters.scan"
                    v-model:operator="parameters.operator"
                    :attributes="store.ui.state.table.headers"
                  />
                </div>
              </div>
            </div>
          </div>

          <br />

          <code>
            <pre>{{ dynamodbParameters }}</pre>
          </code>

          <button
            type="submit"
            class="btn btn-primary rounded-0 px-4 mb-2"
          >
            RUN
          </button>

          <button
            type="button"
            class="btn btn-outline-secondary rounded-0 px-4 mb-2 ms-2"
            @click="resetParameters"
          >
            RESET
          </button>
        </div>
      </div>
    </div>
  </form>
</template>

<script setup lang="ts">
  import * as bootstrap from "bootstrap";
  import { useRoute, useRouter } from "vue-router";
  import { generateDynamodbParameters } from "@/utils/table";
  import { createFilter } from "@/utils/filters";
  import type { FilterGroup as Group, Operator } from "@/utils/filters";
  import { computed, inject, onMounted, reactive, ref, watch, watchEffect } from "vue";
  import FilterGroup from "@/components/app/filter-group.vue";

  const route = useRoute();
  const router = useRouter();
  const store: any = inject("store");
  const table = computed(() => store.table.state.Table);

  const KeySchema = computed(() => table.value.KeySchema ?? []);
  const TableName = computed(() => table.value.TableName ?? route.query.tableName);
  const AttributeDefinitions = computed(() => table.value.AttributeDefinitions ?? []);
  const GlobalSecondaryIndexes = computed(() => table.value.GlobalSecondaryIndexes ?? []);
  const LocalSecondaryIndexes = computed(() => table.value.LocalSecondaryIndexes ?? []);

  const pk = computed(() => queryKeySchema.value.find(({ KeyType = "" }) => KeyType === "HASH"));

  const sk = computed(() => queryKeySchema.value.find(({ KeyType = "" }) => KeyType === "RANGE"));

  onMounted(() => {
    if (collapseRef.value) {
      const collapse = new bootstrap.Collapse(collapseRef.value);
      collapse.show();
    }
  });

  const collapseRef = ref(null);
  const operation = ref("");
  const indexName = ref("");
  const parameters = reactive({
    keys: {
      pk: {
        value: "",
        condition: "=",
      },
      sk: {
        value1: "",
        value2: "",
        condition: "=",
        scanIndexForward: true,
      },
    },
    operator: "and" as Operator,
    scan: [createFilter()] as Group["filters"],
  });

  const defaultErrors = {
    keys: {
      pk: {
        value: {} as Record<string, string>,
      },
    },
  };

  const errors = reactive(structuredClone(defaultErrors));

  watchEffect(() => {
    indexName.value = route.query.indexName?.toString() ?? TableName.value;
    operation.value = route.query.operation?.toString();
  });

  watch(
    () => [route.query.tableName],
    ([tableName], [oldTableName]) => {
      if (tableName !== oldTableName) {
        resetParameters();
      }
    },
  );

  watchEffect(() => {
    const queryParameters = route.query.parameters;

    if (queryParameters) {
      try {
        const parsedParameters = JSON.parse(decodeURIComponent(queryParameters.toString()));
        Object.keys(parsedParameters.keys ?? []).forEach((key) => {
          parameters.keys[key] = parsedParameters.keys[key];
        });
        parameters.scan = parsedParameters.scan ?? [];
        parameters.operator = parsedParameters.operator ?? "and";
      } catch (error) {
        console.log(error);
      }
    }
  });

  const queryKeySchema = computed(() => {
    let keySchema = [];

    if (indexName.value === TableName.value) {
      keySchema = KeySchema.value ?? [];
    } else {
      const secondaryIndex = [...GlobalSecondaryIndexes.value, ...LocalSecondaryIndexes.value].find(
        ({ IndexName }: { IndexName: string }) => IndexName === indexName.value,
      );
      keySchema = secondaryIndex?.KeySchema ?? [];
    }

    const keySchemaWithAttributeType = keySchema.map((key) => {
      const { AttributeType } = AttributeDefinitions.value.find(
        (attributeDefinition: any) => key.AttributeName === attributeDefinition.AttributeName,
      );

      return {
        ...key,
        AttributeType,
      };
    });

    return keySchemaWithAttributeType;
  });

  //
  const setOperation = (op) => {
    resetParameters();
    operation.value = op;
  };

  const resetErrors = () => {
    const errorKeys = Object.keys(defaultErrors) as Array<keyof typeof defaultErrors>;

    errorKeys.forEach((key) => {
      Object.assign(errors[key], structuredClone(defaultErrors[key]));
    });
  };

  const resetParameters = (resetOperation = true) => {
    resetErrors();

    if (resetOperation) {
      operation.value = "SCAN";
    }

    parameters.keys.pk = {
      value: "",
      condition: "=",
    };

    parameters.keys.sk = {
      value1: "",
      value2: "",
      condition: "=",
      scanIndexForward: true,
    };

    parameters.operator = "and";
    parameters.scan = [createFilter()];
  };

  const updateIndexName = (e: any) => {
    const resetOperation = false;
    resetParameters(resetOperation);
    indexName.value = e.target.value;
  };

  const validateInput = (input: typeof parameters) => {
    if (!input.keys.pk.value) {
      errors.keys.pk.value.required = "Partition key value is required";

      return false;
    }

    return true;
  };

  const run = async () => {
    const updatedParameters = { ...parameters };

    resetErrors();

    if (operation.value === "SCAN") {
      updatedParameters.keys.pk = {
        value: "",
        condition: "=",
      };

      updatedParameters.keys.sk = {
        value1: "",
        value2: "",
        condition: "=",
        scanIndexForward: true,
      };
    }

    if (operation.value === "QUERY") {
      const isValid = validateInput(parameters);

      if (!isValid) {
        return;
      }
    }

    router.push({
      name: "home",
      params: route.params,
      query: {
        ...route.query,
        requestId: Date.now(),
        operation: operation.value,
        indexName: indexName.value,
        parameters: dynamodbParameters.value ? encodeURIComponent(JSON.stringify(parameters)) : null,
      },
    });
  };

  const dynamodbParameters = computed(() => {
    if (!table.value.TableName) {
      return;
    }

    const preview = generateDynamodbParameters({
      parameters,
      table: table.value,
      indexName: indexName.value,
    });

    if (preview && operation.value === "SCAN") {
      delete preview["KeyConditionExpression"];
      delete preview["ScanIndexForward"];
    }

    if (preview && preview["ScanIndexForward"]) {
      delete preview["ScanIndexForward"];
    }

    return preview && Object.keys(preview).length ? preview : null;
  });
</script>

<style lang="scss" scoped>
  .dropdown-menu {
    z-index: 1028 !important;
    max-height: 200px;
    overflow-y: auto;
  }

  .dropdown-item {
    cursor: pointer;
    &:hover {
      background-color: #f8f9fa;
    }
  }
</style>
