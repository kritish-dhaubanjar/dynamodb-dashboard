import { createRouter, createWebHistory } from "vue-router";

// Each page is loaded when it is first opened.
const EditItem = () => import("@/views/items/EditItem.vue");
const HomeTable = () => import("@/views/items/HomeTable.vue");
const CreateItem = () => import("@/views/items/CreateItem.vue");
const EditTable = () => import("@/views/table/EditTable.vue");
const ConnectDatabase = () => import("@/views/database/ConnectDatabase.vue");
const TableSchema = () => import("@/views/table/TableSchema.vue");
const CreateTable = () => import("@/views/table/CreateTable.vue");
const RestoreTables = () => import("@/views/table/RestoreTables.vue");
const TableTTL = () => import("@/views/table/TableTTL.vue");
const TableStreams = () => import("@/views/table/TableStreams.vue");

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/",
      name: "home",
      component: HomeTable,
      meta: {
        name: "Item",
      },
    },
    {
      path: "/:tableName/edit-item",
      name: "edit-item",
      component: EditItem,
      meta: {
        name: "Item",
      },
    },
    {
      path: "/:tableName/create-item",
      name: "create-item",
      component: CreateItem,
      meta: {
        name: "Item",
      },
    },
    {
      path: "/table/create-table",
      name: "create-table",
      component: CreateTable,
      meta: {
        name: "Tables",
      },
    },
    {
      path: "/table/:tableName/edit-table",
      name: "edit-table",
      component: EditTable,
      meta: {
        name: "Tables",
      },
    },
    {
      path: "/table/:tableName/table-schema",
      name: "table-schema",
      component: TableSchema,
      meta: {
        name: "Tables",
      },
    },
    {
      path: "/table/:tableName/ttl",
      name: "table-ttl",
      component: TableTTL,
      meta: {
        name: "Tables",
      },
    },
    {
      path: "/table/:tableName/streams",
      name: "table-streams",
      component: TableStreams,
      meta: {
        name: "Tables",
      },
    },
    {
      path: "/table/restore-tables",
      name: "restore-tables",
      component: RestoreTables,
      meta: {
        name: "Tables",
      },
    },
    {
      path: "/connect",
      name: "connect",
      component: ConnectDatabase,
      meta: {
        name: "Connect",
      },
    },
    {
      path: "/:catchAll(.*)",
      component: HomeTable,
      meta: {
        name: "Items",
      },
    },
  ],
});

export default router;
