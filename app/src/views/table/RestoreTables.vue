<template>
  <div class="row">
    <div class="col-12">
      <h3 class="mb-3">Restore tables</h3>

      <div class="row align-items-stretch">
        <div class="col-4">
          <div class="card rounded-0 border-0 shadow-sm h-100">
            <div class="card-header py-3 border-0">
              <h4 class="mb-1">Command line or programmatic access</h4>
              <small>Temporary credentials of an IAM role for CLI or programmatic access to an AWS account.</small>
            </div>
            <div class="card-body border-0">
              <form @submit.prevent="explore">
                <div class="row mb-3">
                  <div>
                    <label class="form-label">
                      AWS Region *
                      <br />
                    </label>

                    <SearchDropdown
                      v-model="credentials.AWS_REGION"
                      :items="AWS_REGIONS"
                      placeholder="eg: us-west-2"
                      id="dropdown-input-toggle-aws-region"
                      @select="(value) => (credentials.AWS_REGION = value)"
                    />
                  </div>
                </div>

                <div class="row mb-3">
                  <div>
                    <label class="form-label">
                      AWS DynamoDB Endpoint *
                      <br />
                    </label>

                    <SearchDropdown
                      v-model="credentials.AWS_ENDPOINT"
                      :items="AWS_DYNAMODB_ENDPOINTS"
                      placeholder="eg: https://dynamodb.us-west-2.amazonaws.com"
                      id="dropdown-input-toggle-aws-dynamodb"
                      @select="(value) => (credentials.AWS_ENDPOINT = value)"
                    />
                  </div>
                </div>

                <div class="row mb-3">
                  <div>
                    <label class="form-label">
                      AWS Access Key Id *
                      <br />
                    </label>
                    <input
                      required
                      type="text"
                      class="form-control rounded-0"
                      placeholder="eg: AKIAIOSFODNN7EXAMPLE"
                      v-model="credentials.AWS_ACCESS_KEY_ID"
                    />
                  </div>
                </div>

                <div class="row mb-3">
                  <div>
                    <label class="form-label">
                      AWS Secret access key *
                      <br />
                    </label>
                    <input
                      required
                      type="text"
                      class="form-control rounded-0"
                      placeholder="eg: wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
                      v-model="credentials.AWS_SECRET_ACCESS_KEY"
                    />
                  </div>
                </div>

                <div class="row mb-3">
                  <div>
                    <label class="form-label">
                      AWS session token
                      <br />
                    </label>
                    <input
                      type="text"
                      class="form-control rounded-0"
                      placeholder="eg: FQoGZXIvYXdzENv//////////wEaDEeLj11xTbnBk6azRCKsAacCiJK85DSXExJ81GtHrkEyev8eedQcFY4EoM00PsD1FAEMOfzQclVEFsoh9Y4ZHUjgGmCPRUnYCLNc2NnHkadvmI+MT7jRRa1Mo2HA/HYStOOwEyfXFYG91MNj9rVXXXXXXXXA6+7FF6jcxj3cr1U9CDB9hjW+jGq4UgjxXXXXXXXCoIidDjl4Z911zIzP/Q+FYA1R2CUz5Y32EUaMzR+bQvmheUolLOq3wU="
                      v-model="credentials.AWS_SESSION_TOKEN"
                    />
                  </div>
                </div>

                <div class="d-flex justify-content-end mt-5">
                  <button
                    type="button"
                    class="btn btn-secondary rounded-0 me-2"
                    @click="cancel"
                  >
                    Cancel
                  </button>

                  <button
                    class="btn btn-primary rounded-0"
                    type="submit"
                  >
                    <span
                      class="spinner-grow spinner-grow-sm me-1"
                      role="status"
                      aria-hidden="true"
                      v-if="store.ui.state.isLoading"
                    ></span>
                    <span class="visually-hidden">Loading...</span>
                    Explore Tables
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div class="col-8">
          <div class="card rounded-0 border-0 shadow-sm h-100">
            <div class="card-header py-3 border-0">
              <h4 class="mb-1">Tables</h4>
              <small>
                These changes are destructive. This means that the table schemas and all data in the tables will be
                deleted and refreshed from the source table.
              </small>
            </div>
            <div class="card-body border-0 table-list">
              <div class="row">
                <div class="col-6">
                  <ul class="list-group rounded-0">
                    <li class="list-group-item pt-3">
                      <div class="input-group mb-3 flex-row-reverse">
                        <input
                          type="text"
                          class="form-control rounded-0 border-start-0"
                          placeholder="Find tables by table name"
                          v-model="remoteTableSearch"
                        />
                        <span class="input-group-text bg-white rounded-0 border-end-0 pe-0">
                          <i class="bi bi-search"></i>
                        </span>
                      </div>
                    </li>

                    <li class="table-container overflow-scroll list-group-item p-0">
                      <table class="table table-bordered mb-0">
                        <thead class="sticky-top bg-light shadow-sm">
                          <tr class="border-top-0">
                            <th
                              scope="col"
                              class="checkbox-container border-start-0"
                            >
                              <input
                                class="form-check-input mt-1"
                                type="checkbox"
                                value=""
                                :checked="localTables.length > 0"
                                :indeterminate="localTables.length > 0 && localTables.length < remoteTables.length"
                                @change="localTables = localTables.length ? [] : remoteTables"
                              />
                            </th>
                            <th
                              scope="col"
                              class="border-end-0"
                            >
                              Export Tables
                            </th>
                            <th
                              scope="col"
                              class="border-end-0"
                            ></th>
                            <th
                              scope="col"
                              class="border-end-0"
                            ></th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr
                            v-for="table in remoteTables.filter((t) =>
                              t.source.toLowerCase().includes(remoteTableSearch.toLowerCase()),
                            )"
                            :key="table"
                          >
                            <th
                              scope="row"
                              class="border-start-0"
                              @click="toggle(table)"
                            >
                              <input
                                class="form-check-input mt-1"
                                type="checkbox"
                                :checked="Boolean(find(localTables, table))"
                              />
                            </th>
                            <td
                              @click="toggle(table)"
                              class="border-end-0"
                            >
                              {{ table.source }}
                            </td>

                            <td class="border-end-0 w-30px">
                              <i class="bi bi-arrow-right" />
                            </td>

                            <td class="border-end-0 p-0">
                              <input
                                v-model="table.target"
                                type="text"
                                class="form-control rounded-0 border-0 min-w-max-content"
                              />
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </li>
                  </ul>
                </div>

                <div class="col-6">
                  <ul class="list-group rounded-0">
                    <li class="list-group-item pt-3">
                      <div class="input-group mb-3 flex-row-reverse">
                        <input
                          type="text"
                          class="form-control rounded-0 border-start-0"
                          placeholder="Find tables by table name"
                          v-model="localTableSearch"
                        />
                        <span class="input-group-text bg-white rounded-0 border-end-0 pe-0">
                          <i class="bi bi-search"></i>
                        </span>
                      </div>
                    </li>

                    <li class="table-container overflow-scroll list-group-item p-0">
                      <table class="table table-bordered mb-0">
                        <thead class="sticky-top bg-light shadow-sm">
                          <tr class="border-top-0">
                            <th
                              scope="col"
                              class="checkbox-container border-start-0"
                            >
                              <input
                                class="form-check-input mt-1"
                                type="checkbox"
                                value=""
                                :checked="localTables.length > 0"
                                @change="localTables = []"
                              />
                            </th>
                            <th
                              scope="col"
                              class="border-end-0"
                            >
                              Import Tables
                            </th>
                            <th
                              scope="col"
                              class="border-end-0"
                            ></th>
                            <th
                              scope="col"
                              class="border-end-0"
                            ></th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr
                            @click="toggle(table)"
                            v-for="table in localTables.filter((t) =>
                              t.source.toLowerCase().includes(localTableSearch.toLowerCase()),
                            )"
                            :key="table"
                          >
                            <th
                              scope="row"
                              class="border-start-0"
                            >
                              <input
                                class="form-check-input mt-1"
                                type="checkbox"
                                checked
                              />
                            </th>
                            <td>{{ table.source }}</td>

                            <td class="border-end-0 w-30px">
                              <i class="bi bi-arrow-right" />
                            </td>

                            <td class="border-end-0">
                              <div class="d-flex align-items-center">
                                <div class="w-100">
                                  {{ table.target }}

                                  <div
                                    v-if="
                                      progress.get(table.source) === EVENTS.BEGIN ||
                                      Number.isFinite(progress.get(table.source))
                                    "
                                    class="progress mt-2 me-3"
                                    role="progressbar"
                                    style="height: 4px"
                                  >
                                    <div
                                      class="progress-bar"
                                      :style="`width: ${progress.get(table.source)}%`"
                                    ></div>
                                  </div>
                                </div>

                                <div
                                  v-if="progress.get(table.source) === false"
                                  class="spinner-grow text-warning spinner-grow-sm float-end"
                                  role="status"
                                >
                                  <span class="visually-hidden">Loading...</span>
                                </div>

                                <div
                                  v-if="
                                    progress.get(table.source) === EVENTS.BEGIN ||
                                    Number.isFinite(progress.get(table.source))
                                  "
                                  class="spinner-border spinner-border-sm float-end"
                                  role="status"
                                >
                                  <span class="visually-hidden">Loading...</span>
                                </div>

                                <i
                                  class="bi bi-check-circle float-end text-success"
                                  v-if="progress.get(table.source) === EVENTS.SUCCESS"
                                ></i>
                                <i
                                  class="bi bi-exclamation-circle float-end text-danger"
                                  v-if="progress.get(table.source) === EVENTS.FAILURE"
                                ></i>
                              </div>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </li>
                  </ul>
                </div>
              </div>

              <!-- Prefix Update Section -->
              <div class="row mt-3">
                <div class="col-6">
                  <div class="d-flex align-items-center gap-2 p-2 bg-light border rounded-0">
                    <small class="text-muted me-2">Update Table Prefix:</small>
                    <input
                      type="text"
                      class="form-control form-control-sm rounded-0"
                      placeholder="Source Prefix (eg: dev_)"
                      v-model="prefixUpdate.oldPrefix"
                      style="flex: 1"
                    />
                    <i class="bi bi-arrow-right text-muted"></i>
                    <input
                      type="text"
                      class="form-control form-control-sm rounded-0"
                      placeholder="Target prefix (eg: qa_)"
                      v-model="prefixUpdate.newPrefix"
                      style="flex: 1"
                    />
                    <button
                      type="button"
                      class="btn btn-sm btn-primary rounded-0 px-2"
                      @click="updateTablePrefixes"
                      :disabled="!prefixUpdate.oldPrefix || !prefixUpdate.newPrefix || localTables.length === 0"
                      title="Update table prefixes"
                    >
                      <i class="bi bi-arrow-repeat"></i>
                    </button>
                  </div>
                </div>
              </div>

              <div class="row mt-3">
                <div class="col-6">
                  <div class="d-flex gap-2">
                    <input
                      class="form-check-input mt-1"
                      type="checkbox"
                      id="schema"
                      v-model="isSchemaOnly"
                    />

                    <label
                      class="form-check-label"
                      for="schema"
                    >
                      Restore database schema only
                    </label>
                  </div>
                </div>
              </div>

              <div class="d-flex justify-content-end mt-5">
                <button
                  type="button"
                  class="btn btn-secondary rounded-0 me-2"
                  @click="cancel"
                >
                  Cancel
                </button>

                <button
                  class="btn btn-danger rounded-0"
                  type="button"
                  @click="restore"
                >
                  <span
                    class="spinner-grow spinner-grow-sm me-1"
                    role="status"
                    aria-hidden="true"
                    v-if="store.ui.state.isLoading"
                  ></span>
                  <span class="visually-hidden">Loading...</span>
                  Restore Tables
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Toast -->
      <div class="toast-container position-fixed top-0 start-50 translate-middle-x p-3">
        <div
          class="toast align-items-center border-0"
          :class="toast.className"
          role="alert"
          aria-live="assertive"
          aria-atomic="true"
          ref="toastRef"
        >
          <div class="d-flex">
            <div class="toast-body">{{ toast.message }}</div>
            <button
              type="button"
              class="btn-close btn-close-white me-2 m-auto"
              data-bs-dismiss="toast"
              aria-label="Close"
            ></button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
  import axios from "axios";
  import { find } from "lodash-es";
  import * as bootstrap from "bootstrap";
  import { useRouter } from "vue-router";
  import ROUTES from "@/constants/routes";
  import { EVENTS } from "@/constants/event";
  import { onMounted, computed, inject, reactive, ref } from "vue";
  import { generateString, interpolate } from "@/utils/string";
  import { getRemoteTables, restoreTables } from "@/services/table";
  import { AWS_REGIONS, AWS_DYNAMODB_ENDPOINTS } from "@/constants/dynamodb";
  import SearchDropdown from "@/components/common/SearchDropdown.vue";

  const store: any = inject("store");

  onMounted(() => {
    store.table.setters.setTable({ TableName: "Restore Table" });
  });

  const isSchemaOnly = ref(false);
  const remoteTableSearch = ref("");
  const localTableSearch = ref("");
  const remoteTables = ref([]);
  const localTables = ref([]);

  const progress = ref(new Map());

  const activeRestores = new Set<string>();

  const prefixUpdate = reactive({
    oldPrefix: "",
    newPrefix: "",
  });

  const credentials = reactive({
    AWS_REGION: "",
    AWS_ENDPOINT: "",
    AWS_ACCESS_KEY_ID: "",
    AWS_SESSION_TOKEN: "",
    AWS_SECRET_ACCESS_KEY: "",
  });

  const router = useRouter();

  const toastRef = ref();
  const toast = reactive({
    className: "",
    message: "",
  });

  const explore = async () => {
    progress.value = new Map();

    try {
      const tables = await getRemoteTables({ credentials });

      remoteTables.value = tables.map((name) => ({ source: name, target: name }));
      localTables.value = [];
    } catch (error) {
      toast.className = "text-bg-danger";
      toast.message = error.response?.data?.message ?? error.message;
      const toastEl = new bootstrap.Toast(toastRef.value, { delay: 1000 });
      setTimeout(() => toastEl.show(), 0);
    }
  };

  const sseOnMessageHandler = (sse, uid, { data }) => {
    const payload = JSON.parse(data);

    const { event } = payload;

    if (event === EVENTS.ACK) {
      (async () => {
        try {
          await restoreTables(uid, { credentials, tables: localTables.value, isSchemaOnly: isSchemaOnly.value });
        } catch (error) {
          toast.className = "text-bg-danger";
          toast.message = error.response?.data?.message ?? error.message;
          const toastEl = new bootstrap.Toast(toastRef.value, { delay: 1000 });
          setTimeout(() => toastEl.show(), 0);

          progress.value = new Map();
          activeRestores.delete(uid);
          sse.close();
        }
      })();
    }

    if (event === EVENTS.CLOSE) {
      activeRestores.delete(uid);
      return sse.close();
    }

    if (event === EVENTS.BEGIN) {
      const { tableName } = payload;
      progress.value.set(tableName, EVENTS.BEGIN);
      return;
    }

    if (event === EVENTS.PROGRESS) {
      const { tableName, data } = payload;
      const percentage = Math.ceil((data[0] / data[1]) * 100);
      progress.value.set(tableName, percentage);
      return;
    }

    if (event === EVENTS.FAILURE) {
      const { tableName, error } = payload;
      progress.value.set(tableName, EVENTS.FAILURE);

      toast.className = "text-bg-danger";
      toast.message = error.response?.data?.message ?? error.message;
      const toastEl = new bootstrap.Toast(toastRef.value, { delay: 5000 });
      setTimeout(() => toastEl.show(), 0);
      return;
    }

    if (event === EVENTS.SUCCESS) {
      const { tableName } = payload;
      progress.value.set(tableName, EVENTS.SUCCESS);
    }
  };

  const restore = async () => {
    Object.values(localTables.value).map((table) => progress.value.set(table.source, false));

    const uid = generateString(32);
    activeRestores.add(uid);

    const eventSourceURL = interpolate(`${axios.defaults.baseURL}${ROUTES.DATABASE.STREAM}`, { uid });

    const sse = new EventSource(eventSourceURL);

    sse.onerror = sse.close;
    sse.onmessage = (payload) => sseOnMessageHandler(sse, uid, payload);
  };

  const toggle = (table) => {
    const shouldRestore = Boolean(find(localTables.value, table));

    localTables.value = shouldRestore
      ? localTables.value.filter((t) => t.source !== table.source)
      : [...localTables.value, table];
  };

  const updateTablePrefixes = () => {
    const { oldPrefix, newPrefix } = prefixUpdate;

    if (!oldPrefix || !newPrefix) return;

    localTables.value.forEach((table) => {
      if (table.target.startsWith(oldPrefix)) {
        table.target = newPrefix + table.target.substring(oldPrefix.length);
      }
    });

    // Also update the corresponding remote tables
    remoteTables.value.forEach((table) => {
      const localTable = find(localTables.value, { source: table.source });
      if (localTable && table.target.startsWith(oldPrefix)) {
        table.target = newPrefix + table.target.substring(oldPrefix.length);
      }
    });

    // Show success message
    toast.className = "text-bg-success";
    toast.message = `Updated prefixes from "${oldPrefix}" to "${newPrefix}" for ${localTables.value.length} selected tables`;
    const toastEl = new bootstrap.Toast(toastRef.value, { delay: 2000 });
    setTimeout(() => toastEl.show(), 0);
  };

  const abort = () => {
    activeRestores.forEach((uid) => {
      navigator.sendBeacon(`${axios.defaults.baseURL}${interpolate(ROUTES.DATABASE.ABORT, { uid })}`);
    });
  };

  const cancel = () => {
    abort();

    if (window.history.length > 1) {
      router.back();
    } else {
      router.push({ name: "home" });
    }
  };

  window.addEventListener("beforeunload", abort);
</script>

<style scoped>
  .table-list {
    min-height: 600px;
    max-height: 600px;
  }

  .table-container {
    min-height: 335px;
    max-height: 335px;
    /* overflow-x: hidden !important; */
  }

  .checkbox-container {
    width: 36px;
  }

  .dropdown-menu {
    max-height: 512px;
    overflow-y: scroll;
    overflow-x: hidden;
  }

  .w-30px {
    width: 30px;
    max-width: 30px;
  }

  .min-w-max-content {
    min-width: max-content;
  }
</style>
