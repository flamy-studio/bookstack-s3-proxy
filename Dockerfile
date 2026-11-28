# ---- Этап 1: сборка ----
FROM node:26-alpine AS builder

WORKDIR /app

COPY app/package.json app/package-lock.json ./
RUN npm ci --ignore-scripts

COPY app/tsconfig.json ./
COPY app/src ./src

RUN npm run build

# ---- Этап 2: рантайм ----
FROM node:26-alpine AS runtime
ENV NODE_ENV=production

WORKDIR /app

# Только production-зависимости
COPY app/package.json app/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY --from=builder /app/dist ./dist

# Запуск от непривилегированного пользователя
RUN addgroup -S media && adduser -S media -G media
USER media

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-8080}/health" || exit 1

CMD ["node", "dist/index.js"]
