# ─── Stage 1: Development ─────────────────────────────────────────────────────
FROM node:20-alpine AS development

WORKDIR /app

# Copiar manifiestos y .npmrc (incluye legacy-peer-deps=true)
COPY package.json package-lock.json .npmrc ./

# Instalar dependencias dentro del contenedor
RUN npm ci

# Copiar el código fuente
COPY . .

EXPOSE 5173

CMD ["npm", "run", "start", "--", "--host", "0.0.0.0", "--port", "5173"]

# ─── Stage 2: Build ───────────────────────────────────────────────────────────
FROM development AS builder

ARG VITE_API_URL=http://localhost:3000
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# ─── Stage 3: Production ──────────────────────────────────────────────────────
FROM nginx:alpine AS production

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
