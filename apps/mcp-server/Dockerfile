# Build from the repository root:
#   docker build -t zakatflow-mcp -f apps/mcp-server/Dockerfile .

FROM node:22-slim AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
# npm ci checks the lockfile against every workspace, so all manifests are needed
COPY packages/core/package.json ./packages/core/
COPY apps/mcp-server/package.json ./apps/mcp-server/
COPY apps/web/package.json ./apps/web/
COPY apps/chatgpt-widget/package.json ./apps/chatgpt-widget/

FROM manifests AS builder
RUN npm ci --ignore-scripts --workspace=packages/core --workspace=apps/chatgpt-widget --workspace=apps/mcp-server
COPY packages/core ./packages/core
COPY apps/chatgpt-widget ./apps/chatgpt-widget
COPY apps/mcp-server ./apps/mcp-server
RUN npm run build --workspace=packages/core \
 && npm run build --workspace=apps/chatgpt-widget \
 && npm run build --workspace=apps/mcp-server

FROM manifests AS runtime-deps
RUN npm ci --ignore-scripts --omit=dev --workspace=packages/core --workspace=apps/mcp-server

FROM node:22-slim AS runner
ENV NODE_ENV=production
ENV PORT=8080
WORKDIR /app
COPY --from=runtime-deps /app ./
COPY --from=builder /app/packages/core/dist ./packages/core/dist
COPY --from=builder /app/apps/chatgpt-widget/dist/index.html ./apps/chatgpt-widget/dist/index.html
COPY --from=builder /app/apps/mcp-server/dist ./apps/mcp-server/dist

USER node
EXPOSE 8080
WORKDIR /app/apps/mcp-server
CMD ["node", "dist/index.js"]
