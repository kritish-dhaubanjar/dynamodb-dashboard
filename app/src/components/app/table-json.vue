<template>
  <div class="card rounded-0 border-0 shadow-sm">
    <div class="card-header py-3 border-0">
      <h4 class="mb-1">Table definition</h4>
      <small>
        Paste or open the JSON of a table: the input of
        <code>aws dynamodb create-table</code>
        , the output of
        <code>aws dynamodb describe-table</code>
        , or a schema copied from "View Table Schema".
      </small>
    </div>

    <div class="card-body border-0">
      <label
        for="table-json-file"
        class="form-label"
      >
        Open a file
      </label>
      <input
        id="table-json-file"
        type="file"
        accept=".json,application/json"
        class="form-control rounded-0 mb-3"
        @change="open"
      />

      <div class="editor">
        <textarea ref="textAreaRef" />
      </div>

      <div
        v-if="error"
        class="alert alert-danger rounded-0 mt-3 mb-0"
      >
        {{ error }}
      </div>

      <div
        v-if="ignored.length"
        class="alert alert-warning rounded-0 mt-3 mb-0"
      >
        These settings are not supported and will not be applied: {{ ignored.join(", ") }}.
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
  import { onMounted, ref, watch } from "vue";
  import type { EditorView } from "@codemirror/view";

  import { parseTableConfig } from "@/utils/tableConfig";
  import codeMirrorConfig from "@/views/items/codeMirrorConfig";

  const props = defineProps<{
    // The definition to start from
    initial: object;
  }>();

  // The parameters to create the table with, or null if the definition is not valid
  const emit = defineEmits<{ change: [parameters: object | null] }>();

  const text = ref(JSON.stringify(props.initial, null, 2));
  const error = ref("");
  const ignored = ref<string[]>([]);

  const textAreaRef = ref(null);
  let editor: EditorView;

  onMounted(() => {
    const initial = text.value;

    editor = codeMirrorConfig(textAreaRef, text);
    setText(initial);
  });

  const setText = (value: string) => {
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
  };

  const open = async (event: Event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (file) setText(await file.text());

    // So that the same file can be opened again
    input.value = "";
  };

  watch(
    text,
    (value) => {
      try {
        const config = parseTableConfig(value);

        error.value = "";
        ignored.value = config.ignored;
        emit("change", config.parameters);
      } catch (err) {
        error.value = (err as Error).message;
        ignored.value = [];
        emit("change", null);
      }
    },
    { immediate: true },
  );
</script>

<style scoped>
  .editor {
    height: 480px;
  }
</style>
