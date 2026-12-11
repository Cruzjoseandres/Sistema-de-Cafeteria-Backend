# ─── Stage 1: Base ────────────────────────────────────────────────────────────
FROM node:20-alpine AS base

WORKDIR /app

# Copiar archivos de dependencias
COPY package.json yarn.lock ./

# ─── Stage 2: Development ─────────────────────────────────────────────────────
FROM base AS development

# Instalar TODAS las dependencias (incluyendo devDependencies para hot-reload y build)
RUN yarn install --frozen-lockfile

# Copiar el código fuente
COPY . .

ENV PORT=3000
EXPOSE 3000

# Comando de inicio en desarrollo con watch
CMD ["yarn", "start:dev"]

# ─── Stage 3: Build ───────────────────────────────────────────────────────────
FROM development AS builder

# Compilar TypeScript → dist/
RUN yarn build

# ─── Stage 4: Production ──────────────────────────────────────────────────────
FROM base AS production

# Instalar SOLO dependencias de producción (más liviano)
RUN yarn install --frozen-lockfile --production

# Copiar el build compilado desde el stage anterior
COPY --from=builder /app/dist ./dist

# Render inyecta el puerto via la variable PORT; NestJS escucha en 3000 por defecto
ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

# Comando de inicio en producción
CMD ["node", "dist/main"]
