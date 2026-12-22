#!/usr/bin/env node
import { Command } from "commander";
import server from "./server";
import { version } from "../../package.json";
import { initialize } from "../constants/config";

const program = new Command();

program.name("dynamodb-dashboard").description("GUI Dashboard for local or remote DynamoDB").version(version);

program
  .command("start")
  .option("-d, --debug", "show log output for running app", false)
  .option("-p, --port <port>", "port to run app", 4567)
  .option("-h, --host <host>", "host to run app", "0.0.0.0")
  .option("--prefix <prefix>", "prefix of route URIs (depends on 'app' build arg)", "dynamodb")
  .action((args) => {
    initialize(args);
    server(args);
  });

program.parse();
