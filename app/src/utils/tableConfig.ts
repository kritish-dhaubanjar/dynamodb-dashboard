type Json = Record<string, any>;

const THROUGHPUT = { ReadCapacityUnits: 5, WriteCapacityUnits: 5 };

const REQUIRED = ["TableName", "KeySchema", "AttributeDefinitions"];
const LISTS = ["KeySchema", "AttributeDefinitions", "GlobalSecondaryIndexes", "LocalSecondaryIndexes"];

// Settings that create-table or describe-table can contain, but that are not applied here.
const UNSUPPORTED = [
  "DeletionProtectionEnabled",
  "GlobalTableVersion",
  "OnDemandThroughput",
  "Replicas",
  "ResourcePolicy",
  "SSEDescription",
  "SSESpecification",
  "StreamSpecification",
  "TableClass",
  "TableClassSummary",
  "Tags",
];

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function getThroughput({ ProvisionedThroughput }: Json, defaults = THROUGHPUT) {
  // describe-table also returns when the capacity was changed.
  return {
    ReadCapacityUnits: ProvisionedThroughput?.ReadCapacityUnits || defaults.ReadCapacityUnits,
    WriteCapacityUnits: ProvisionedThroughput?.WriteCapacityUnits || defaults.WriteCapacityUnits,
  };
}

/**
 * Reads the definition of a table: the input of create-table, or the output of describe-table, which is what the
 * "View Table Schema" page shows.
 */
export function parseTableConfig(text: string) {
  const json = JSON.parse(text);
  const config = isObject(json?.Table) ? json.Table : json;

  if (!isObject(config)) {
    throw new Error("The definition of a table must be an object.");
  }

  const missing = REQUIRED.filter((key) => !config[key]);

  if (missing.length) {
    throw new Error(`Missing: ${missing.join(", ")}.`);
  }

  LISTS.forEach((key) => {
    if (config[key] && !(Array.isArray(config[key]) && config[key].every(isObject))) {
      throw new Error(`${key} must be a list of objects.`);
    }
  });

  const BillingMode: string = config.BillingMode ?? config.BillingModeSummary?.BillingMode ?? "PROVISIONED";
  const isProvisioned = BillingMode !== "PAY_PER_REQUEST";
  const throughput = getThroughput(config);

  const getIndex = ({ IndexName, KeySchema, Projection }: Json) => ({ IndexName, KeySchema, Projection });

  const parameters = {
    TableName: config.TableName,
    KeySchema: config.KeySchema,
    AttributeDefinitions: config.AttributeDefinitions,
    BillingMode,
    ...(isProvisioned && { ProvisionedThroughput: throughput }),
    ...(config.GlobalSecondaryIndexes?.length && {
      GlobalSecondaryIndexes: config.GlobalSecondaryIndexes.map((index: Json) => ({
        ...getIndex(index),
        ...(isProvisioned && { ProvisionedThroughput: getThroughput(index, throughput) }),
      })) as Json[],
    }),
    ...(config.LocalSecondaryIndexes?.length && {
      LocalSecondaryIndexes: config.LocalSecondaryIndexes.map(getIndex) as Json[],
    }),
  };

  return { parameters, ignored: UNSUPPORTED.filter((key) => config[key]) };
}
