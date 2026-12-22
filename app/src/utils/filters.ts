export type Operator = "and" | "or";

export interface Filter {
  name: string;
  type: string;
  value: string;
  value2: string;
  condition: string;
}

export interface FilterGroup {
  operator: Operator;
  filters: (Filter | FilterGroup)[];
}

export const createFilter = (): Filter => ({ name: "", type: "S", value: "", value2: "", condition: "=" });

export const createFilterGroup = (): FilterGroup => ({ operator: "or", filters: [createFilter()] });

export const isFilterGroup = (filter: Filter | FilterGroup): filter is FilterGroup =>
  Array.isArray((filter as FilterGroup)?.filters);

function isComplete({ name, type, condition, value2 }: Filter) {
  if (!name || !condition) return false;
  if (["attribute_exists", "attribute_not_exists"].includes(condition)) return true;

  return Boolean(type) && !(condition === "between" && !value2);
}

/**
 * Removes the filters that are not filled in, and the groups that have no filter.
 */
export function pruneFilters({ operator, filters }: FilterGroup): FilterGroup {
  return {
    operator: operator === "or" ? "or" : "and",
    filters: filters
      .map((filter) => (isFilterGroup(filter) ? pruneFilters(filter) : filter))
      .filter((filter) => (isFilterGroup(filter) ? filter.filters.length > 0 : isComplete(filter))),
  };
}

export function listFilters({ filters }: FilterGroup): Filter[] {
  return filters.flatMap((filter) => (isFilterGroup(filter) ? listFilters(filter) : [filter]));
}

/**
 * Joins the expressions of listFilters(), in the same order, as the group describes.
 */
export function joinFilters(group: FilterGroup, expressions: string[]): string {
  const remaining = [...expressions];

  const join = ({ operator, filters }: FilterGroup): string =>
    filters
      .map((filter) => {
        if (!isFilterGroup(filter)) return remaining.shift();

        const expression = join(filter);

        return filter.filters.length > 1 ? `(${expression})` : expression;
      })
      .join(` ${operator} `);

  return join(group);
}
