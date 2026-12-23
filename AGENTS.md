# AGENTS.md

DynamoDB Dashboard: Vue 3 + Vite SPA (`app/`) served by an Express 5 API (`server/`) that wraps DynamoDB (and DynamoDB Local), plus an MCP endpoint. Three independent package.json/yarn.lock files: root (tooling only), `app`, `server`. Node 22 (`.nvmrc`), Yarn 1.

## Commands (run from repo root unless noted)

- Install: `make install` (runs `yarn` in root, `app`, `server`).
- Dev (both servers): `make watch`; or separately `cd server && yarn dev`, `cd app && yarn dev`.
- Build everything: `make all` — first `clean` (deletes all three `node_modules`, `app/dist`, `server/build`) and reinstalls, then `prepare` (Prettier `--list-different` check in `app` and `server`; fails the build on unformatted files), builds `app` (`yarn build-only`, no type-check), builds `server` (`yarn build`, Babel `src/` → `build/`), then copies `app/dist` → `server/build/public`. The server serves the SPA from `build/public`.
- Run built CLI: `node server/build/bin/cli.js start [--port 4567] [--host 0.0.0.0] [--prefix dynamodb] [-d]`. `make start` builds then runs this.
- App type-check: `cd app && yarn type-check`. App lint: `cd app && yarn lint` or root `yarn app:lint`.
- Server lint: `cd server && yarn lint`. Root `yarn server:lint` / `server:lint:fix` are miswired to `app` — don't use them.
- Formatting: Prettier configs in `app/` and `server/` (double quotes, trailing commas, printWidth 120, 2 spaces, Vue `singleAttributePerLine`). `yarn prettify` writes; `yarn prettier` only checks. Husky pre-commit runs `lint-staged`, which runs `app:prettify`/`server:prettify` on the whole package.
- No tests exist. `server`'s `yarn test` is a placeholder that exits 1. CI (`build.yml`) only runs `make publish` (Prettier check + build + `npm publish --dry-run`), not lint or type-check; CodeQL is the only analysis. Run `yarn prettify` in `app`/`server` before pushing.

## Entry points and routing

- Dev server entry is `server/src/index.js` (used by `yarn dev` / `make watch`): hardcodes port 4567 and `/dynamodb` prefix, enables CORS `*`. It is separate from the CLI entry.
- Shipped CLI entry is `server/src/bin/cli.js` → `server/src/bin/server.js`. It mounts API at `/<prefix>/api`, static SPA at `/<prefix>`, SPA fallback `/<prefix>/*file`, and **always mounts MCP at `/mcp`** (not under `--prefix`).
- `server/src/routes.js` mounts `table.routes.js` + `item.routes.js` under `/tables` and `database.routes.js` under `/database`. HTTP validation uses Joi schemas in `server/src/schemas/` + `server/src/validators/`; Zod is only for MCP tool schemas in `server/src/mcp/`.
- Route paths are duplicated in three places: `server/src/routes/*.js`, `server/src/mcp/config/routes.js`, and `app/src/constants/routes.ts`. Update all that apply when adding/changing endpoints.
- Server controllers are thin; DynamoDB logic lives in `server/src/services/*.service.js`. `server/src/config/aws.js` is a singleton `AWS` holding `dynamodb`, `document` (DocumentClient), and `dynamodbStreams`; services accept an `AWS` instance for source/target credentials. The table restore progress is streamed via SSE (`/database/stream/:uid`) through a module-global `EventEmitter` and single `AbortController` in `database.controller.js`.
- App: axios baseURL is set globally in `app/src/main.ts` from `VITE_API_BASE_URL`; API calls are wrappers in `app/src/services/`, state is a hand-rolled Vue `reactive` store object in `app/src/store/` (not Pinia/Vuex), `@` aliases `app/src`.

## Environment and build quirks

- Server loads `server/.env` via `dotenv/config`. Variables: `AWS_REGION`, `AWS_ENDPOINT`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`. Code uses AWS SDK v3 (`@aws-sdk/client-dynamodb`, `lib-dynamodb`), despite README references to v2.
- App uses Vite env files in `app/`: `VITE_APP_BASE_URL` becomes Vite `base` (SPA path prefix), `VITE_API_BASE_URL` becomes axios baseURL. `.env.local` points at `http://localhost:4567/dynamodb/api` for `make watch`; `.env.production` uses relative `/dynamodb/api` for the bundled build. The `/dynamodb` prefix must match the server's `--prefix`; Docker replaces it via `sed` on `.env.production`.
- Server source uses ESM `import`/`export` and `__dirname`, then Babel transpiles to CommonJS in `server/build` (no `"type": "module"`). The streams worker is spawned from `config/aws.js` using `src/workers/stream/index.js` in dev (with `@babel/register` when `NODE_ENV=development`) and the compiled path in production.
- MCP tools call the dashboard's own HTTP API via `server/src/mcp/config/axios.js`, so they depend on the server config (host/port/prefix) initialized in `server/src/constants/config.js`.
