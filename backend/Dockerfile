# =============================================================================
# Dockerfile do backend (NestJS)
# =============================================================================
# Build multi-stage:
#   1. deps    -> instala as dependências (camada em cache)
#   2. build   -> compila o TypeScript e remove dependências de desenvolvimento
#   3. runtime -> imagem final enxuta, só com o necessário para executar
#
# O contexto de build é a própria pasta backend/ (ver docker-compose.yml).
# Rode "npm install" em backend/ ao menos uma vez antes do primeiro build,
# para gerar o package-lock.json (o "npm ci" abaixo depende dele).
# =============================================================================

# ---- Base -------------------------------------------------------------------
FROM node:22-alpine AS base
WORKDIR /app

# ---- 1. Dependências --------------------------------------------------------
FROM base AS deps
# Copiamos primeiro só os package*.json: se o código mudar mas as dependências
# não, o Docker reaproveita esta camada e o build fica bem mais rápido.
COPY package.json package-lock.json ./
RUN npm ci

# ---- 2. Build ---------------------------------------------------------------
FROM deps AS build
COPY . .
RUN npm run build && npm prune --omit=dev

# ---- 3. Runtime -------------------------------------------------------------
FROM base AS runtime
ENV NODE_ENV=production

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

EXPOSE 3000

# Roda como usuário sem privilégios (o usuário "node" já existe na imagem)
USER node

CMD ["node", "dist/main.js"]
