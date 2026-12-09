# SmartGarden AI

## 1. Descrição da solução

Sistema de prescrição de cuidados com plantas. O usuário cadastra plantas com seus limites ideais de temperatura, umidade e luminosidade, registra leituras do ambiente e recebe:

- **as violações**, detectadas pelo backend com regras determinísticas (parâmetro, valor esperado, valor lido, desvio e severidade);
- **um diagnóstico e recomendações de cuidado**, redigidos por um LLM (Google Gemini) e **validados pelo backend** antes de chegar ao usuário;
- **o histórico** de cada planta, com todas as análises anteriores.

O LLM nunca decide o que está errado: ele só redige o texto das ações. Se ele falhar, demorar ou responder algo inconsistente, o sistema usa recomendações padrão por regras e a análise é concluída do mesmo jeito.

## 2. Tecnologias utilizadas

| Camada | Tecnologia |
|---|---|
| Backend | NestJS 11, TypeScript (strict) |
| Banco de dados | MySQL 8.4, Prisma 6 (migrations e seed) |
| Validação e documentação | Zod, Swagger (OpenAPI) |
| LLM | Google Gemini (API REST), com provedor local `fake` para rodar sem chave |
| Frontend | React 19, Vite, React Router, TanStack Query |
| Testes | Jest, Supertest |
| Infra | Docker Compose, Nginx, GitHub Actions |

## 3. Instalação e execução

Pré-requisitos: Docker Desktop. Para rodar sem Docker, Node.js 22.9+ (há um `.nvmrc`).

### Com Docker (recomendado)

```bash
cp .env.example .env          # Prompt de Comando (cmd) do Windows: copy .env.example .env
docker compose up --build
```

O `.env` é opcional com Docker: sem ele, o sistema sobe com os valores padrão.

O Compose sobe o MySQL, aplica as migrations, carrega 4 plantas de exemplo (só com o banco vazio) e sobe a API e o frontend:

- Frontend: http://localhost:8080
- API: http://localhost:3000/api
- Swagger: http://localhost:3000/api/docs (também pelo link "API" no topo do frontend)

Sem alterar o `.env`, o sistema usa o provedor `fake` e funciona sem chave de API. Para usar o Gemini, veja a seção 4.

Para apagar também os dados: `docker compose down -v`.

### Sem Docker

```bash
docker compose up -d db       # só o MySQL, na porta 3307

cd backend
npm install
npm run prisma:deploy         # cria as tabelas
npm run db:seed               # plantas de exemplo
npm run start:dev             # http://localhost:3000/api

cd ../frontend
npm install
npm run dev                   # http://localhost:5173
```

Os scripts do backend leem o `.env` da raiz, e o Vite encaminha `/api` para a API.

## 4. Variáveis de ambiente

Um único `.env` na raiz, usado pelo Docker e pela API local. As variáveis são validadas na inicialização: uma configuração inválida (ex.: `gemini` sem chave) impede a API de subir, com uma mensagem clara.

| Variável | Padrão | Descrição |
|---|---|---|
| `DATABASE_URL` | `mysql://root:root@localhost:3307/smartgarden` | Conexão da API local (no Docker, o Compose define a sua) |
| `MYSQL_ROOT_PASSWORD` / `MYSQL_PASSWORD` | `root` / `smartgarden` | Senhas do MySQL do Compose |
| `PORT` | `3000` | Porta da API |
| `LLM_PROVIDER` | `fake` | `fake` (local, sem custo) ou `gemini` |
| `GEMINI_API_KEY` | — | Obrigatória com `gemini` ([gerar chave](https://aistudio.google.com/apikey)) |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Modelo do Gemini |
| `LLM_TIMEOUT_MS` | `8000` | Tempo máximo de cada chamada |
| `LLM_TOTAL_TIMEOUT_MS` | `20000` | Prazo total, somando novas tentativas; esgotado, usa o fallback |
| `LLM_MAX_RETRIES` | `1` | Novas tentativas em falhas temporárias (0 a 3) |
| `LLM_RETRY_DELAY_MS` | `500` | Espera antes de uma nova tentativa |
| `LLM_MAX_OUTPUT_TOKENS` | `1024` | Teto de tokens de cada resposta do LLM |
| `LLM_CACHE_TTL_HOURS` | `168` | Por quanto tempo uma resposta pode ser reaproveitada; `0` desliga o cache |
| `PROMPT_VERSION` | `v2` | Versão do prompt (`v1` ou `v2`) |

## 5. Testes

```bash
cd backend
npm test              # unitários
npm run test:e2e      # rotas HTTP, banco em memória e LLM simulado
npm run test:int      # integração com MySQL real (precisa de: docker compose up -d db)
npm run lint

cd ../frontend
npm run typecheck
```

- **Unitários:** as regras de análise são funções puras, testadas nas bordas dos limites (desvio de 19,9 é severidade média, 20 é alta). O fluxo do LLM é testado com respostas erradas de propósito: timeout, HTTP 429/5xx, JSON inválido, recomendação contraditória e conteúdo injetado.
- **Ponta a ponta:** sobem a aplicação inteira e fazem requisições HTTP reais, cobrindo validação, códigos de status, formato de erro e os cenários do enunciado (incluindo o dos 15 °C).
- **Integração:** o banco em memória não pega erro de migration, de tipo de coluna ou de chave estrangeira. Uma suíte pequena roda contra o MySQL real, no banco `smartgarden_test`, e se recusa a rodar num banco cujo nome não termine em `_test`.

O **CI** (GitHub Actions) roda tudo isso a cada push, incluindo um MySQL 8.4 real, o build do frontend e o build das imagens Docker.

## 6. Arquitetura

```
backend/src/
├── plants/            CRUD de plantas
├── analysis/          rotas de análise e histórico, orquestração das recomendações
│   └── domain/        regras puras: violações, severidade, consistência, conflitos, recomendações padrão
├── llm/               interface LlmProvider, provedores Gemini e fake, prompts versionados
├── config/            validação das variáveis de ambiente
├── database/          PrismaService e seed
└── common/            filtro de erros, pipe de validação Zod, Swagger
frontend/src/          api (hooks TanStack Query), components, pages, styles
```

O backend é organizado em **módulos por área do negócio** (os *feature modules* do NestJS), com camadas dentro de cada módulo: controller (HTTP), service (caso de uso) e `domain/` para as regras. O domínio é TypeScript puro, sem Nest, Prisma ou Zod, e o **ESLint falha** se algum arquivo de `domain/` importar essas dependências.

O LLM fica atrás de uma interface (`LlmProvider`), com provedores trocáveis por configuração. O Prisma é usado direto nos services, sem camada de repositório.

**Fluxo de uma análise:**

```
leitura ─► regras do backend ─► violações (sem violações: fim, o LLM não é chamado)
                                    │
                    LLM (timeout, nova tentativa, prazo total)
                                    │
              formato validado com Zod ─► 1 tentativa de correção se inválido
                                    │
          consistência: descarta recomendação sem violação ou na direção contrária
                                    │
     violações sem recomendação aceita recebem a recomendação padrão por regras
                                    │
          alerta de conflito quando uma correção piora outro parâmetro
                                    │
     COMPLETED · PARTIAL (IA + regras) · FALLBACK (só regras) · NOT_REQUIRED
```

Toda análise é salva com o status do processamento, a origem das recomendações (`LLM`, `RULES` ou `NONE`) e os metadados da chamada: modelo, versão do prompt, latência, tokens, tentativas e erro.

**Banco:** `plants` → `analyses` (o histórico) → `violations` e `recommendations`. O diagrama está no [fim deste documento](#modelo-de-dados).

## 7. Principais decisões técnicas

**Regras e LLM**

- **O backend decide e o LLM só redige.** Violações, severidade, direção da correção, justificativa ("Temperatura 4 °C acima do máximo de 28 °C") e prioridade são calculadas pelo backend. O LLM escreve apenas o texto da ação, então um número inventado pelo modelo nunca chega ao usuário.
- **Validação da saída do LLM em duas etapas:** primeiro o formato (Zod), depois a coerência com as violações. No cenário especial do enunciado (15 °C, abaixo do mínimo), uma sugestão de "reduzir a temperatura" é descartada com o motivo registrado. As descartadas são salvas e exibidas.
- **Fallback por regras, não por IA.** Se o LLM falhar, uma tabela de ações padrão por parâmetro e direção garante uma resposta útil. Falha do LLM nunca derruba a requisição.
- **Severidade com limiares absolutos** (temperatura: 2 e 4 °C; umidade: 10 e 20 pontos). É o único critério que reproduz o exemplo do enunciado (4 °C → alta, 15 pontos → média); um critério percentual classificaria a umidade como mais grave.
- **Luminosidade é violação** quando difere do ideal, mesmo não aparecendo no exemplo de análise do enunciado, porque contraria o parâmetro cadastrado.
- **Alerta de conflito** (`caution`): com umidade baixa e pouca luz, levar a planta ao sol resseca o ar. São três regras explícitas, detectadas pelas direções exigidas e não pelo texto do modelo.
- **Prompt injection:** nome e espécie vão ao modelo num campo marcado como dado do usuário; a saída com link, HTML ou código é rejeitada; e, mesmo manipulado, o modelo não decide nada.
- **Prompts versionados** (`PROMPT_VERSION`), com a versão registrada em cada análise para comparar versões pelo histórico.
- **Controle de custo do LLM em três camadas:** não chamar quando não há violação; teto de tokens por resposta (uma resposta cortada no teto não é repetida e cai no fallback); e **cache** de respostas para análises idênticas (mesma planta e limites, mesma leitura, mesmo modelo e versão de prompt). O cache usa a própria tabela de análises, só reaproveita respostas completas do LLM e revalida a resposta com as regras atuais antes de usar. Tokens, latência e tentativas de cada análise ficam registrados.
- **Timeout por chamada e prazo total.** A nova tentativa só acontece em erro temporário (timeout, 429, 5xx); um erro 4xx, como chave inválida, não é repetido.

**API e banco**

- **Zod em vez de `class-validator`:** a mesma biblioteca valida a entrada da API, a resposta do LLM e o ambiente, e o Swagger é gerado dos mesmos schemas.
- **Snapshot dos limites na análise:** editar a planta não altera o histórico.
- **Excluir uma planta mantém o histórico** (`ON DELETE SET NULL`), sem precisar de *soft delete*.
- **Violações e recomendações em tabelas próprias**, com enums, em vez de JSON: integridade no banco e consultas possíveis (ex.: descartes por versão de prompt).
- **Listagem de plantas sem N+1:** a última leitura de cada planta vem em duas consultas fixas, qualquer que seja o número de plantas.
- **Formato de erro único** em todas as rotas (`statusCode`, `error`, `message`, `details`, `path`, `timestamp`), sem expor detalhes internos em erros 500.

**Frontend**

- A tela principal é a **análise**. Cada planta tem uma página com o histórico de leituras, e o diagnóstico mostra o ideal e o lido de cada parâmetro, sem jargão técnico. Os metadados do LLM ficam em "Detalhes técnicos", recolhidos.

## 8. Limitações conhecidas

- **O texto da ação e o diagnóstico são texto livre do LLM.** A direção é validada, mas um texto fora de contexto (sem link ou HTML) passaria. Evolução: o backend montar o diagnóstico e o LLM escolher entre ações pré-aprovadas.
- **A chamada ao LLM é síncrona:** no pior caso, a requisição espera o prazo total (20 s). Com volume, o ideal seria processar em fila e notificar o frontend.
- **Sem autenticação nem limite de requisições.** Qualquer cliente pode cadastrar plantas e gerar chamadas pagas ao LLM.
- **Limiares de severidade fixos**, iguais para todas as espécies.
- **Sem limite de requisições.** O risco principal é de custo: chamadas repetidas a `POST /analyses` geram chamadas pagas ao LLM. Evolução: limite por rota na aplicação (`@nestjs/throttler`) nessa rota e, em produção, um limite por IP também no proxy (depende do produto final).
- **Sem testes automatizados contra o Gemini real** (lentos, pagos e não determinísticos); o comportamento real foi verificado manualmente.
- **Frontend sem testes automatizados**, e os tipos da API são escritos à mão. Evolução: gerar os tipos a partir do OpenAPI.
- **O cache só acerta leituras idênticas.** Ajuda em repetições e dados digitados à mão; com sensores (32,4 °C × 32,7 °C), quase não acertaria. Seria preciso arredondar a leitura na chave, o que é uma decisão de produto.
- **Regras de conflito limitadas** a três combinações comuns, por escolha.

## Modelo de dados

Schema completo em [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma). Os campos marcados como *snapshot* copiam os dados da planta no momento da análise.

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
    enum recommendation_source "LLM | RULES | NONE"
    text diagnosis
    varchar llm_provider
    varchar llm_model
    varchar prompt_version
    int llm_latency_ms
    int llm_input_tokens
    int llm_output_tokens
    int llm_attempts
    varchar llm_error
    int cached_from_analysis_id "cache"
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
    varchar caution
    enum status "ACCEPTED | DISCARDED"
    varchar discard_reason
  }
```
