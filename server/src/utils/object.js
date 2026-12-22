import { isEqual } from "lodash-es";

/**
 * @param {object} object
 * @param {object} source
 * @param {Array<string>} keys
 *
 * @returns {boolean}
 */
export function isPartialMatchWith(object = {}, source = {}, keys = []) {
  return keys.every((key) => isEqual(object[key], source[key]));
}
