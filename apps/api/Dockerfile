# Build context: repository root.
FROM public.ecr.aws/docker/library/node:22-alpine AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo

FROM base AS build
# Manifests first so the dependency layer is cached until a lockfile or manifest changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @shop/api...
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY apps/api apps/api
# @shop/contracts is bundled by tsup, so the deployed package only needs production dependencies.
RUN pnpm --filter @shop/api build \
 && pnpm --filter @shop/api deploy --prod /out

FROM public.ecr.aws/docker/library/node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=8080
WORKDIR /app
# Pick up OS security fixes published after the base image was built.
RUN apk upgrade --no-cache
# The runtime only needs node; package managers bundled in the base image are unused attack surface.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
      /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
COPY --from=build /out/package.json ./package.json
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "dist/server.js"]
