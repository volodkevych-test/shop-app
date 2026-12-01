# shop

A small sample online shop, used to demonstrate a pull request to production delivery flow.
It has a product catalog, a cart and checkout, and nothing more.

## Layout

| Path | What it is |
|---|---|
| `apps/web` | Storefront. Next.js App Router, built as a standalone server. Listens on port 3000. |
| `apps/api` | HTTP API. Fastify with a DynamoDB single-table repository. Listens on port 8080. |
| `packages/contracts` | Shared zod schemas and TypeScript types for products, carts and orders. |
| `e2e` | Playwright end-to-end tests that run against a deployed environment. |
| `ci` | Build specs and scripts used by CI and CD. |
| `.github/workflows` | GitHub Actions workflows that trigger and gate the builds. |

The browser only talks to the web app. Pages render on the server and call the API at `API_URL`.
The web app's route handlers (`/api/cart`, `/api/cart/items`, `/api/orders`) forward cart and order
requests to the API and keep the cart id in an httpOnly cookie.

## Requirements

- Node.js 22 (see `.nvmrc`)
- pnpm 9, via `corepack enable`
- Docker, for building images

## Local development

```sh
corepack enable
pnpm install

# API with an in-memory store and the sample catalog
STORE=memory SEED_ON_START=true pnpm --filter @shop/api dev

# Storefront, in another terminal
API_URL=http://localhost:8080 pnpm --filter @shop/web dev
```

Open http://localhost:3000.

### Checks

```sh
pnpm lint
pnpm typecheck
pnpm test     # unit tests; JUnit reports go to reports/junit/
pnpm build
```

### End-to-end tests

The e2e suite needs a running shop. `BASE_URL` is required.

```sh
pnpm --filter @shop/e2e exec playwright install chromium
BASE_URL=http://localhost:3000 pnpm --filter @shop/e2e test:smoke   # read-only checks
BASE_URL=http://localhost:3000 pnpm --filter @shop/e2e test:full    # includes placing an order
```

Reports go to `e2e/reports/junit/e2e.xml`.

## Configuration

| Service | Variable | Description |
|---|---|---|
| api | `PORT` | Listen port, default `8080`. |
| api | `STORE` | `dynamodb` (default) or `memory`. |
| api | `TABLE_NAME` | DynamoDB table, required when `STORE=dynamodb`. |
| api | `AWS_REGION` | Region of the table. |
| api | `SEED_ON_START` | `true` to insert the sample catalog at startup. Existing products are kept. |
| web | `PORT` | Listen port, default `3000`. |
| web | `API_URL` | Base URL of the API. Read at request time, so it is not needed at build time. |

Health checks: `GET /health` on the API and `GET /api/health` on the web app. Both return `{"status":"ok"}`.
The web health check does not call the API.

## Containers

Both Dockerfiles use the repository root as the build context.

```sh
docker build -f apps/api/Dockerfile -t shop-api .
docker build -f apps/web/Dockerfile -t shop-web .

docker network create shop
docker run --rm -d --name shop-api --network shop -e STORE=memory -e SEED_ON_START=true shop-api
docker run --rm -d --name shop-web --network shop -p 127.0.0.1:3000:3000 -e API_URL=http://shop-api:8080 shop-web
```

The images run as a non-root user.

## CI/CD

GitHub Actions only trigger and gate the work. The builds themselves run in AWS CodeBuild using the
build specs in `ci/buildspecs`, and deployments use AWS CodeDeploy blue/green deployments to ECS.

1. **Pull request**: lint, typecheck, unit tests, image builds and security scans.
2. **Merge queue**: images are built, deployed to a staging environment and checked with the full e2e suite.
3. **Release**: after a merge, the verified images are promoted to production and checked with the smoke suite.

The infrastructure for these environments lives in a separate repository.

## Release flow

1. Pull request: build, unit tests and security scans run for every change in parallel.
2. Merge queue: the change is combined with the latest `main`, deployed to a free staging environment and verified with end-to-end tests.
3. After merge: the verified images are promoted to production without a rebuild, then smoke-tested.

