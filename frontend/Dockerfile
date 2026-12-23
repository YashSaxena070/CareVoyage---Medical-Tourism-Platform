# syntax=docker/dockerfile:1

FROM node:22-trixie-slim AS build
WORKDIR /src
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Next.js writes this address into the build. Browsers never see it.
ARG BACKEND_URL=http://backend:8080
ENV BACKEND_URL=$BACKEND_URL
RUN mkdir -p public && npm run build

FROM node:22-trixie-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
# Not 127.0.0.1: Next.js takes that for another server and would then redirect the translated pages without end
ENV HOSTNAME=0.0.0.0
# Longer than the two minutes of the proxy, so that it never uses a connection that is just being closed
ENV KEEP_ALIVE_TIMEOUT=130000
WORKDIR /app
COPY --from=build /src/.next/standalone ./
COPY --from=build /src/.next/static ./.next/static
COPY --from=build /src/public ./public
# The only folder that Next.js may write to
RUN mkdir -p .next/cache && chown node:node .next/cache
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=4 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/robots.txt').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
