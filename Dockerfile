# Multi-stage Next.js production image.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Defaults are for PRODUCTION behind Caddy (https, no ports): leave the URL/port args empty so
# lib/config.js builds https://<tenant>.<domain>/backend/... Only NEXT_PUBLIC_CENTRAL_DOMAIN,
# the Reverb key/host and NEXT_PUBLIC_CENTRAL_API_BASE need real values.
# The local test stack (backend/docker-compose.yml) passes its own http://...:8088 values.
ARG NEXT_PUBLIC_API_URL=
ARG NEXT_PUBLIC_CENTRAL_API_URL=
ARG NEXT_PUBLIC_CENTRAL_API_BASE=
ARG NEXT_PUBLIC_CENTRAL_DOMAIN=
ARG NEXT_PUBLIC_TENANT_ROOT_DOMAIN=
ARG NEXT_PUBLIC_CENTRAL_API_PORT=
ARG NEXT_PUBLIC_TENANT_API_PORT=
ARG NEXT_PUBLIC_REVERB_APP_KEY=
ARG NEXT_PUBLIC_REVERB_HOST=
ARG NEXT_PUBLIC_REVERB_PORT=443
ARG NEXT_PUBLIC_REVERB_SCHEME=https

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_CENTRAL_API_BASE=$NEXT_PUBLIC_CENTRAL_API_BASE \
    NEXT_PUBLIC_CENTRAL_API_URL=$NEXT_PUBLIC_CENTRAL_API_URL \
    NEXT_PUBLIC_CENTRAL_DOMAIN=$NEXT_PUBLIC_CENTRAL_DOMAIN \
    NEXT_PUBLIC_TENANT_ROOT_DOMAIN=$NEXT_PUBLIC_TENANT_ROOT_DOMAIN \
    NEXT_PUBLIC_CENTRAL_API_PORT=$NEXT_PUBLIC_CENTRAL_API_PORT \
    NEXT_PUBLIC_TENANT_API_PORT=$NEXT_PUBLIC_TENANT_API_PORT \
    NEXT_PUBLIC_REVERB_APP_KEY=$NEXT_PUBLIC_REVERB_APP_KEY \
    NEXT_PUBLIC_REVERB_HOST=$NEXT_PUBLIC_REVERB_HOST \
    NEXT_PUBLIC_REVERB_PORT=$NEXT_PUBLIC_REVERB_PORT \
    NEXT_PUBLIC_REVERB_SCHEME=$NEXT_PUBLIC_REVERB_SCHEME \
    NEXT_TELEMETRY_DISABLED=1

RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
