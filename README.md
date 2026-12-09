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
│   │   ├── plants/          Cadastro de plantas (CRUD)
│   │   ├── analysis/        Análise de condições: rotas, histórico e recomendações
│   │   │   └── domain/      Regras puras: violações, severidade, assinatura, recomendações por regras
│   │   ├── health/          Health check
│   │   ├── database/        PrismaService e seed
│   │   ├── common/          Filtro de erros, pipes de validação, OpenAPI
│   │   ├── app.module.ts
│   │   ├── app.setup.ts     Prefixo /api, filtro global e Swagger
│   │   └── main.ts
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
| Validação e documentação | Zod, Swagger (OpenAPI) |
| Testes | Jest + Supertest |
| Infra | Docker Compose, Nginx |

## Arquitetura do backend

O código é organizado em **módulos por área do negócio** (os *feature modules* recomendados pela documentação do NestJS), e não em pastas por camada técnica: tudo o que pertence a plantas fica em `plants/`, tudo o que pertence à análise ficará em `analysis/`. Dentro de cada módulo, as camadas continuam separadas: controller (HTTP), service (caso de uso) e, quando há regras de negócio, `domain/`.

```
src/plants/
├── plants.module.ts       registra controller e service no Nest
├── plants.controller.ts   camada HTTP: rotas, validação de entrada, Swagger
├── plants.service.ts      caso de uso: buscar, criar, atualizar, excluir
├── plants.schemas.ts      schemas Zod da entrada e da saída (os DTOs)
└── plants.mapper.ts       converte o formato da API ↔ colunas do banco
```

**Regras de negócio ficam em pastas `domain/`** dentro do módulo que as usa (a análise terá `src/analysis/domain/`). O código de domínio é puro: só funções e tipos TypeScript, sem NestJS, sem Prisma, sem Zod. Isso permite testá-lo sem mocks e garante que as regras não dependem do LLM nem do banco.

Essa regra é **verificada pelo ESLint**: um arquivo dentro de qualquer `domain/` que importe `@nestjs/*`, `@prisma/*`, `zod` ou código de `database/`, `llm/` ou `common/` faz o lint falhar.

**Validação com Zod.** A validação segue a abordagem de schemas descrita na documentação do NestJS (*Pipes → Object schema validation*); os tipos de entrada e saída (DTOs) são inferidos dos schemas. Ver também [API › Decisões](#decisões-1).

## Regras de análise

A análise das condições é feita **somente pelo backend, com regras determinísticas** (`backend/src/analysis/domain/`). O LLM nunca decide o que está errado: ele só redige as recomendações a partir das violações que o backend calculou.

### Como uma leitura é avaliada

Cada parâmetro da leitura é comparado com os limites da planta:

| Parâmetro | Violação | Quando |
|---|---|---|
| Temperatura / umidade | `ABOVE_MAX` | valor **acima** do máximo |
| Temperatura / umidade | `BELOW_MIN` | valor **abaixo** do mínimo |
| Luminosidade | `MISMATCH` | nível diferente do ideal |

- **Os limites são inclusivos:** para a faixa 18–28 °C, tanto 18 °C quanto 28 °C estão OK.
- **O desvio** é a distância até o limite violado (32 °C com máximo de 28 °C → desvio de 4 °C), arredondado a 2 casas para evitar ruído de ponto flutuante.
- **Status:** `OK` sem violações; `ATTENTION` com pelo menos uma.

### Severidade

| Parâmetro | LOW | MEDIUM | HIGH |
|---|---|---|---|
| Temperatura | desvio < 2 °C | 2 a < 4 °C | ≥ 4 °C |
| Umidade | desvio < 10 p.p. | 10 a < 20 p.p. | ≥ 20 p.p. |
| Luminosidade | — | um nível de diferença (ex.: indireta → direta) | extremos opostos (sombra ↔ sol direto) |

**Por que limiares absolutos e não percentuais?** O exemplo do enunciado classifica a temperatura 4 °C acima como `HIGH` e a umidade 15 p.p. abaixo como `MEDIUM`. Qualquer critério percentual (desvio em relação à faixa ou ao limite) classificaria a umidade como mais grave, contrariando o exemplo. Limiares absolutos por parâmetro reproduzem o exemplo e refletem que a temperatura causa estresse mais rápido que a umidade. Os limiares ficam numa tabela única (`severity.ts`) e poderiam, numa evolução, variar por espécie.

**Luminosidade não tem `LOW`:** qualquer luz errada é relevante; a severidade só distingue um nível de diferença (`MEDIUM`) de extremos opostos (`HIGH`).

**Divergência do enunciado:** o exemplo de análise do enunciado não lista a luminosidade (planta pede luz indireta, leitura indica direta). Optei por tratá-la como violação, pois contraria o parâmetro cadastrado.

### Assinatura do problema

Cada análise gera uma chave determinística do problema, por exemplo:

```
TEMPERATURE:ABOVE_MAX:HIGH|HUMIDITY:BELOW_MIN:MEDIUM|LUMINOSITY:INDIRECT>DIRECT:MEDIUM
```

Ela não depende do valor exato lido (33 °C e 34 °C acima de 28 °C geram a mesma chave), só do tipo e da severidade de cada violação. É usada para encontrar **casos similares já validados** quando o LLM estiver indisponível. Na luminosidade, a chave registra a direção (`INDIRECT>DIRECT` é excesso de luz; `INDIRECT>LOW`, falta), porque as recomendações são opostas.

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

## API

Documentação interativa (Swagger): **http://localhost:3000/api/docs** (no Docker, também em http://localhost:8080/api/docs). O schema OpenAPI em JSON fica em `/api/docs-json`.

### Plantas

| Método | Rota | Descrição | Respostas |
|---|---|---|---|
| `GET` | `/api/plants` | Lista as plantas, em ordem alfabética | 200 |
| `GET` | `/api/plants/:id` | Busca uma planta | 200, 400, 404 |
| `POST` | `/api/plants` | Cadastra uma planta | 201, 400 |
| `PUT` | `/api/plants/:id` | Atualiza todos os dados de uma planta | 200, 400, 404 |
| `DELETE` | `/api/plants/:id` | Exclui uma planta (o histórico de análises é mantido) | 204, 400, 404 |

O corpo segue o formato do enunciado:

```json
{
  "name": "Samambaia",
  "species": "Nephrolepis exaltata",
  "parameters": {
    "temperature": { "min": 18, "max": 28 },
    "humidity": { "min": 50, "max": 80 },
    "luminosity": "INDIRECT"
  }
}
```

**Regras de validação:**

- `name` (até 100 caracteres) e `species` (até 150) são obrigatórios; espaços nas pontas são removidos.
- Temperatura entre -20 °C e 60 °C; umidade entre 0% e 100%.
- O mínimo deve ser **menor** que o máximo.
- `luminosity`: `LOW` (sombra), `INDIRECT` (luz indireta) ou `DIRECT` (sol direto).
- Números enviados como texto (`"18"`) são rejeitados.

### Análises

| Método | Rota | Descrição | Respostas |
|---|---|---|---|
| `POST` | `/api/analyses` | Registra as condições ambientais de uma planta e devolve a análise completa | 201, 400, 404 |
| `GET` | `/api/analyses` | Histórico paginado, da mais recente para a mais antiga. Filtros: `plantId`, `page` (padrão 1), `limit` (padrão 10, máximo 50) | 200, 400 |
| `GET` | `/api/analyses/:id` | Detalhes de uma análise | 200, 400, 404 |

Corpo do `POST` (formato do enunciado):

```json
{
  "plantId": 1,
  "environment": { "temperature": 32, "humidity": 35, "luminosity": "DIRECT" }
}
```

A resposta traz a análise completa: snapshot dos parâmetros da planta, leitura, `status` (`OK` ou `ATTENTION`), violações com valor esperado, valor lido, desvio e severidade, diagnóstico, recomendações, recomendações descartadas e os dados do processamento (`processing`: status, origem das recomendações e metadados do LLM).

Sem violações, o sistema não gera recomendações (`processing.status = NOT_REQUIRED`).

### Formato de erro

Todas as rotas respondem erros no mesmo formato:

```json
{
  "statusCode": 400,
  "error": "BAD_REQUEST",
  "message": "Dados inválidos",
  "details": [
    { "field": "parameters.temperature.min", "message": "Temperatura: o mínimo deve ser menor que o máximo" }
  ],
  "path": "/api/plants",
  "timestamp": "2026-12-08T19:40:00.000Z"
}
```

`details` aparece só em erros de validação. Erros inesperados respondem 500 com uma mensagem genérica, sem expor detalhes internos (que ficam no log).

### Decisões

- **Zod em vez de `class-validator`** (o padrão do Nest): a mesma biblioteca vai validar a entrada da API, a resposta do LLM e as variáveis de ambiente. Um *pipe* próprio (`ZodValidationPipe`) aplica os schemas, e o Swagger é gerado a partir deles (`z.toJSONSchema`), então a documentação não fica desatualizada em relação à validação.
- **Contrato aninhado, banco plano.** A API usa o formato do enunciado (`parameters.temperature.min`); um *mapper* converte para as colunas da tabela. O formato da API pode mudar sem migration, e vice-versa.
- **`PUT` em vez de `PATCH`.** O formulário sempre envia a planta completa, o que simplifica a validação (o mesmo schema do cadastro).
- **Sem camada de repositório.** O service usa o Prisma diretamente; com operações simples de CRUD, um repositório só repassaria chamadas. A lógica de negócio que importa (análise) fica no domínio, isolada.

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
npm test             # testes unitários (regras de análise e de validação)
npm run test:e2e     # testes de integração das rotas HTTP

cd ../frontend
npm run typecheck    # checagem de tipos
```

Os testes de integração sobem a aplicação inteira e fazem requisições HTTP reais, mas usam um banco **em memória** no lugar do Prisma: testam rotas, validação, códigos de status e formato de erro sem precisar de MySQL.
