# Stage 1: Build Vite frontend (base=/map/)
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend
COPY package.json package-lock.json* ./
RUN npm install
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
ARG VITE_NAVER_MAP_CLIENT_ID=""
ENV VITE_NAVER_MAP_CLIENT_ID=${VITE_NAVER_MAP_CLIENT_ID}
RUN npm run build

# Stage 2: Build Express inquiry/admin backend
FROM node:22-alpine AS server-builder
WORKDIR /app/server
COPY server/package.json server/package-lock.json* ./
RUN npm install
COPY server/tsconfig.json ./
COPY server/src ./src
RUN npm run build

# Stage 3: Production runtime
FROM node:22-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json* ./
RUN npm install --omit=dev
COPY --from=server-builder /app/server/dist ./dist
COPY --from=frontend-builder /app/frontend/dist ./public

ENV NODE_ENV=production
ENV PORT=8081
ENV DATA_DIR=/app/data
VOLUME ["/app/data"]
EXPOSE 8081
CMD ["node", "dist/index.js"]
