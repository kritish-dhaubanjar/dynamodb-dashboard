const routes = {
  TABLE: {
    ALL: "/tables",
    CREATE: "/tables",
    GET: "/tables/:tableName",
    DELETE: "/tables/:tableName",
    UPDATE: "/tables/:tableName",
    TRUNCATE: "/tables/:tableName/truncate",
    DESCRIBE: "/tables/:tableName/describe",
    TTL: "/tables/:tableName/time-to-live",
    STREAM: "/tables/:tableName/stream",
  },
  DATABASE: {
    ALL: "/database/tables",
    RESTORE: "/database/restore/:uid",
    STREAM: "/database/stream/:uid",
    CONNECT: "/database/connect",
    CONNECTIONS: "/database/connections",
    CONNECTION: "/database/connections/:id",
    DISCONNECT: "/database/disconnect",
    ABORT: "/database/restore/abort",
  },
  ITEM: {
    CREATE: "/tables/:tableName/items",
    GET: "/tables/:tableName/items/get",
    UPDATE: "/tables/:tableName/items",
    SCAN: "/tables/:tableName/items/scan",
    QUERY: "/tables/:tableName/items/query",
    COUNT: "/tables/:tableName/items/count",
    TRUNCATE: "/tables/:tableName/items/truncate",
    DELETE: "/tables/:tableName/items/delete",
    UPLOAD: "/tables/:tableName/items/upload",
  },
  REPOSITORY: {
    RELEASE: "https://api.github.com/repos/kritish-dhaubanjar/dynamodb-dashboard/releases/latest",
  },
};

export default routes;
