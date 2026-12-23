export type Operation = "scan" | "query";

type Table = {
  TableName: string;
  KeySchema: { AttributeName: string; KeyType: string }[];
  AttributeDefinitions: { AttributeName: string; AttributeType: string }[];
};

/**
 * Parameters to start from. They are valid for the table, except for the value of the partition key.
 */
export function createExampleParams(operation: Operation, { KeySchema, AttributeDefinitions }: Table): object {
  if (operation === "scan") return { Limit: 25 };

  const { AttributeName } = KeySchema.find(({ KeyType }) => KeyType === "HASH")!;
  const definition = AttributeDefinitions.find((attribute) => attribute.AttributeName === AttributeName);

  return {
    Limit: 25,
    KeyConditionExpression: "#pk = :pk",
    ExpressionAttributeNames: { "#pk": AttributeName },
    ExpressionAttributeValues: { ":pk": definition?.AttributeType === "N" ? 0 : "" },
  };
}

/**
 * Parameters are often copied from code, where they include the name of the table.
 */
export function parseParams(text: string): { tableName?: string; params: object } {
  const value = JSON.parse(text);

  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("The parameters have to be a JSON object.");
  }

  const { TableName, ...params } = value;

  return { tableName: TableName, params };
}

/**
 * The message of a failed request. The details of a validation error are more helpful than its message.
 */
export function describeError(error: any): string {
  const data = error.response?.data;

  return data?.details?.[0]?.message ?? data?.message ?? error.message;
}
