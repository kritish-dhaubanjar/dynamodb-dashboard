import AWS from "../config/aws";
import { batchWrite } from "../utils/batch";
import { constructSchema } from "../utils/dynamodb";
import DatabaseServiceProvider from "./database.service";
import { waitUntilTableExists, waitUntilTableNotExists } from "@aws-sdk/client-dynamodb";

export default class TableServiceProvider {
  /**
   * @param {AWS} _AWS_
   * @param {object} credentials
   */
  constructor(_AWS_ = AWS) {
    this.AWS = _AWS_;
  }

  /**
   * @returns {Promise<Array<object>>}
   */
  async all() {
    const tables = [];
    const params = {};

    do {
      // eslint-disable-next-line no-await-in-loop
      const response = await this.AWS.dynamodb.listTables(params);
      tables.push(...response.TableNames);
      params.ExclusiveStartTableName = response.LastEvaluatedTableName;
    } while (params.ExclusiveStartTableName);

    return tables;
  }

  /**
   * @param {object} params
   *
   * @returns {Promise<object>}
   */
  async create(params, options = {}) {
    const response = await this.AWS.dynamodb.createTable(params, options);

    return response;
  }

  /**
   * @param {object} params
   *
   * @returns {Promise<object>}
   */
  async describe(tableName, options) {
    const response = await this.AWS.dynamodb.describeTable(
      {
        TableName: tableName,
      },
      options,
    );

    return response;
  }

  /**
   * @param {string} tableName
   *
   * @returns {Promise<object>}
   */
  async describeTimeToLive(tableName) {
    const response = await this.AWS.dynamodb.describeTimeToLive({
      TableName: tableName,
    });

    return response;
  }

  /**
   * @param {string} tableName
   *
   * @returns {Promise<object>}
   */
  async disableTimeToLive(tableName) {
    let response = await this.AWS.dynamodb.describeTimeToLive({ TableName: tableName });

    if (response.TimeToLiveDescription.AttributeName) {
      response = await this.AWS.dynamodb.updateTimeToLive({
        TableName: tableName,
        TimeToLiveSpecification: {
          Enabled: false,
          AttributeName: response.TimeToLiveDescription.AttributeName,
        },
      });
    }

    return response;
  }

  /**
   * @param {string} tableName
   *
   * @returns {Promise<object>}
   */
  async disableStream(tableName) {
    const response = await this.AWS.dynamodb.updateTable({
      TableName: tableName,
      StreamSpecification: {
        StreamEnabled: false,
      },
    });

    return response;
  }

  /**
   * @param {string} tableName
   * @param {object} params
   *
   * @returns {Promise<object>}
   */
  async updateTimeToLive(tableName, params) {
    const response = await this.AWS.dynamodb.updateTimeToLive({
      TableName: tableName,
      ...params,
    });

    return response;
  }

  /**
   * @param {string} tableName
   *
   * @returns {Promise<object>}
   */
  async destroy(tableName, options = {}) {
    const response = await this.AWS.dynamodb.deleteTable(
      {
        TableName: tableName,
      },
      options,
    );

    return response;
  }

  /**
   * @param {string} tableName
   *
   * @returns {Promise<object>}
   */
  async truncate(tableName) {
    const response = await this.describe(tableName);

    await this.recreate(tableName, constructSchema(response.Table));

    return response;
  }

  /**
   * Drops the table if it exists, and creates it from the given schema.
   *
   * @param {string} tableName
   * @param {object} schema
   *
   * @returns {Promise<void>}
   */
  async recreate(tableName, schema, options = {}) {
    // DynamoDB deletes and creates tables in the background. Large tables can take a few minutes.
    const waiter = { client: this.AWS.dynamodb, maxWaitTime: 600, minDelay: 1, maxDelay: 5, ...options };

    try {
      await this.destroy(tableName, options);
    } catch (error) {
      if (error.name !== "ResourceNotFoundException") throw error;
    }

    await waitUntilTableNotExists(waiter, { TableName: tableName });
    await this.create({ ...schema, TableName: tableName }, options);
    await waitUntilTableExists(waiter, { TableName: tableName });
  }

  /**
   * Tells whether a table is the given one. The endpoints are not compared, because the same database can be reached
   * through several of them, such as localhost and 127.0.0.1.
   *
   * @param {string} tableName
   * @param {object} Table
   *
   * @returns {Promise<boolean>}
   */
  async isSameTable(tableName, Table, options = {}) {
    try {
      const { Table: Other } = await this.describe(tableName, options);

      // DynamoDB Local does not return a TableId.
      if (Table.TableId && Other.TableId) return Table.TableId === Other.TableId;

      return Table.TableArn === Other.TableArn && Number(Table.CreationDateTime) === Number(Other.CreationDateTime);
    } catch (error) {
      if (error.name === "ResourceNotFoundException") return false;
      throw error;
    }
  }

  /**
   * @param {string} tableName
   * @param {object} params
   *
   * @returns {Promise<object>}
   */
  async update(tableName, params) {
    const response = await this.AWS.dynamodb.updateTable({
      TableName: tableName,
      ...params,
    });

    return response;
  }

  /**
   * @param {string} sourceTableName
   * @param {string} targetTableName
   * @param {boolean} [isSchemaOnly=false]
   * @param {DatabaseServiceProvider} DatabaseServiceProvider
   *
   * @returns {Promise}
   */
  static async *restore(
    sourceTableName,
    targetTableName,
    isSchemaOnly = false,
    DatabaseServiceProvider,
    AbortController,
  ) {
    const abortSignal = AbortController.signal;

    const { SOURCE, TARGET } = DatabaseServiceProvider;

    const { Table } = await SOURCE.TableService.describe(sourceTableName, { abortSignal });

    if (await TARGET.TableService.isSameTable(targetTableName, Table, { abortSignal })) {
      throw new Error(`Cannot restore ${sourceTableName} onto itself. Choose another target name or database.`);
    }

    await TARGET.TableService.recreate(targetTableName, constructSchema(Table), { abortSignal });

    if (isSchemaOnly) {
      yield [0, 0];
      return;
    }

    const params = { TableName: sourceTableName, Limit: 500 };

    let restoredItemCount = 0;

    do {
      // Items are copied in DynamoDB's own format, as converting them to JSON would lose types such as sets and binary.
      const { Items = [], LastEvaluatedKey } = await SOURCE.AWS.dynamodb.scan(params, { abortSignal });

      await batchWrite(
        (...args) => TARGET.AWS.dynamodb.batchWriteItem(...args),
        targetTableName,
        Items.map((Item) => ({ PutRequest: { Item } })),
        { abortSignal },
      );

      restoredItemCount += Items.length;

      const [ItemCount, TotalItemCount] = await DatabaseServiceProvider.compare(sourceTableName, targetTableName);

      yield [ItemCount || restoredItemCount, TotalItemCount];

      params.ExclusiveStartKey = LastEvaluatedKey;
    } while (params.ExclusiveStartKey);
  }
}
