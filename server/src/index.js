import "dotenv/config";
import cors from "cors";
import path from "path";
import morgan from "morgan";
import express from "express";
import routes from "./routes";
import AWS from "./config/aws";
import mcpHandler from "./mcp";
import compression from "compression";
import errorHandler from "./errors/handler";
import { BODY_LIMIT } from "./constants/config";

AWS.initialize();
AWS.initializeStreams();

const app = express();
app.use(compression());
app.use(cors({ origin: "*" }));

app.use(morgan("dev"));
app.use(express.json({ limit: BODY_LIMIT }));

// api
app.use("/dynamodb/api", routes);

// mcp
app.all("/mcp", mcpHandler);

// assets
app.use("/dynamodb", express.static(path.join(__dirname, "..", "public")));

// spa
app.get("/dynamodb/*file", (_req, res) => {
  res.sendFile("index.html", { root: path.resolve(__dirname, "..", "public") });
});

app.get("{*file}", (_req, res) => {
  res.redirect("/dynamodb");
});

app.use(errorHandler);

const server = app.listen(4567, () => {
  console.info(`dynamodb-dashboard started at: http://127.0.0.1:4567/dynamodb\n`);
});

process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});

process.on("SIGINT", () => {
  server.close(() => {
    process.exit(0);
  });
});
