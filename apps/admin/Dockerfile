FROM node:20-bookworm AS build

WORKDIR /app

ENV CI=true

RUN corepack enable && corepack prepare pnpm@8.12.1 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/admin/package.json apps/admin/package.json
COPY apps/staff/package.json apps/staff/package.json
COPY apps/admin-api/package.json apps/admin-api/package.json
COPY packages/prisma/package.json packages/prisma/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN pnpm install --frozen-lockfile --filter @yanglao/admin... --filter @yanglao/staff...

COPY . .

RUN pnpm --filter @yanglao/admin build && pnpm --filter @yanglao/staff build

FROM nginx:1.27-alpine

COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html
COPY --from=build /app/apps/staff/dist /usr/share/nginx/html/staff
