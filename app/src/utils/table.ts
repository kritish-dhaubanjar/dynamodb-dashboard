export function generateTableHeaders(items = [], { KeySchema = [] }) {
  const hashKey = KeySchema.find(({ KeyType }) => KeyType === "HASH") ?? {};
  const rangeKey = KeySchema.find(({ KeyType }) => KeyType === "RANGE") ?? {};

  const allHeaders = new Set();

  items.forEach((item) => {
    Object.keys(item).forEach(allHeaders.add, allHeaders);
  });

  const headers = Array.from(allHeaders)
    .filter((key) => ![hashKey.AttributeName, rangeKey.AttributeName].includes(key))
    .sort();

  if (rangeKey.AttributeName) {
    headers.unshift(rangeKey.AttributeName);
  }

  headers.unshift(hashKey.AttributeName);

  return headers;
}

function getKeySchemaWithAttributeType({ indexName, table }) {
  let keySchema = [];

  if (indexName === table.TableName) {
    keySchema = table.KeySchema ?? [];
  } else {
    const secondaryIndex = [...(table.GlobalSecondaryIndexes ?? []), ...(table.LocalSecondaryIndexes ?? [])]?.find(
      ({ IndexName }: { IndexName: string }) => IndexName === indexName,
    );
    keySchema = secondaryIndex?.KeySchema ?? [];
  }

  const keySchemaWithAttributeType = keySchema.map((key) => {
    const { AttributeType } = table.AttributeDefinitions.find(
      (attributeDefinition: any) => key.AttributeName === attributeDefinition.AttributeName,
    );

    return {
      ...key,
      AttributeType,
    };
  });

  const pk = keySchemaWithAttributeType.find(({ KeyType }) => KeyType === "HASH");
  const sk = keySchemaWithAttributeType.find(({ KeyType }) => KeyType === "RANGE");

  return {
    pk,
    sk,
    keySchemaWithAttributeType,
  };
}

function valueOf(value, AttributeType) {
  if (AttributeType === "S") return String(value);
  if (AttributeType === "N") return parseFloat(value);
  if (AttributeType === "BOOL") return String(value) === "true";
}

/**
 * Attribute names can contain almost any character and can be reserved words, but placeholders cannot. So each name and
 * value gets a generated placeholder, such as #n0 and :v0.
 */
function createPlaceholders() {
  const attributeNames: Record<string, string> = {};
  const attributeValues: Record<string, unknown> = {};
  const placeholders = new Map<string, string>();

  const nameOf = (name: string) => {
    if (!placeholders.has(name)) {
      const placeholder = `#n${placeholders.size}`;
      placeholders.set(name, placeholder);
      attributeNames[placeholder] = name;
    }

    return placeholders.get(name);
  };

  return {
    attributeNames,
    attributeValues,
    nameOf,
    // address.city -> #n0.#n1
    pathOf: (path: string) => path.split(".").map(nameOf).join("."),
    valueOf: (value: unknown, type: string) => {
      const placeholder = `:v${Object.keys(attributeValues).length}`;
      attributeValues[placeholder] = valueOf(value, type);

      return placeholder;
    },
  };
}

export function generateDynamodbParameters({ table, indexName, parameters }) {
  const { pk, sk } = getKeySchemaWithAttributeType({ table, indexName });

  if (!pk || !parameters?.keys) return;

  let skConditionExpression = "";
  let pkConditionExpression = "";
  const placeholders = createPlaceholders();
  const { attributeNames, attributeValues } = placeholders;

  // PK
  if (pk && parameters.keys.pk.value) {
    const name = placeholders.nameOf(pk.AttributeName);
    const value = placeholders.valueOf(parameters.keys.pk.value, pk.AttributeType);

    pkConditionExpression = `${name} ${parameters.keys.pk.condition} ${value}`;
  }

  // SK
  if (pk && parameters.keys.sk) {
    if (sk && parameters.keys.sk.value1) {
      const { condition, value1, value2 } = parameters.keys.sk;
      const name = placeholders.nameOf(sk.AttributeName);
      const value = placeholders.valueOf(value1, sk.AttributeType);

      // begins_with
      if (condition === "begins_with") {
        skConditionExpression = `begins_with(${name}, ${value})`;
      }
      // between
      else if (condition === "between") {
        skConditionExpression = `${name} between ${value} and ${placeholders.valueOf(value2, sk.AttributeType)}`;
      }
      // =, <=, <, >=, >
      else {
        skConditionExpression = `${name} ${condition} ${value}`;
      }
    }
  }

  const filters = [];

  for (const { name, value, type, condition, value2 } of parameters.scan ?? []) {
    if (!name || !condition) continue;

    if (["attribute_exists", "attribute_not_exists"].includes(condition)) {
      filters.push(`${condition}(${placeholders.pathOf(name)})`);
      continue;
    }

    //
    if (!type || (condition === "between" && !value2)) continue;

    const path = placeholders.pathOf(name);
    const operand = placeholders.valueOf(value, type);

    if (["begins_with", "contains", "not contains"].includes(condition)) {
      filters.push(`${condition}(${path}, ${operand})`);
    } else if ("between" === condition) {
      filters.push(`${path} between ${operand} and ${placeholders.valueOf(value2, type)}`);
    } else {
      filters.push(`${path} ${condition} ${operand}`);
    }
  }

  const IndexName = indexName === table.TableName ? null : indexName;

  const params = {
    // IndexName
    ...(IndexName && { IndexName }),

    // KeyConditionExpression
    ...(pk &&
      parameters.keys.pk.value && {
        KeyConditionExpression:
          sk && parameters.keys.sk?.value1
            ? [pkConditionExpression, skConditionExpression].join(" and ")
            : pkConditionExpression,
      }),

    // FilterExpression
    ...(Object.keys(filters).length && {
      FilterExpression: filters.join(" and "),
    }),

    // ExpressionAttributeNames
    ...(Object.keys(attributeNames).length && {
      ExpressionAttributeNames: attributeNames,
    }),

    // ExpressionAttributeValues
    ...(Object.keys(attributeValues).length && {
      ExpressionAttributeValues: attributeValues,
    }),

    // ScanIndexForward
    ScanIndexForward: Boolean(parameters.keys.sk.scanIndexForward),
  };

  if (params.ScanIndexForward) {
    delete params.ScanIndexForward;
  }

  return params;
}

/**
 * Replaces the placeholders of an expression, to show it to the user.
 */
export function describeExpression(expression: string, { ExpressionAttributeNames, ExpressionAttributeValues }: any) {
  return expression.replace(/[#:][A-Za-z0-9_]+/g, (placeholder) => {
    if (placeholder.startsWith("#")) return ExpressionAttributeNames?.[placeholder] ?? placeholder;

    return JSON.stringify(ExpressionAttributeValues?.[placeholder]) ?? placeholder;
  });
}

export function generateDynamodbIndexParameters({ indices = [], deleteIndices = [] }) {
  const parameters = {};

  const gsis = indices.filter(({ readOnly }) => !readOnly);

  if (gsis.length || deleteIndices.length) {
    parameters.GlobalSecondaryIndexUpdates = [];
  }

  if (deleteIndices.length) {
    const deletes = deleteIndices.map((indexName) => ({
      Delete: { IndexName: indexName },
    }));

    parameters.GlobalSecondaryIndexUpdates.push(...deletes);
  }

  if (gsis.length) {
    parameters.AttributeDefinitions = [];

    const creates = gsis.map(({ name, pk = { name: "", type: "" }, sk = { name: "", type: "" } }) => {
      const index = {
        IndexName: name,
        Projection: {
          ProjectionType: "ALL",
        },
        KeySchema: [
          {
            AttributeName: pk.name,
            KeyType: "HASH",
          },
          ...(sk.name.trim()
            ? [
                {
                  AttributeName: sk.name,
                  KeyType: "RANGE",
                },
              ]
            : []),
        ],
        ProvisionedThroughput: {
          ReadCapacityUnits: 5,
          WriteCapacityUnits: 5,
        },
      };

      const pkExists = parameters.AttributeDefinitions.find(({ AttributeName }) => AttributeName === pk.name);

      const skExists = parameters.AttributeDefinitions.find(({ AttributeName }) => AttributeName === sk.name);

      if (!pkExists) {
        parameters.AttributeDefinitions.push({
          AttributeName: pk.name,
          AttributeType: pk.type,
        });
      }

      if (!skExists && sk.name.trim()) {
        parameters.AttributeDefinitions.push({
          AttributeName: sk.name,
          AttributeType: sk.type,
        });
      }

      return index;
    });

    parameters.GlobalSecondaryIndexUpdates.push(
      ...creates.map((index) => ({
        Create: index,
      })),
    );
  }

  return parameters;
}

export function generateDynamodbTableParameters({
  name = "",
  throughput: { read = 5, write = 5 },
  keySchema: { pk = { name: "", type: "" }, sk = { name: "", type: "" } },
  indices = [],
}) {
  const parameters = {
    TableName: name,
    ProvisionedThroughput: {
      ReadCapacityUnits: read,
      WriteCapacityUnits: write,
    },
    KeySchema: [
      {
        AttributeName: pk.name,
        KeyType: "HASH",
      },
      ...(sk.name.trim()
        ? [
            {
              AttributeName: sk.name,
              KeyType: "RANGE",
            },
          ]
        : []),
    ],
    AttributeDefinitions: [
      {
        AttributeName: pk.name,
        AttributeType: pk.type,
      },
      ...(sk.name.trim()
        ? [
            {
              AttributeName: sk.name,
              AttributeType: sk.type,
            },
          ]
        : []),
    ],
    /*
    GlobalSecondaryIndexes: [
      {
        IndexName: "",
        Projection: {
          ProjectionType: "ALL",
        },
        KeySchema: [
          {
            AttributeName: "",
            KeyType: "HASH",
          },
          {
            AttributeName: "",
            KeyType: "RANGE",
          },
        ],
        ProvisionedThroughput: {
          ReadCapacityUnits: 5,
          WriteCapacityUnits: 5,
        },
      },
    ],
    LocalSecondaryIndexes: [
      {
        IndexName: "",
        KeySchema: [
          {
            AttributeName: "",
            KeyType: "HASH",
          },
          {
            AttributeName: "",
            KeyType: "RANGE",
          },
        ],
        Projection: {
          ProjectionType: "ALL",
        },
      },
    ], 
    */
  };

  const gsis = indices.filter(({ type }) => type === "GSI");
  const lsis = indices.filter(({ type }) => type === "LSI");

  if (gsis.length) {
    parameters["GlobalSecondaryIndexes"] = gsis.map(
      ({ name, pk = { name: "", type: "" }, sk = { name: "", type: "" } }) => {
        const index = {
          IndexName: name,
          Projection: {
            ProjectionType: "ALL",
          },
          KeySchema: [
            {
              AttributeName: pk.name,
              KeyType: "HASH",
            },
            ...(sk.name.trim()
              ? [
                  {
                    AttributeName: sk.name,
                    KeyType: "RANGE",
                  },
                ]
              : []),
          ],
          ProvisionedThroughput: {
            ReadCapacityUnits: read,
            WriteCapacityUnits: write,
          },
        };

        const pkExists = parameters.AttributeDefinitions.find(({ AttributeName }) => AttributeName === pk.name);

        const skExists = parameters.AttributeDefinitions.find(({ AttributeName }) => AttributeName === sk.name);

        if (!pkExists) {
          parameters.AttributeDefinitions.push({
            AttributeName: pk.name,
            AttributeType: pk.type,
          });
        }

        if (!skExists && sk.name.trim()) {
          parameters.AttributeDefinitions.push({
            AttributeName: sk.name,
            AttributeType: sk.type,
          });
        }

        return index;
      },
    );
  }

  if (lsis.length) {
    parameters["LocalSecondaryIndexes"] = lsis.map(({ name, sk = { name: "", type: "" } }) => {
      const index = {
        IndexName: name,
        Projection: {
          ProjectionType: "ALL",
        },
        KeySchema: [
          {
            AttributeName: pk.name,
            KeyType: "HASH",
          },
          ...(sk.name.trim()
            ? [
                {
                  AttributeName: sk.name,
                  KeyType: "RANGE",
                },
              ]
            : []),
        ],
      };

      const skExists = parameters.AttributeDefinitions.find(({ AttributeName }) => AttributeName === sk.name);

      if (!skExists) {
        parameters.AttributeDefinitions.push({
          AttributeName: sk.name,
          AttributeType: sk.type,
        });
      }

      return index;
    });
  }

  return parameters;
}
