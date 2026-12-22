ARG PORT_ARG=4567
ARG HOST_ARG=0.0.0.0
ARG PREFIX_ARG=dynamodb

# Stage I [server-builder]
FROM node:22-alpine AS server-builder

WORKDIR /usr/src/server
COPY ["./server/package.json", "./server/yarn.lock", "./"]
RUN yarn install --frozen-lockfile
COPY ./server ./
ENV NODE_ENV=production
RUN yarn build
RUN rm -rf node_modules
RUN yarn install --production --frozen-lockfile

# Stage II [app-builder]
FROM node:22-alpine AS app-builder

ARG PREFIX_ARG
WORKDIR /usr/src/app
COPY ["./app/package.json", "./app/yarn.lock", "./"]
RUN yarn install --frozen-lockfile
COPY ./app ./
RUN sed -i "s/dynamodb/$PREFIX_ARG/g" .env.production
ENV NODE_ENV=production
RUN yarn build-only

# Stage III [dynamodb-dashboard]
FROM node:22-alpine

ARG HOST_ARG
ARG PORT_ARG
ARG PREFIX_ARG

ENV PORT=$PORT_ARG
ENV HOST=$HOST_ARG
ENV PREFIX=$PREFIX_ARG

WORKDIR /usr/dynamodb-dashboard

COPY --from=server-builder /usr/src/server/yarn.lock ./
COPY --from=server-builder /usr/src/server/package.json ./
COPY --from=server-builder /usr/src/server/build ./build
COPY --from=server-builder /usr/src/server/node_modules ./node_modules
COPY --from=app-builder /usr/src/app/dist ./build/public

EXPOSE $PORT

USER node

CMD ["sh", "-c", "node build/bin/cli.js start --prefix=$PREFIX --port=$PORT --host=$HOST -d"]
