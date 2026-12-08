# =============================================================================
# Dockerfile do frontend (React + Vite) servido pelo Nginx
# =============================================================================
# 1. build   -> gera os arquivos estáticos com o Vite
# 2. runtime -> Nginx serve os estáticos e faz proxy de /api para o backend
#
# Por que proxy no Nginx?
#   O frontend chama sempre "/api/...", no mesmo domínio. Assim:
#   - não há problema de CORS;
#   - a URL da API não fica "chumbada" no build;
#   - nenhuma credencial chega ao navegador (a chave do LLM fica só na API).
#
# O contexto de build é a própria pasta frontend/ (ver docker-compose.yml).
# =============================================================================

# ---- 1. Build ---------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- 2. Runtime -------------------------------------------------------------
FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
