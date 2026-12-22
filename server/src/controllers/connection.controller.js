import { AWS } from "../config/aws";
import { addConnection, listConnections, removeConnection } from "../config/connections";

export function index(_req, res) {
  res.json(listConnections());
}

export async function create(req, res, next) {
  try {
    const { name, credentials } = req.body;

    const aws = new AWS();
    aws.initialize(credentials);

    // Fails if the connection does not work.
    await aws.dynamodb.listTables({ Limit: 1 });

    res.json(addConnection(name, aws));
  } catch (error) {
    next(error);
  }
}

export function destroy(req, res) {
  if (!removeConnection(req.params.id)) {
    res.status(404).json({ message: "The connection does not exist, or cannot be removed." });

    return;
  }

  res.json({});
}
