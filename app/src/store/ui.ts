import { reactive } from "vue";
import { isEmpty } from "lodash-es";
import { generateTableHeaders } from "@/utils/table";

const state = reactive({
  table: {
    page: 1,
    rows: [],
    headers: [] as string[],
    attributes: [] as string[],
    selectedRows: 0,
    count: 0,
    scannedCount: 0,
  },
  isLoading: false,
  connectionError: null as string | null,
});

const setters = {
  setIsLoading: (isLoading: boolean) => {
    state.isLoading = isLoading;
  },
  setConnectionError: (connectionError: string | null) => {
    state.connectionError = connectionError;
  },
  setTable: (table: object, items: [], count = 0, scannedCount = 0) => {
    state.table.rows = items;
    state.table.headers = generateTableHeaders(items, table);

    if (!isEmpty(table)) {
      state.table.count += count;
      state.table.scannedCount += scannedCount;
    } else {
      state.table.count = 0;
      state.table.scannedCount = 0;
    }
  },
  setAttributes: (attributes: string[]) => {
    state.table.attributes = attributes;
  },
  setPage: (page: number) => {
    state.table.page = page;
  },
  setSelectedRows: (selectedRows: number) => {
    state.table.selectedRows = selectedRows;
  },
};

export default {
  state,
  setters,
};
