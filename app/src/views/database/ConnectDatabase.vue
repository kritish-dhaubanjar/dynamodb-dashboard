<template>
  <div class="row justify-content-center">
    <div class="col-12 col-lg-8 col-xl-6">
      <div
        v-if="isChecking"
        class="text-center py-5"
      >
        <div
          class="spinner-border text-primary"
          role="status"
        >
          <span class="visually-hidden">Loading...</span>
        </div>
      </div>

      <div
        v-else
        class="card rounded-0 border-0 shadow-sm"
      >
        <div class="card-header bg-white border-0 pt-5 pb-2 text-center">
          <img
            :src="logo"
            alt="DynamoDB Dashboard"
            class="connect-logo mb-3"
          />
          <h1 class="fs-4 mb-1">Connect to DynamoDB</h1>
          <small class="text-muted">
            Enter the AWS credentials and endpoint of the DynamoDB instance you want to manage.
          </small>
        </div>

        <form
          class="card-body"
          @submit.prevent="connect"
        >
          <div
            v-if="connectionError"
            class="alert alert-danger rounded-0"
            role="alert"
          >
            <b>Could not load tables.</b>
            <br />
            <small>{{ connectionError }}</small>
          </div>

          <div class="mb-3">
            <label class="form-label">
              AWS Region *
              <br />
            </label>

            <SearchDropdown
              v-model="credentials.AWS_REGION"
              :items="AWS_REGIONS"
              placeholder="eg: us-west-2"
              id="connect-aws-region"
              required
              @select="(value) => (credentials.AWS_REGION = value)"
            />
          </div>

          <div class="mb-3">
            <label class="form-label">
              AWS DynamoDB Endpoint *
              <br />
            </label>

            <SearchDropdown
              v-model="credentials.AWS_ENDPOINT"
              :items="AWS_DYNAMODB_ENDPOINTS"
              placeholder="eg: https://dynamodb.us-west-2.amazonaws.com"
              id="connect-aws-endpoint"
              required
              @select="(value) => (credentials.AWS_ENDPOINT = value)"
            />
          </div>

          <div class="mb-3">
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

          <div class="mb-3">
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

          <div class="mb-3">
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

          <div class="d-flex justify-content-end pt-3">
            <button
              v-if="getConnectionId() !== DEFAULT_CONNECTION_ID"
              type="button"
              class="btn btn-link me-auto"
              @click="useDefaultConnection"
            >
              Use the default connection
            </button>

            <button
              type="submit"
              class="btn btn-primary rounded-0"
              :disabled="store.ui.state.isLoading"
            >
              <span
                v-if="store.ui.state.isLoading"
                class="spinner-grow spinner-grow-sm me-1"
                role="status"
                aria-hidden="true"
              ></span>
              <span class="visually-hidden">Loading...</span>
              Connect
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { computed, inject, onBeforeMount, reactive, ref } from "vue";
  import { useRoute, useRouter } from "vue-router";

  import logo from "@/assets/logo.svg";
  import * as DatabaseService from "@/services/database";
  import { getTables } from "@/services/table";
  import { AWS_REGIONS, AWS_DYNAMODB_ENDPOINTS } from "@/constants/dynamodb";
  import { getErrorMessage } from "@/utils/connection";
  import { DEFAULT_CONNECTION_ID, getConnectionId, selectConnection } from "@/utils/connections";
  import SearchDropdown from "@/components/common/SearchDropdown.vue";

  const route = useRoute();
  const router = useRouter();
  const store: any = inject("store");

  const connectError = ref<string | null>(null);
  const isChecking = ref(true);

  const connectionError = computed<string | null>(() => connectError.value ?? store.ui.state.connectionError);

  const credentials = reactive({
    AWS_REGION: "",
    AWS_ENDPOINT: "",
    AWS_ACCESS_KEY_ID: "",
    AWS_SESSION_TOKEN: "",
    AWS_SECRET_ACCESS_KEY: "",
  });

  const getRedirect = (): string => {
    const redirect = route.query.redirect;

    if (typeof redirect === "string" && redirect.startsWith("/") && !redirect.startsWith("//")) {
      return redirect;
    }

    return "/";
  };

  onBeforeMount(async () => {
    try {
      await getTables();
      router.replace({ name: "home" });
    } catch {
      isChecking.value = false;
    }
  });

  const useDefaultConnection = () => {
    selectConnection(DEFAULT_CONNECTION_ID);
    window.location.assign(router.resolve({ name: "home" }).href);
  };

  const connect = async () => {
    connectError.value = null;
    store.ui.setters.setConnectionError(null);

    try {
      await DatabaseService.connect({ credentials });
      await getTables();

      store.ui.setters.setConnectionError(null);
      router.replace(getRedirect());
    } catch (error: any) {
      connectError.value = getErrorMessage(error);
    }
  };
</script>

<style lang="scss" scoped>
  .connect-logo {
    width: 64px;
    height: 64px;
    object-fit: contain;
  }
</style>
