import { DEFAULT_CONNECTION_ID, runWithConnection } from "../config/connections";

/**
 * Handles the request with the connection of the x-connection-id header.
 *
 * An unknown connection is an error. Using the default one instead could change the wrong database.
 */
export default function (req, res, next) {
  const id = req.get("x-connection-id") || DEFAULT_CONNECTION_ID;

  // The same URL has a different response for each connection.
  res.vary("x-connection-id");

  if (!runWithConnection(id, () => next())) {
    // Browsers cache this status by default.
    res.set("Cache-Control", "no-store");
    res.status(410).json({ name: "UnknownConnection", message: "This connection does not exist anymore." });
  }
}
