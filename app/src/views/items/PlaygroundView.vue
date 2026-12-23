<template>
  <h3>Playground</h3>
  <p>
    Scan or query a table with the parameters of DynamoDB. Values are plain JSON, such as
    <code>"1"</code>
    instead of
    <code>{ "S": "1" }</code>
    . Each run sends a single request.
  </p>

  <form
    class="row"
    @submit.prevent="run()"
  >
    <div class="col-xl-6 mb-4">
      <div class="d-flex mb-3">
        <div
          class="btn-group"
          role="group"
        >
          <button
            v-for="name in OPERATIONS"
            :key="name"
            type="button"
            class="btn btn-outline-secondary rounded-0 px-4 text-uppercase"
            :class="{ active: operation === name }"
            :aria-pressed="operation === name"
            @click="operation = name"
          >
            {{ name }}
          </button>
        </div>

        <select
          v-model="tableName"
          class="form-select rounded-0 ms-3"
          aria-label="Table"
        >
          <option
            v-for="name in tableNames"
            :key="name"
            :value="name"
          >
            {{ name }}
          </option>
        </select>
      </div>

      <div class="vh-60">
        <textarea ref="paramsRef" />
      </div>

      <div class="mt-3">
        <button
          type="submit"
          class="btn btn-primary rounded-0 px-4"
          :disabled="!tableName || store.ui.state.isLoading"
        >
          RUN
        </button>

        <button
          type="button"
          class="btn btn-outline-secondary rounded-0 px-4 ms-2"
          :disabled="!next || store.ui.state.isLoading"
          @click="run(next)"
        >
          NEXT PAGE
        </button>
      </div>
    </div>

    <div class="col-xl-6 mb-4">
      <div
        class="summary mb-3 d-flex align-items-center"
        role="status"
      >
        <template v-if="result">
          Items returned: {{ result.Count }} • Items scanned: {{ result.ScannedCount }}
          <template v-if="result.LastEvaluatedKey">• More items available</template>
        </template>
      </div>

      <div
        v-if="errorMsg"
        class="alert alert-danger rounded-0"
        role="alert"
      >
        {{ errorMsg }}
      </div>

      <div class="vh-60">
        <textarea ref="resultRef" />
      </div>
    </div>
  </form>
</template>

<script setup lang="ts">
  import { useRoute } from "vue-router";
  import { inject, onBeforeUnmount, onMounted, ref, watch } from "vue";

  import codeMirrorConfig from "./codeMirrorConfig";
  import { executeItems } from "@/services/item";
  import { getTable, getTables } from "@/services/table";
  import { createExampleParams, describeError, parseParams } from "@/utils/playground";
  import type { Operation } from "@/utils/playground";

  type Request = { tableName: string; operation: Operation; params: object };

  const OPERATIONS: Operation[] = ["scan", "query"];

  const route = useRoute();
  const store: any = inject("store");

  const paramsRef = ref<HTMLTextAreaElement | null>(null);
  const resultRef = ref<HTMLTextAreaElement | null>(null);

  const operation = ref<Operation>("scan");
  const tableName = ref("");
  const tableNames = ref<string[]>([]);
  const params = ref("");
  const errorMsg = ref("");
  const result = ref<any>(null);
  const next = ref<Request | undefined>();

  let example = "";
  let paramsEditor: ReturnType<typeof codeMirrorConfig>;
  let resultEditor: ReturnType<typeof codeMirrorConfig>;

  const setText = (editor: typeof paramsEditor, text: string) => {
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: text } });
  };

  const run = async (request?: Request) => {
    errorMsg.value = "";
    result.value = null;
    next.value = undefined;
    setText(resultEditor, "");

    try {
      if (!request) {
        const input = parseParams(params.value);

        request = {
          tableName: input.tableName ?? tableName.value,
          operation: operation.value,
          params: input.params,
        };
      }

      const data = await executeItems(request.tableName, request.operation, request.params);

      result.value = data;
      setText(resultEditor, JSON.stringify(data, null, 2));

      if (data.LastEvaluatedKey) {
        next.value = { ...request, params: { ...request.params, ExclusiveStartKey: data.LastEvaluatedKey } };
      }
    } catch (error) {
      errorMsg.value = describeError(error);
    }
  };

  watch([tableName, operation], async ([name, selectedOperation]) => {
    try {
      const table = await getTable(name);

      // The selection can change again while the table is loading.
      if (name !== tableName.value || selectedOperation !== operation.value) return;

      store.table.setters.setTable(table);

      // Parameters that were edited are kept.
      if (params.value !== example) return;

      example = JSON.stringify(createExampleParams(selectedOperation, table), null, 2);
      setText(paramsEditor, example);
    } catch (error) {
      errorMsg.value = describeError(error);
    }
  });

  onMounted(async () => {
    paramsEditor = codeMirrorConfig(paramsRef, params);
    resultEditor = codeMirrorConfig(resultRef, null, true);
    setText(paramsEditor, "");
    setText(resultEditor, "");

    try {
      tableNames.value = await getTables();

      const name = route.query.tableName?.toString() ?? "";
      tableName.value = tableNames.value.includes(name) ? name : (tableNames.value[0] ?? "");
    } catch (error) {
      errorMsg.value = describeError(error);
    }
  });

  onBeforeUnmount(() => {
    paramsEditor.destroy();
    resultEditor.destroy();
  });
</script>

<style scoped>
  .summary {
    min-height: 38px;
  }
</style>
