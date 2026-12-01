FROM node:20-bookworm

WORKDIR /app

ENV CI=true

RUN corepack enable && corepack prepare pnpm@8.12.1 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/admin/package.json apps/admin/package.json
COPY apps/admin-api/package.json apps/admin-api/package.json
COPY packages/prisma/package.json packages/prisma/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN pnpm install --frozen-lockfile

COPY . .

ENV DATABASE_URL=postgresql://postgres:postgres@localhost:5432/yanglao
RUN pnpm --filter @yanglao/prisma generate

CMD ["pnpm", "--filter", "@yanglao/admin-api", "start"]
