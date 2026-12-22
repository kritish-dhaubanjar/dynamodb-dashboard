import { chunk } from "lodash-es";

// https://docs.aws.amazon.com/amazondynamodb/latest/APIReference/API_BatchWriteItem.html
const BATCH_SIZE = 25;
const CONCURRENCY = 8;

// How many times in a row a batch may make no progress before giving up.
const MAX_ATTEMPTS = 8;
const BASE_DELAY = 50;
const MAX_DELAY = 5_000;

const THROTTLING_ERRORS = ["ProvisionedThroughputExceededException", "RequestLimitExceeded", "ThrottlingException"];

/**
 * The delay grows with each attempt and is randomized, so that concurrent batches do not all retry at once.
 *
 * @param {number} attempt
 *
 * @returns {Promise<void>}
 */
function backoff(attempt) {
  const delay = Math.min(MAX_DELAY, BASE_DELAY * 2 ** attempt);

  return new Promise((resolve) => setTimeout(resolve, delay * (0.5 + Math.random() / 2)));
}

/**
 * Sends put or delete requests with BatchWriteItem, in batches.
 *
 * BatchWriteItem can succeed without processing every request, for example when the table is throttled. The requests
 * that were left out are retried, and an error is thrown if some of them still cannot be processed.
 *
 * @param {function} send
 * @param {string} tableName
 * @param {Array<object>} requests
 * @param {{ abortSignal?: AbortSignal }} options
 *
 * @returns {Promise<Array<object>>} the last response of each batch
 */
export async function batchWrite(send, tableName, requests, options = {}) {
  const queue = [...chunk(requests, BATCH_SIZE).entries()];
  const responses = [];

  let error;
  let remaining = requests.length;

  const write = async (index, batch) => {
    let pending = batch;
    let attempts = 0;

    while (attempts < MAX_ATTEMPTS && !error) {
      if (attempts) await backoff(attempts);
      options.abortSignal?.throwIfAborted();

      let unprocessed = pending;

      try {
        responses[index] = await send({ RequestItems: { [tableName]: pending } }, options);
        unprocessed = responses[index].UnprocessedItems?.[tableName] ?? [];
      } catch (err) {
        if (!THROTTLING_ERRORS.includes(err.name)) throw err;
      }

      const processed = pending.length - unprocessed.length;
      remaining -= processed;
      pending = unprocessed;

      if (!pending.length) return;

      attempts = processed ? 1 : attempts + 1;
    }

    throw new Error("DynamoDB is throttling requests");
  };

  const worker = async () => {
    while (queue.length && !error) {
      try {
        await write(...queue.shift());
      } catch (err) {
        error ??= err;
      }
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  if (error) {
    const message = `${remaining} of ${requests.length} items were not processed: ${error.message}`;

    throw Object.assign(new Error(message, { cause: error }), { name: error.name });
  }

  return responses;
}
