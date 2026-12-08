# SmartGarden AI

Sistema inteligente de prescrição de cuidados com plantas: cadastro de plantas, registro de condições ambientais, detecção de violações por regras de negócio e geração de recomendações com IA generativa (LLM).

> 🚧 **Em desenvolvimento.** A documentação completa (arquitetura, decisões técnicas, limitações) será adicionada ao longo do projeto.

## Estrutura do repositório

Backend e frontend são **projetos independentes no mesmo repositório**: cada um tem seu próprio `package.json`, `package-lock.json` e `Dockerfile`. O `docker-compose.yml` na raiz sobe os dois juntos.

```
ai-case/
├── backend/                 API NestJS
│   ├── prisma/              Schema do banco e migrations (Prisma)
│   ├── src/
│   │   ├── domain/          Regras de negócio puras (sem dependência de framework)
│   │   ├── modules/         Módulos do Nest (controllers e services por funcionalidade)
│   │   ├── infra/           Integrações externas (banco de dados, LLM) e seed
│   │   ├── common/          Itens transversais (filtros de erro, pipes)
│   │   └── config/          Configuração e validação de variáveis de ambiente
│   └── test/                Testes de integração (e2e)
├── frontend/                React + Vite
│   └── src/
│       ├── api/             Cliente HTTP e hooks de dados (TanStack Query)
│       ├── components/      Componentes reutilizáveis
│       ├── pages/           Telas: Plantas, Análise, Histórico
│       └── styles/          Estilos globais e variáveis de cor
├── docker-compose.yml
└── .env.example
```

**Por que projetos independentes e não npm workspaces?** Considerei workspaces com um pacote de tipos compartilhado, mas o ganho não compensava a complexidade de build (NestJS em CommonJS × Vite em ESM). O contrato entre os dois lados será garantido pelo OpenAPI gerado pela API.

## Stack

| Camada | Tecnologia |
|---|---|
| Backend | NestJS 11, TypeScript (strict) |
| Frontend | React 19, Vite, React Router, TanStack Query |
| Banco de dados | MySQL 8, Prisma ORM (migrations e seed) |
| Testes | Jest + Supertest |
| Infra | Docker Compose, Nginx |

## Banco de dados

MySQL 8 com **Prisma** (schema em [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma)). As tabelas são criadas por migrations versionadas, e o seed carrega 4 plantas de exemplo (a Samambaia com os parâmetros do enunciado), cobrindo os três níveis de luminosidade.

### Diagrama

```mermaid
erDiagram
  plants ||--o{ analyses : "tem"
  analyses ||--|{ violations : "detecta"
  analyses ||--o{ recommendations : "prescreve"

  plants {
    int id PK
    varchar name
    varchar species
    float temperature_min "°C"
    float temperature_max "°C"
    float humidity_min "%"
    float humidity_max "%"
    enum luminosity "LOW | INDIRECT | DIRECT"
    datetime created_at
    datetime updated_at
  }

  analyses {
    int id PK
    int plant_id FK "nulo se a planta for excluída"
    varchar plant_name "snapshot"
    varchar plant_species "snapshot"
    float expected_temperature_min "snapshot"
    float expected_temperature_max "snapshot"
    float expected_humidity_min "snapshot"
    float expected_humidity_max "snapshot"
    enum expected_luminosity "snapshot"
    float temperature "leitura"
    float humidity "leitura"
    enum luminosity "leitura"
    enum condition_status "OK | ATTENTION"
    enum processing_status "COMPLETED | PARTIAL | FALLBACK | NOT_REQUIRED"
    enum recommendation_source "LLM | SIMILAR_CASE | RULES | NONE"
    text diagnosis
    varchar problem_signature "busca de casos similares"
    varchar llm_provider
    varchar llm_model
    varchar prompt_version
    int llm_latency_ms
    int llm_input_tokens
    int llm_output_tokens
    varchar llm_error
    datetime created_at
  }

  violations {
    int id PK
    int analysis_id FK
    enum parameter "TEMPERATURE | HUMIDITY | LUMINOSITY"
    enum condition "ABOVE_MAX | BELOW_MIN | MISMATCH"
    float deviation "nulo em MISMATCH"
    enum severity "LOW | MEDIUM | HIGH"
  }

  recommendations {
    int id PK
    int analysis_id FK
    int position
    enum parameter
    enum direction "INCREASE | DECREASE"
    text action
    text reason
    enum priority "LOW | MEDIUM | HIGH"
    enum status "ACCEPTED | DISCARDED"
    varchar discard_reason
  }
```

### Tabelas

| Tabela | O que guarda |
|---|---|
| `plants` | Plantas cadastradas e seus limites ideais de temperatura, umidade e luminosidade. |
| `analyses` | Cada leitura de ambiente e o resultado da análise: snapshot da planta, valores lidos, status, diagnóstico e metadados da chamada ao LLM. É o **histórico**. |
| `violations` | Violações detectadas **pelas regras do backend** em cada análise (nunca pelo LLM). |
| `recommendations` | Recomendações de cuidado de cada análise, **inclusive as descartadas** pela validação. |

### Decisões

- **Snapshot dos parâmetros na análise.** A análise copia os limites da planta usados no cálculo. Se a planta for editada depois, o histórico continua mostrando com quais limites ela foi analisada.
- **Excluir uma planta não apaga o histórico.** A chave estrangeira usa `ON DELETE SET NULL`: a análise perde o vínculo, mas mantém nome, espécie e parâmetros pelo snapshot. Por isso não foi preciso usar *soft delete* (que exigiria filtrar registros excluídos em toda consulta).
- **Violações e recomendações em tabelas próprias, não em JSON.** Ficam tipadas por enums, com integridade garantida pelo banco, e podem ser consultadas (ex.: quantas recomendações do LLM foram descartadas por versão de prompt).
- **Sem duplicação na violação.** Valores esperado e lido não são repetidos em `violations`: já estão em `analyses`. A violação guarda só o que é dela: tipo, desvio e severidade.
- **Recomendações descartadas são guardadas** (`status = DISCARDED` + motivo). Isso dá transparência ao usuário e permite medir a qualidade das respostas do LLM.
- **`problem_signature` indexado.** Chave determinística do problema (ex.: `TEMPERATURE:ABOVE_MAX:HIGH|HUMIDITY:BELOW_MIN:MEDIUM`), usada para encontrar casos similares já validados quando o LLM estiver indisponível.
- **Status separados:** `condition_status` diz se a planta está bem (resultado das regras); `processing_status` diz como terminou a geração das recomendações (inclusive falhas do LLM); `recommendation_source` diz de onde elas vieram.
- **Enums no banco** para todos os valores fechados (luminosidade, severidade, status), evitando textos inválidos.
- **Índices** em `analyses(plant_id, created_at)` e `analyses(created_at)` para o histórico filtrado e paginado, mais as chaves estrangeiras.
- **Unidades:** temperatura em °C e umidade em % (0 a 100). `FLOAT` é suficiente para leituras de sensor; não há cálculos financeiros que exijam `DECIMAL`.
- **Ids numéricos (`AUTO_INCREMENT`).** O formato `PLANT-001` do enunciado é tratado como apresentação: o frontend formata o id.

## Pré-requisitos

- Node.js 22+ (há um `.nvmrc` na raiz: `nvm use`)
- npm 10+
- Docker Desktop (opcional, para rodar em containers)

## Como executar

### Localmente

A API precisa do MySQL. O jeito mais simples é subir só o banco pelo Docker:

```bash
# Na raiz: sobe apenas o MySQL (porta 3307 no seu computador)
docker compose up -d db
```

Depois, em dois terminais:

```bash
# Terminal 1 - API em http://localhost:3000/api
cd backend
cp .env.example .env       # no Windows (PowerShell): Copy-Item .env.example .env
npm install                # também gera o Prisma Client
npx prisma migrate deploy  # cria as tabelas
npm run db:seed            # plantas de exemplo
npm run start:dev

# Terminal 2 - Frontend em http://localhost:5173
cd frontend
npm install
npm run dev
```

Em desenvolvimento, o Vite encaminha as chamadas `/api` para a API (proxy), então o frontend e a API conversam sem configuração de CORS. O cabeçalho do frontend mostra se a API está online.

Para inspecionar o banco: `npm run prisma:studio` (em `backend/`) ou qualquer cliente MySQL em `localhost:3307` (usuário `root`, senha `root`).

### Com Docker

Rode `npm install` em `backend/` e em `frontend/` ao menos uma vez (gera os `package-lock.json` usados no build). Depois, na raiz:

```bash
docker compose up --build
```

Ordem de subida, cada serviço esperando o anterior ficar saudável:

1. `db`: MySQL 8, com os dados num volume persistente.
2. `api`: aplica as migrations, roda o seed e sobe a API.
3. `web`: Nginx servindo o frontend e fazendo o proxy de `/api` para a API.

- Frontend: http://localhost:8080
- API: http://localhost:3000/api/health
- MySQL: `localhost:3307`

Para apagar também os dados do banco: `docker compose down -v`.

## Testes

```bash
cd backend
npm test             # testes unitários
npm run test:e2e     # testes de integração

cd ../frontend
npm run typecheck    # checagem de tipos
```
