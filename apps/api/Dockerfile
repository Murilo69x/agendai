# syntax=docker/dockerfile:1
# Build a partir da raiz do monorepo: docker build -f apps/api/Dockerfile .
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter @agendai/api --ignore-scripts
COPY apps/api apps/api
RUN pnpm --filter @agendai/api build \
    && pnpm --filter @agendai/api deploy --prod --legacy /out \
    && cp -r apps/api/dist apps/api/prisma apps/api/prisma.config.ts /out/
    

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s CMD wget -qO- http://localhost:3000/api/health || exit 1
# Aplica migrações pendentes e sobe a API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
