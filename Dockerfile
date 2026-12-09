# Build and verify the production bundle.
FROM node:26-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run typecheck && npm run build && npm test

# Minimal runtime image. No source secrets or development dependencies.
FROM node:26-bookworm-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4317 APP_PRIVATE_BIND=true TRUST_PROXY=false
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public
COPY --from=build /app/src ./src
USER node
EXPOSE 4317
CMD ["node", "src/interfaces/http/server.ts"]
