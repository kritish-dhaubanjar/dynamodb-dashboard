const STORAGE_KEY_PREFIX = "attributes:";

/**
 * The attributes to show for a table. All of them are shown when none is selected.
 */
export function loadAttributes(tableName: string): string[] {
  try {
    const attributes = JSON.parse(localStorage.getItem(`${STORAGE_KEY_PREFIX}${tableName}`) ?? "[]");

    return Array.isArray(attributes) ? attributes.filter((name) => typeof name === "string") : [];
  } catch {
    return [];
  }
}

export function saveAttributes(tableName: string, attributes: string[]) {
  const key = `${STORAGE_KEY_PREFIX}${tableName}`;

  try {
    if (attributes.length) {
      localStorage.setItem(key, JSON.stringify(attributes));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // The selection still works until the page is reloaded, for example when the storage is full.
  }
}

/**
 * The partition key links to the item, so it is always the first column. A selected attribute has a column even if none
 * of the loaded items has it, as the next pages can.
 */
export function selectHeaders(headers: string[], attributes: string[]): string[] {
  if (!attributes.length || !headers.length) return headers;

  const [partitionKey] = headers;

  return [partitionKey, ...attributes.filter((name) => name !== partitionKey)];
}
