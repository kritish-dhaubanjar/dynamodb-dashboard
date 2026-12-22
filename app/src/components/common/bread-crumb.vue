<template>
  <div class="row">
    <div class="col-12">
      <nav
        style="--bs-breadcrumb-divider: &quot;>&quot;"
        aria-label="breadcrumb"
        class="d-flex justify-content-between"
      >
        <ol class="breadcrumb">
          <li class="breadcrumb-item"><a href="/">DynamoDB</a></li>
          <li class="breadcrumb-item">
            <a
              href="#"
              @click.prevent="cancel"
            >
              {{ route.meta.name }}
            </a>
          </li>
          <li
            class="breadcrumb-item active"
            aria-current="page"
          >
            {{ store.table.state.Table.TableName }}
          </li>
        </ol>
        <div class="d-flex">
          <select
            v-if="connections.length > 1"
            class="form-select form-select-sm rounded-0 w-auto me-3 mb-2"
            aria-label="Connection"
            :title="connections.find(({ id }) => id === connectionId)?.endpoint"
            :value="connectionId"
            @change="(event) => switchConnection((event.target as HTMLSelectElement).value)"
          >
            <option
              v-for="{ id, name } in connections"
              :key="id"
              :value="id"
            >
              {{ name }}
            </option>
          </select>

          <i
            class="bi bi-gear me-3"
            type="button"
            data-bs-toggle="modal"
            data-bs-target="#settings"
          ></i>

          <i
            class="bi bi-bootstrap-reboot me-2"
            type="button"
            @click.prevent="disconnect"
          ></i>

          <i class="bi bi-sun me-1"></i>
          <div class="form-check form-switch">
            <input
              class="form-check-input"
              type="checkbox"
              role="switch"
              @change="(e) => setDarkReader(e.target.checked)"
              :checked="initIsDarkReaderEnabled"
            />
            <i class="bi bi-moon"></i>
          </div>
        </div>
      </nav>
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

    <!-- Modal -->
    <div
      class="modal fade"
      id="settings"
      tabindex="-1"
      aria-hidden="true"
    >
      <form
        class="modal-dialog"
        @submit.prevent="connect"
      >
        <div class="modal-content">
          <div class="modal-header">
            <h1
              class="modal-title fs-5"
              id="exampleModalLabel"
            >
              Settings
            </h1>
            <button
              type="button"
              class="btn-close"
              data-bs-dismiss="modal"
              aria-label="Close"
            ></button>
          </div>
          <div class="modal-body">
            <div class="card-body border-0">
              <ul
                v-if="connections.length > 1"
                class="list-group rounded-0 mb-4"
              >
                <li
                  v-for="{ id, name, endpoint } in connections"
                  :key="id"
                  class="list-group-item d-flex justify-content-between align-items-center"
                >
                  <span class="text-break">
                    <b v-if="id === connectionId">{{ name }}</b>
                    <template v-else>{{ name }}</template>
                    <br />
                    <small class="text-muted">{{ endpoint }}</small>
                  </span>

                  <button
                    v-if="id !== DEFAULT_CONNECTION_ID"
                    type="button"
                    class="btn btn-outline-danger btn-sm rounded-0 ms-3"
                    :aria-label="`Remove ${name}`"
                    @click="removeConnection(id)"
                  >
                    Remove
                  </button>
                </li>
              </ul>

              <div class="mb-3">
                <div class="row mb-3">
                  <div>
                    <label
                      class="form-label"
                      for="connection-name"
                    >
                      Name
                    </label>
                    <input
                      id="connection-name"
                      type="text"
                      maxlength="100"
                      class="form-control rounded-0"
                      placeholder="eg: Staging"
                      v-model="connectionName"
                    />
                    <div class="form-text">
                      With a name, a connection is added and you can switch between them. Without a name, the current
                      connection is changed.
                    </div>
                  </div>
                </div>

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
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button
              type="button"
              class="btn btn-secondary rounded-0"
              data-bs-dismiss="modal"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="btn btn-primary rounded-0"
            >
              Connect
            </button>
          </div>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
  import * as bootstrap from "bootstrap";
  import { useRoute, useRouter } from "vue-router";
  import * as DatabaseService from "@/services/database";
  import SearchDropdown from "@/components/common/SearchDropdown.vue";
  import { inject, onMounted, ref, reactive, computed } from "vue";
  import { AWS_REGIONS, AWS_DYNAMODB_ENDPOINTS } from "@/constants/dynamodb";
  import { DEFAULT_CONNECTION_ID, getConnectionId, selectConnection } from "@/utils/connections";
  import { isDarkReaderEnabled, setDarkReader } from "@/utils/theme";

  const route = useRoute();
  const router = useRouter();
  const store: any = inject("store");
  const initIsDarkReaderEnabled = ref(isDarkReaderEnabled());

  const toastRef = ref();
  const toast = reactive({
    className: "",
    message: "",
  });

  const credentials = reactive({
    AWS_REGION: "",
    AWS_ENDPOINT: "",
    AWS_ACCESS_KEY_ID: "",
    AWS_SESSION_TOKEN: "",
    AWS_SECRET_ACCESS_KEY: "",
  });

  const cancel = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push({ name: "home" });
    }
  };

  const connectionId = getConnectionId();
  const connectionName = ref("");
  const connections = ref<DatabaseService.Connection[]>([]);

  onMounted(async () => {
    try {
      connections.value = await DatabaseService.getConnections();
    } catch {
      // The current connection still works.
    }
  });

  // The databases have different tables, so there is nothing to keep of the current page.
  const switchConnection = (id: string) => {
    selectConnection(id);
    window.location.assign(router.resolve({ name: "home" }).href);
  };

  const removeConnection = async (id: string) => {
    try {
      await DatabaseService.removeConnection(id);

      if (id === connectionId) {
        switchConnection(DEFAULT_CONNECTION_ID);
        return;
      }

      connections.value = connections.value.filter((connection) => connection.id !== id);
    } catch (error) {
      toast.className = "text-bg-danger";
      toast.message = error.response?.data?.message ?? error.message;
      const toastEl = new bootstrap.Toast(toastRef.value, { delay: 1000 });
      setTimeout(() => toastEl.show(), 0);
    }
  };

  const connect = async () => {
    try {
      const name = connectionName.value.trim();

      if (name) {
        const { id } = await DatabaseService.addConnection({ name, credentials });
        switchConnection(id);
        return;
      }

      await DatabaseService.connect({ credentials });
      window.location.reload();
    } catch (error) {
      toast.className = "text-bg-danger";
      toast.message = error.response?.data?.message ?? error.message;
      const toastEl = new bootstrap.Toast(toastRef.value, { delay: 1000 });
      setTimeout(() => toastEl.show(), 0);
    }
  };

  const disconnect = async () => {
    try {
      await DatabaseService.disconnect();
      window.location.reload();
    } catch (error) {
      toast.className = "text-bg-danger";
      toast.message = error.response?.data?.message ?? error.message;
      const toastEl = new bootstrap.Toast(toastRef.value, { delay: 1000 });
      setTimeout(() => toastEl.show(), 0);
    }
  };
</script>
