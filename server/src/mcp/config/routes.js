export default {
  TABLE: {
    INDEX: "/tables",
    CREATE: "/tables",
    DESCRIBE: "/tables/:tableName/describe",
    DESCRIBE_TTL: "/tables/:tableName/time-to-live",
    UPDATE: "/tables/:tableName",
    UPDATE_TTL: "/tables/:tableName/time-to-live",
    UPDATE_STREAM: "/tables/:tableName/stream",
    DELETE: "/tables/:tableName",
    TRUNCATE: "/tables/:tableName/truncate",
  },
  ITEM: {
    CREATE: "/tables/:tableName/items",
    UPDATE: "/tables/:tableName/items",
    GET: "/tables/:tableName/items/get",
    SCAN: "/tables/:tableName/items/scan",
    QUERY: "/tables/:tableName/items/query",
    COUNT: "/tables/:tableName/items/count",
    DELETE: "/tables/:tableName/items/delete",
    TRUNCATE: "/tables/:tableName/items/truncate",
  },
};
