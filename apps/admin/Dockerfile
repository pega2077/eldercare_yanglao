FROM node:20-bookworm AS build

WORKDIR /app

ENV CI=true

RUN corepack enable && corepack prepare pnpm@8.12.1 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/admin/package.json apps/admin/package.json
COPY apps/admin-api/package.json apps/admin-api/package.json
COPY packages/prisma/package.json packages/prisma/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN pnpm install --frozen-lockfile --filter @yanglao/admin...

COPY . .

RUN pnpm --filter @yanglao/admin build

FROM nginx:1.27-alpine

COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html
