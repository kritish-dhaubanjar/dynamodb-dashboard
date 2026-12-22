<img width="80" height="78" alt="dynamodb-dashboard" src="https://github.com/user-attachments/assets/2d236911-32bb-4fc1-9af5-ee494da076e8" />

## DynamoDB Dashboard

A Web GUI Dashboard for local or remote [DynamoDB](https://aws.amazon.com/blogs/aws/dynamodb-local-for-desktop-development/).

![npm](https://img.shields.io/npm/v/dynamodb-dashboard?label=npm&style=flat-square) ![npm](https://img.shields.io/npm/dw/dynamodb-dashboard?style=flat-square) ![NPM](https://img.shields.io/npm/l/dynamodb-dashboard?style=flat-square)

![Docker Pulls](https://img.shields.io/docker/pulls/kritishdhaubanjar/dynamodb-dashboard?style=flat-square) ![Docker Image Size (tag)](https://img.shields.io/docker/image-size/kritishdhaubanjar/dynamodb-dashboard/latest?style=flat-square)

[![dynamodb-dashboard Builder](https://img.shields.io/github/actions/workflow/status/kritish-dhaubanjar/dynamodb-dashboard/build.yml?branch=main&label=dynamodb-dashboard%20Builder&style=flat-square)](https://github.com/kritish-dhaubanjar/dynamodb-dashboard/actions/workflows/build.yml)

### Why DynamoDB Dashboard?

DynamoDB Local has no user interface, and the AWS console only works with tables on AWS. DynamoDB Dashboard gives you the same interface for both:

- Browse items with scans, queries and filters, on tables and their indexes.
- Create, edit and delete items as JSON.
- Create and delete tables and secondary indexes, and manage TTL and streams.
- Copy tables between databases, for example from AWS to DynamoDB Local.
- Import items from a JSON file, and download items as JSON.
- Connect AI clients with the [Model Context Protocol](#model-context-protocol-mcp-support).

### Contents

- [Installation](#installation) · [Configuration](#setting-environment-variables) · [Docker](#docker) · [NGINX](#nginx-config)
- [Development](#development-setup) · [Project structure](#project-structure) · [Testing](#testing) · [Customization](#customization)
- [API reference](#api-reference) · [MCP](#model-context-protocol-mcp-support)
- [Troubleshooting](#troubleshooting) · [Performance tips](#performance-tips)
- [Contributing](#contributing) · [Changelog](#changelog)

#### Installation:
Install application globally:
```shell
npm install --global dynamodb-dashboard
```

Start `dynamodb-dashboard` instance:
```shell
dynamodb-dashboard start
```

Then open http://localhost:4567/dynamodb.

##### Options
- `-d, --debug` : show log output of running application (default: false)
- `-p, --port <port>` : port to run app (default: 4567)
- `-h, --host <host>` : host to run app (default: 127.0.0.1)

#### Setting Environment variables
Currently, following environment variables are supported:

| Variable | Purpose | Example |
| --- | --- | --- |
| `AWS_REGION` | Region of the tables | `us-west-2` |
| `AWS_ENDPOINT` | URL of DynamoDB. Leave it out to use DynamoDB on AWS. | `http://localhost:8000` |
| `AWS_ACCESS_KEY_ID` | Access key. DynamoDB Local accepts any letters and numbers. | `fakeAccessKeyId` |
| `AWS_SECRET_ACCESS_KEY` | Secret of the access key | `fakeSecretAccessKey` |
| `AWS_SESSION_TOKEN` | Only for temporary credentials | |

The variables can also be in a `.env` file, in the folder where `dynamodb-dashboard` is started. The connection can be changed in the settings of the dashboard until it is restarted.

To configure, set the AWS environment variables in the terminal session before launching `dynamodb-dashboard`, example in `.bashrc` file.

#### AWS Credentials Resolution
The application uses the AWS SDK for [JavaScript (v2)](https://docs.aws.amazon.com/sdk-for-javascript/v2/developer-guide/setting-credentials-node.html), which supports multiple ways to load credentials automatically through the default credential provider chain.

- Explicit environment variables
    - `AWS_ACCESS_KEY_ID`
    - `AWS_SECRET_ACCESS_KEY`
    - `AWS_SESSION_TOKEN` (optional)
    > These take highest priority if provided.
- `~/.aws/credentials`
- AWS SSO sessions
- EC2/ECS instance metadata
- Other AWS SDK-supported sources



Set environment variables and start `dynamodb-dashboard` instance:

```shell
export AWS_REGION=us-west-2
export AWS_ENDPOINT=http://localhost:8000
export AWS_ACCESS_KEY_ID=fakeAccessKeyId
export AWS_SECRET_ACCESS_KEY=fakeSecretAccessKey

dynamodb-dashboard start
```

### Development Setup
1. [Setup Vue.js App](https://github.com/kritish-dhaubanjar/dynamodb-dashboard/tree/main/app)
2. [Setup Node Express Server](https://github.com/kritish-dhaubanjar/dynamodb-dashboard/tree/main/server)

**OR**

1.  ```shell
    git clone https://github.com/kritish-dhaubanjar/dynamodb-dashboard.git
    ```
2. ```shell
   cd dynamodb-dashboard
   ```
3. ```shell
   make watch
   ```

`make watch` installs the dependencies, and starts the server on http://localhost:4567 and the app with hot reload. Node.js 22 and Yarn are required. To have a database to work with, start DynamoDB Local with `docker compose up dynamodb-local`.

| Command | Purpose |
| --- | --- |
| `make watch` | Start the server and the app for development |
| `make start` | Build everything, and start the result |
| `yarn lint`, `yarn prettier` | Check the code, in `app` or `server` |
| `yarn type-check` | Check the types, in `app` |

A new version is built and published to npm by a workflow when a release is published on GitHub.

### Project Structure

```
app/                  Vue.js app
  src/components/     Shared components
  src/services/       Requests to the server
  src/store/          State
  src/views/          Pages
server/               Express server, which is the npm package
  src/bin/            Command line interface
  src/controllers/    Request handlers
  src/mcp/            MCP server and its tools
  src/routes/         Routes of the API
  src/schemas/        Validation of requests
  src/services/       Requests to DynamoDB
docs/                 Images and videos
```

### Testing

The tests use [Vitest](https://vitest.dev). They do not need AWS or Docker, as the server is tested with an emulator.

```shell
cd server && yarn && yarn test
cd app && yarn && yarn test
```

### Customization

- To serve the dashboard from another path than `/dynamodb`, build the Docker image with `--build-arg PREFIX_ARG=<path>`. The path is a part of the app, so `--prefix` alone is not enough.
- `PORT_ARG` and `HOST_ARG` change the port and host of the image in the same way.
- The dashboard has a dark mode, which can be switched on at the top right.

## Docker
Run a container (<a href="https://hub.docker.com/r/kritishdhaubanjar/dynamodb-dashboard">from Docker Hub</a>)

  1. ```shell
     docker pull kritishdhaubanjar/dynamodb-dashboard:latest
     ```
  2. ```shell
     docker run \
     --name dynamodb-dashboard \
      -p 8080:4567 \
      -e AWS_REGION=us-west-2 \
      -e AWS_ENDPOINT=http://host.docker.internal:8000 \
      -e AWS_ACCESS_KEY_ID=fakeAccessKeyId \
      -e AWS_SECRET_ACCESS_KEY=fakeSecretAccessKey \
      kritishdhaubanjar/dynamodb-dashboard:latest
     ```

## Model Context Protocol (MCP) Support

`dynamodb-dashboard` provides a Model Context Protocol (MCP) server, allowing you to connect it directly to any MCP-compatible AI client.

### Client Configuration Sample

Most MCP clients use a configuration file (such as `claude_desktop_config.json` for Claude or equivalent settings for other clients) structured like this:

```json
{
  "mcpServers": {
    "dynamodb-dashboard": {
      "command": "npx",
      "args": [
        "mcp-remote",
        "http://localhost:4567/mcp"
      ]
    }
  }
}
```


```json
{
   "mcpServers": {
      "dynamodb-dashboard": {
         "args": [
            "mcp-remote",
            "https://dynamodb-dashboard.example.com/mcp",
            "--header",
            "Authorization:${AUTH_TOKEN}"
         ],
         "command": "npx",
         "env": {
            "AUTH_TOKEN": "Basic YWRtaW46YWRtaW4=",
            "NODE_TLS_REJECT_UNAUTHORIZED": "0"
         }
      }
   }
}
```

<img width="1320" height="1425" alt="claude-example" src="https://github.com/user-attachments/assets/845e4168-d3c1-4013-bc75-626a33e84de4" />

## API Reference

The app uses an HTTP API, which is available at `/dynamodb/api`. Requests and responses are JSON.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/tables` | List tables |
| `POST` | `/tables` | Create a table |
| `GET` | `/tables/:tableName/describe` | Describe a table |
| `PUT` | `/tables/:tableName` | Create or delete indexes |
| `DELETE` | `/tables/:tableName` | Delete a table |
| `PUT` | `/tables/:tableName/truncate` | Delete a table, and create it again |
| `GET`, `PUT` | `/tables/:tableName/time-to-live` | Read or change TTL |
| `PUT` | `/tables/:tableName/stream` | Change the stream |
| `POST` | `/tables/:tableName/items/scan` | Scan |
| `POST` | `/tables/:tableName/items/query` | Query |
| `POST` | `/tables/:tableName/items/count` | Count the items of a scan or query |
| `POST` | `/tables/:tableName/items/get` | Get an item by its key |
| `POST` | `/tables/:tableName/items` | Create an item |
| `PUT` | `/tables/:tableName/items` | Change an item |
| `POST` | `/tables/:tableName/items/delete` | Delete items by their keys |
| `PUT` | `/tables/:tableName/items/truncate` | Delete the items of a scan or query |
| `POST` | `/tables/:tableName/items/upload` | Import items from a JSON file |

For example:

```shell
curl http://localhost:4567/dynamodb/api/tables/users/items/scan \
  -H 'Content-Type: application/json' \
  -d '{ "Limit": 10 }'
```

## NGINX Config
To configure Nginx to serve dynamodb-dashboard with (EventSource (Server-Sent Events or SSE) event stream), you need to ensure Nginx is correctly set up to handle long-lived HTTP connections and provide appropriate headers. Here's a basic example configuration:
```nginx
server
{
    listen 80;
    listen [::]:80;

    server_name _;

    proxy_read_timeout 1d;
    proxy_send_timeout 1d;
    proxy_connect_timeout 1d;

    location /
    {
        proxy_pass http://localhost:4567;
    }

    location /dynamodb/api/database/stream/
    {
        proxy_buffering off;
        proxy_cache off;
        chunked_transfer_encoding off;

        add_header Content-Type text/event-stream;
        add_header Cache-Control no-cache;
        add_header Connection keep-alive;

        proxy_pass http://localhost:4567;
    }
}
```

## Troubleshooting

- **The tables of DynamoDB Local are missing.** Without `-sharedDb`, DynamoDB Local has separate tables for each access key and region. Use the same ones as your application, or start it with `-sharedDb`.
- **The container cannot connect to DynamoDB Local.** `localhost` is the container itself. Use `http://host.docker.internal:8000`. On Linux, add `--add-host=host.docker.internal:host-gateway` to `docker run`.
- **"Connect to DynamoDB" is shown instead of the tables.** Listing the tables failed, and the message says why. Check the region, endpoint and credentials.
- **Restoring tables shows no progress behind a proxy.** The proxy must not buffer the event stream, see [NGINX Config](#nginx-config).
- **The port is in use.** Choose another one with `--port`.

## Performance Tips

- Prefer a query to a scan. A scan reads the whole table, and filters are applied after reading, so they do not make it cheaper.
- Create an index for the attributes that you often filter by.
- Show fewer items per page if they are large.
- The number of items next to the name of a table comes from DynamoDB, which updates it about every six hours.

### Preview:
![dynamodb-dashboard](https://user-images.githubusercontent.com/25634165/213922274-d70cde00-4d70-47ac-ab84-68b6f0933d58.png)

![image](https://user-images.githubusercontent.com/25634165/215118400-fe18ea87-5562-4e7d-be7b-ccf61a3fbe99.png)

### Demo:

[▶ Watch the overview](https://github.com/user-attachments/assets/6fe7f078-5ecf-4d07-ae9b-b15108d095a0) — a web GUI to browse and manage DynamoDB, local or remote. npm or Docker. MIT.

[![DynamoDB Dashboard overview](docs/media/videos/overview.jpg)](https://github.com/user-attachments/assets/6fe7f078-5ecf-4d07-ae9b-b15108d095a0)

[▶ Getting started](https://github.com/user-attachments/assets/8e609038-8752-459a-ac65-e7925e3011a9) — connect to DynamoDB Local or AWS, scan a table, and edit an item as JSON.

[![Getting started with DynamoDB Dashboard](docs/media/videos/getting-started.jpg)](https://github.com/user-attachments/assets/8e609038-8752-459a-ac65-e7925e3011a9)

[▶ Managing tables](https://github.com/user-attachments/assets/cf4d13ea-0672-4702-8eb7-b57d34444691) — create tables, manage TTL and streams, and restore data.

[![Managing tables in DynamoDB Dashboard](docs/media/videos/managing-tables.jpg)](https://github.com/user-attachments/assets/cf4d13ea-0672-4702-8eb7-b57d34444691)

[▶ Full flow of using DynamoDB Dashboard](https://user-images.githubusercontent.com/25634165/192109458-a621bc06-788d-4d54-9dc2-9064380ee837.mp4)

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-orange?style=for-the-badge&logo=buy-me-a-coffee)](https://www.buymeacoffee.com/kritishdhaubanjar)

## Contributing

Bug reports and feature requests are welcome as [issues](https://github.com/kritish-dhaubanjar/dynamodb-dashboard/issues). To contribute a change:

1. Discuss new features in an issue first.
2. Fork the repository, and create a branch from `main`.
3. Follow the [development setup](#development-setup), and add tests for your change.
4. Run the tests and the linter, and open a pull request.

## Changelog

The changes of each version are listed in the [releases](https://github.com/kritish-dhaubanjar/dynamodb-dashboard/releases).

## Contributors ✨

Thanks goes to these wonderful people:

<table>
  <tr>
    <td align="center"><a href="https://github.com/sbimochan"><img src="https://avatars.githubusercontent.com/u/11685953?v=4" width="100px;" alt=""/><br /><sub><b>Bimochan Shrestha</b></sub></a><br /><a href="https://github.com/kritish-dhaubanjar/dynamodb-dashboard/commits?author=sbimochan" title="Commits">📖</a></td>
    <td align="center"><a href="https://github.com/bipinmdr07"><img src="https://avatars.githubusercontent.com/u/16375412?v=4" width="100px;" alt=""/><br /><sub><b>Bipin Manandhar</b></sub></a><br /><a href="https://github.com/kritish-dhaubanjar/dynamodb-dashboard/commits?author=bipinmdr07" title="Commits">📖</a></td>
    <td align="center"><a href="https://github.com/maskeynihal"><img src="https://avatars.githubusercontent.com/u/26411488?v=4" width="100px;" alt=""/><br /><sub><b>Nihal Maskey</b></sub></a><br /><a href="https://github.com/kritish-dhaubanjar/dynamodb-dashboard/commits?author=maskeynihal" title="Commits">📖</a></td>
    <td align="center"><a href="https://github.com/bhattaraib58"><img src="https://avatars.githubusercontent.com/u/15843175?v=4" width="100px;" alt=""/><br /><sub><b>Biplap Bhattarai</b></sub></a><br /><a href="https://github.com/kritish-dhaubanjar/dynamodb-dashboard/commits?author=bhattaraib58" title="Commits">📖</a></td>
    <td align="center"><a href="https://github.com/JimDabell"><img src="https://avatars.githubusercontent.com/u/5674?v=4" width="100px;" alt=""/><br /><sub><b>Jim Dabell</b></sub></a><br /><a href="https://github.com/kritish-dhaubanjar/dynamodb-dashboard/commits?author=JimDabell" title="Commits">📖</a></td>
    <td align="center"><a href="https://github.com/yyyoichi"><img src="https://avatars.githubusercontent.com/u/67273105?v=4" width="100px;" alt=""/><br /><sub><b>yyyoichi</b></sub></a><br /><a href="https://github.com/kritish-dhaubanjar/dynamodb-dashboard/commits?author=yyyoichi" title="Commits">📖</a></td>
    <td align="center"><a href="https://github.com/akhilputhiry"><img src="https://avatars.githubusercontent.com/u/747410?v=4" width="100px;" alt=""/><br /><sub><b>Akhil Lawrence </b></sub></a><br /><a href="https://github.com/kritish-dhaubanjar/dynamodb-dashboard/pulls?q=is%3Apr+author%3Aakhilputhiry+is%3Aclosed" title="Commits">📖</a></td>
    <td align="center"><a href="https://github.com/milan-trayt"><img src="https://avatars.githubusercontent.com/u/173245297?v=4" width="100px;" alt=""/><br /><sub><b>Milan Pokhrel</b></sub></a><br /><a href="https://github.com/kritish-dhaubanjar/dynamodb-dashboard/commits?author=milan-trayt" title="Commits">📖</a></td>
    <td align="center"><a href="https://github.com/rururunu"><img src="https://avatars.githubusercontent.com/u/191542284?v=4" width="100px;" alt=""/><br /><sub><b>runu</b></sub></a><br /><a href="https://github.com/kritish-dhaubanjar/dynamodb-dashboard/pulls?q=is%3Apr+state%3Aclosed+author%3Arururunu" title="Commits">📖</a></td>
  </tr>
</table>

# License
Distributed under the MIT License. See `LICENSE` for more information.
