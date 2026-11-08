# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM dependencies AS source
COPY . .
# Only a parser placeholder: no database is contacted and no secret enters the build.
RUN DATABASE_URL=postgresql://build@127.0.0.1:5432/build npm run db:generate

FROM source AS builder
RUN DATABASE_URL=postgresql://build@127.0.0.1:5432/build npm run build
RUN test -f .next/standalone/server.js \
    && test -n "$(find app/generated/prisma -name 'libquery_engine-*.so.node' -print -quit)"

# An operator-only image, never the public application container. Includes the
# pinned CLI and seed dependencies from npm ci; no npx download at deployment.
FROM source AS migration
ENV NODE_ENV=production
USER node
ENTRYPOINT ["sh", "/app/deployment/app-entrypoint.sh"]
CMD ["npm", "run", "db:migrate"]

FROM base AS runtime
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
# Prisma's native engine at its custom generator output is copied explicitly;
# runtime JS dependencies remain traced by Next.js (see next.config.ts).
COPY --from=builder --chown=node:node /app/app/generated/prisma ./app/generated/prisma
COPY --chown=node:node deployment/app-entrypoint.sh deployment/database-url.mjs deployment/healthcheck.mjs ./deployment/
RUN mkdir -p .next/cache && chown node:node .next/cache
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD ["node", "deployment/healthcheck.mjs"]
ENTRYPOINT ["sh", "/app/deployment/app-entrypoint.sh"]
CMD ["node", "server.js"]
