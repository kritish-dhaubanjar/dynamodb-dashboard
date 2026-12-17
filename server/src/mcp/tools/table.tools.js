import * as z from "zod/v4";

import axios from "../config/axios";
import routes from "../config/routes";
import { interpolate } from "../../utils/string";

/**
 * Tool definitions for managing and inspecting database tables via the MCP server.
 */
export default class TableTools {
  /**
   * Registers all table-related inspection and management tools to the MCP server.
   */
  static register(server) {
    // 1. List Tables
    server.registerTool(
      "table.index",
      {
        title: "List All Tables",
        description: "Retrieves a comprehensive list of all available database table names in the system.",
        outputSchema: z.array(z.string()).describe("An array of table names."),
        annotations: {
          readOnlyHint: true,
        },
      },
      async () => {
        const url = routes.TABLE.INDEX;
        const { data } = await axios.get(url);

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
          structuredContent: data,
        };
      },
    );

    // 2. Describe Table
    server.registerTool(
      "table.describe",
      {
        title: "Describe Table Schema",
        description: "Retrieves detailed schema metadata, columns, and properties for a specific database table.",
        inputSchema: z.object({
          tableName: z.string().describe("The exact, case-sensitive name of the database table to inspect."),
        }),
        annotations: {
          readOnlyHint: true,
        },
      },
      async ({ tableName }) => {
        const url = interpolate(routes.TABLE.DESCRIBE, { tableName });

        const { data } = await axios.get(url);

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
          structuredContent: data,
        };
      },
    );

    // 3. Describe Table Time To Live (TTL)
    server.registerTool(
      "table.describeTimeToLive",
      {
        title: "Describe Table Time To Live (TTL)",
        description:
          "Retrieves the Time-To-Live (TTL) expiration configuration and active status for a specified table.",
        inputSchema: z.object({
          tableName: z.string().describe("The exact name of the database table to check TTL configuration for."),
        }),
        annotations: {
          readOnlyHint: true,
        },
      },
      async ({ tableName }) => {
        const url = interpolate(routes.TABLE.DESCRIBE_TTL, { tableName });

        const { data } = await axios.get(url);

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
          structuredContent: data,
        };
      },
    );

    // 4. Create Table
    server.registerTool(
      "table.create",
      {
        title: "Create Table",
        description:
          "Creates a new DynamoDB table with the specified key schema, attribute definitions, provisioned throughput, and optional secondary indexes.",
        inputSchema: z.object({
          TableName: z.string().describe("The name of the table to create."),
          KeySchema: z
            .array(
              z.object({
                AttributeName: z.string().describe("The name of the key attribute."),
                KeyType: z.enum(["HASH", "RANGE"]).describe("HASH for the partition key, RANGE for the sort key."),
              }),
            )
            .min(1)
            .refine((schema) => schema.some(({ KeyType }) => KeyType === "HASH"), {
              message: "KeySchema must include a HASH (partition) key.",
            })
            .describe("The primary key schema of the table."),
          AttributeDefinitions: z
            .array(
              z.object({
                AttributeName: z.string().describe("The name of the attribute."),
                AttributeType: z
                  .enum(["N", "S", "BOOL", "B", "SS", "NS", "BS"])
                  .describe("The data type of the attribute."),
              }),
            )
            .min(1)
            .describe("Attribute definitions for the table and index key attributes."),
          ProvisionedThroughput: z
            .object({
              ReadCapacityUnits: z
                .number()
                .min(1)
                .optional()
                .describe("The maximum number of strongly consistent reads per second."),
              WriteCapacityUnits: z.number().min(1).optional().describe("The maximum number of writes per second."),
            })
            .describe("The provisioned throughput settings for the table."),
          GlobalSecondaryIndexes: z
            .array(
              z.object({
                IndexName: z.string().describe("The name of the global secondary index."),
                KeySchema: z
                  .array(
                    z.object({
                      AttributeName: z.string().describe("The name of the key attribute."),
                      KeyType: z
                        .enum(["HASH", "RANGE"])
                        .describe("HASH for the partition key, RANGE for the sort key."),
                    }),
                  )
                  .min(1)
                  .refine((schema) => schema.some(({ KeyType }) => KeyType === "HASH"), {
                    message: "KeySchema must include a HASH (partition) key.",
                  })
                  .describe("The key schema of the global secondary index."),
                Projection: z
                  .object({
                    ProjectionType: z
                      .enum(["ALL", "KEYS_ONLY"])
                      .describe("The set of attributes projected into the index."),
                  })
                  .describe("Attributes copied from the table into the index."),
                ProvisionedThroughput: z
                  .object({
                    ReadCapacityUnits: z
                      .number()
                      .min(1)
                      .optional()
                      .describe("The maximum number of strongly consistent reads per second."),
                    WriteCapacityUnits: z
                      .number()
                      .min(1)
                      .optional()
                      .describe("The maximum number of writes per second."),
                  })
                  .describe("The provisioned throughput settings for the index."),
              }),
            )
            .optional()
            .describe("Optional global secondary indexes to create with the table."),
          LocalSecondaryIndexes: z
            .array(
              z.object({
                IndexName: z.string().describe("The name of the local secondary index."),
                KeySchema: z
                  .array(
                    z.object({
                      AttributeName: z.string().describe("The name of the key attribute."),
                      KeyType: z
                        .enum(["HASH", "RANGE"])
                        .describe("HASH for the partition key, RANGE for the sort key."),
                    }),
                  )
                  .min(1)
                  .refine((schema) => schema.some(({ KeyType }) => KeyType === "HASH"), {
                    message: "KeySchema must include a HASH (partition) key.",
                  })
                  .describe("The key schema of the local secondary index."),
                Projection: z
                  .object({
                    ProjectionType: z
                      .enum(["ALL", "KEYS_ONLY"])
                      .describe("The set of attributes projected into the index."),
                  })
                  .describe("Attributes copied from the table into the index."),
              }),
            )
            .optional()
            .describe("Optional local secondary indexes to create with the table."),
        }),
        annotations: {
          readOnlyHint: false,
        },
      },
      async ({
        TableName,
        KeySchema,
        AttributeDefinitions,
        ProvisionedThroughput,
        GlobalSecondaryIndexes,
        LocalSecondaryIndexes,
      }) => {
        const url = routes.TABLE.CREATE;

        const body = Object.fromEntries(
          Object.entries({
            TableName,
            KeySchema,
            AttributeDefinitions,
            ProvisionedThroughput,
            GlobalSecondaryIndexes,
            LocalSecondaryIndexes,
          }).filter(([_, v]) => v !== undefined),
        );

        const { data } = await axios.post(url, body);

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
          structuredContent: data,
        };
      },
    );

    // 5. Update Table
    server.registerTool(
      "table.update",
      {
        title: "Update Table",
        description:
          "Updates a DynamoDB table by modifying attribute definitions or creating and deleting global secondary indexes.",
        inputSchema: z.object({
          tableName: z.string().describe("The exact, case-sensitive name of the database table to update."),
          AttributeDefinitions: z
            .array(
              z.object({
                AttributeName: z.string().describe("The name of the attribute."),
                AttributeType: z
                  .enum(["N", "S", "BOOL", "B", "SS", "NS", "BS"])
                  .describe("The data type of the attribute."),
              }),
            )
            .min(1)
            .optional()
            .describe("Attribute definitions required by new global secondary index keys."),
          GlobalSecondaryIndexUpdates: z
            .array(
              z.object({
                Create: z
                  .object({
                    IndexName: z.string().describe("The name of the global secondary index to create."),
                    KeySchema: z
                      .array(
                        z.object({
                          AttributeName: z.string().describe("The name of the key attribute."),
                          KeyType: z
                            .enum(["HASH", "RANGE"])
                            .describe("HASH for the partition key, RANGE for the sort key."),
                        }),
                      )
                      .min(1)
                      .refine((schema) => schema.some(({ KeyType }) => KeyType === "HASH"), {
                        message: "KeySchema must include a HASH (partition) key.",
                      })
                      .describe("The key schema of the global secondary index."),
                    Projection: z
                      .object({
                        ProjectionType: z
                          .enum(["ALL", "KEYS_ONLY"])
                          .describe("The set of attributes projected into the index."),
                      })
                      .describe("Attributes copied from the table into the index."),
                    ProvisionedThroughput: z
                      .object({
                        ReadCapacityUnits: z
                          .number()
                          .min(1)
                          .optional()
                          .describe("The maximum number of strongly consistent reads per second."),
                        WriteCapacityUnits: z
                          .number()
                          .min(1)
                          .optional()
                          .describe("The maximum number of writes per second."),
                      })
                      .describe("The provisioned throughput settings for the index."),
                  })
                  .optional()
                  .describe("Parameters for creating a global secondary index."),
                Delete: z
                  .object({
                    IndexName: z.string().describe("The name of the global secondary index to delete."),
                  })
                  .optional()
                  .describe("Parameters for deleting a global secondary index."),
              }),
            )
            .optional()
            .describe("Global secondary index create or delete operations."),
        }),
        annotations: {
          readOnlyHint: false,
        },
      },
      async ({ tableName, AttributeDefinitions, GlobalSecondaryIndexUpdates }) => {
        const url = interpolate(routes.TABLE.UPDATE, { tableName });

        const body = Object.fromEntries(
          Object.entries({
            AttributeDefinitions,
            GlobalSecondaryIndexUpdates,
          }).filter(([_, v]) => v !== undefined),
        );

        const { data } = await axios.put(url, body);

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
          structuredContent: data,
        };
      },
    );

    // 6. Update Table Time To Live (TTL)
    server.registerTool(
      "table.updateTimeToLive",
      {
        title: "Update Table Time To Live (TTL)",
        description: "Enables or disables Time-To-Live (TTL) expiration for a specified table.",
        inputSchema: z.object({
          tableName: z.string().describe("The exact name of the database table to update TTL configuration for."),
          TimeToLiveSpecification: z
            .object({
              Enabled: z.boolean().describe("Whether TTL should be enabled for the table."),
              AttributeName: z
                .string()
                .describe("The name of the TTL attribute. Use an empty string when disabling TTL."),
            })
            .describe("The TTL settings to apply to the table."),
        }),
        annotations: {
          readOnlyHint: false,
        },
      },
      async ({ tableName, TimeToLiveSpecification }) => {
        const url = interpolate(routes.TABLE.UPDATE_TTL, { tableName });

        const { data } = await axios.put(url, { TimeToLiveSpecification });

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
          structuredContent: data,
        };
      },
    );

    // 7. Update Table Stream Specification
    server.registerTool(
      "table.updateStreamSpecification",
      {
        title: "Update Table Stream Specification",
        description: "Enables, disables, or updates the DynamoDB stream configuration for a specified table.",
        inputSchema: z
          .object({
            tableName: z.string().describe("The exact name of the database table to update stream configuration for."),
            StreamSpecification: z
              .object({
                StreamEnabled: z.boolean().describe("Whether DynamoDB streams should be enabled for the table."),
                StreamViewType: z
                  .enum(["KEYS_ONLY", "NEW_IMAGE", "OLD_IMAGE", "NEW_AND_OLD_IMAGES"])
                  .optional()
                  .describe("The information written to the stream when an item is modified."),
              })
              .describe("The stream settings to apply to the table."),
          })
          .superRefine((data, ctx) => {
            if (data.StreamSpecification.StreamEnabled) {
              if (!data.StreamSpecification.StreamViewType) {
                ctx.addIssue({
                  code: "custom",
                  message: "StreamViewType is required when StreamEnabled is true.",
                  path: ["StreamSpecification", "StreamViewType"],
                });
              }
            } else if (data.StreamSpecification.StreamViewType !== undefined) {
              ctx.addIssue({
                code: "custom",
                message: "StreamViewType is forbidden when StreamEnabled is false.",
                path: ["StreamSpecification", "StreamViewType"],
              });
            }
          }),
        annotations: {
          readOnlyHint: false,
        },
      },
      async ({ tableName, StreamSpecification }) => {
        const url = interpolate(routes.TABLE.UPDATE_STREAM, { tableName });

        const body = {
          StreamSpecification: Object.fromEntries(
            Object.entries(StreamSpecification).filter(([_, v]) => v !== undefined),
          ),
        };

        const { data } = await axios.put(url, body);

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
          structuredContent: data,
        };
      },
    );

    // 8. Delete Table
    server.registerTool(
      "table.destroy",
      {
        title: "Delete Table",
        description: "Deletes a DynamoDB table and all of its items.",
        inputSchema: z.object({
          tableName: z.string().describe("The exact, case-sensitive name of the database table to delete."),
        }),
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
        },
      },
      async ({ tableName }) => {
        const url = interpolate(routes.TABLE.DELETE, { tableName });

        const { data } = await axios.delete(url);

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
          structuredContent: data,
        };
      },
    );

    // 9. Truncate Table
    server.registerTool(
      "table.truncate",
      {
        title: "Truncate Table",
        description: "Deletes and recreates a DynamoDB table, removing all items while preserving the table schema.",
        inputSchema: z.object({
          tableName: z.string().describe("The exact, case-sensitive name of the database table to truncate."),
        }),
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
        },
      },
      async ({ tableName }) => {
        const url = interpolate(routes.TABLE.TRUNCATE, { tableName });

        const { data } = await axios.put(url);

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
          structuredContent: data,
        };
      },
    );
  }
}
