# Plano de implementação — Nature Gestão

Fonte de verdade da tarefa. Substitui o `plano-48h.md` (removido) e o cronograma de `analise-inicial.md` §9. O escopo é **completo**, sem cortes por prazo. A execução é feita por agents em paralelo e está ordenada por dependência.

## 0. Decisões fechadas

| Tema | Decisão |
|---|---|
| Stack | FastAPI async + SQLAlchemy 2 async + asyncpg + Alembic + pdfplumber; React + Vite + TS; **PostgreSQL 18** |
| Arquitetura | Monolito modular (`product`, `supplier`, `importing`, `pricing`, `shared`); **imagem única** (o FastAPI serve o SPA) |
| Escopo | MVP RF01–RF10 completo. Nenhuma funcionalidade de evolução (§3.2 do PDF) |
| Login | Não há |
| Local | Docker Compose (`db` + `app`) |
| Git | `feature/*` → `development` → `stage` → `main`; **1 aprovação** de outro colaborador em todas; promoções por merge commit |
| CI | GitHub Actions com backend, frontend, build da imagem, E2E e **SonarCloud com Quality Gate** |
| CD | **Opção A**: integração GitHub da HospedeAqui. `stage` com autoDeploy; `main` com deploy manual (aprovação) |
| Hospedagem | HospedeAqui em workspace descartável, região `br-sp`, Postgres gerenciado por ambiente |
| Fora | Secret scanning |
| Idioma | UI em pt-BR, código em inglês |
| PDFs sucessivos | Gerados pela equipe no mesmo layout dos originais |
| Apresentações | Cada coluna de preço = uma apresentação comparada |

**Sonar no PDF do professor:** o `requisitos.pdf` **não** exige SonarCloud nem análise estática. A única menção relacionada é o propósito pedagógico ("práticas de versionamento, **qualidade**, integração contínua..."). Os RNF exigem testes (RNF03) e CI que reprova quando há falha (RNF04). O Sonar entra por decisão do usuário, alinhado à aula do professor, e reforça o eixo "qualidade".

## 1. Backlog (E0): histórias de usuário

O Orquestrador cria uma Issue por história, com label `story` mais o RF/RNF, e um GitHub Project (quadro) com as colunas Todo / In progress / In review / Done. Os PRs referenciam as Issues (`Closes #n`).

| ID | História | Critério de aceite | Ref. |
|---|---|---|---|
| US01 | Como comprador, quero cadastrar, consultar e editar produtos internos | Campos do RF01; código único; edição persiste | RF01 |
| US02 | Como comprador, quero cadastrar e consultar fornecedores com o layout do PDF deles | Nome único; layout obrigatório | RF02 |
| US03 | Como comprador, quero enviar o PDF de um fornecedor e ver a tentativa registrada | Data, arquivo, quantidade de itens e status registrados; falhas também | RF04 |
| US04 | Como comprador, quero conferir os itens extraídos antes de concluir | Ref., descrição, unidade, apresentação, quantidade e preço visíveis | RF05 |
| US05 | Como comprador, quero ver itens inválidos ou não reconhecidos como pendentes | Motivo textual por item | RF06 |
| US06 | Como comprador, quero associar itens do fornecedor a produtos internos, com sugestão quando houver, e que o sistema lembre o vínculo | Vínculo reaproveitado na próxima importação | RF03, §5 |
| US07 | Como comprador, quero concluir a importação preservando o histórico | Histórico só com inserção; PARTIAL quando há pendência | §5 |
| US08 | Como comprador, quero resolver pendências de uma importação já concluída | O item resolvido entra no histórico com comparação | RF06, §5 |
| US09 | Como comprador, quero ver aumento, redução, igualdade, novo e pendente, com valores e % | Rótulo + ícone + valor; % só com anterior > 0 | RF07, RF08, RF10 |
| US10 | Como comprador, quero consultar o histórico por produto, fornecedor e importação | Filtros combináveis | RF09 |
| US11 | Como comprador, quero saber quais itens não vieram no PDF mais recente | Itens ausentes listados, com o último preço mantido | §5 |
| US12 | Como comprador, quero ser impedido de importar o mesmo arquivo duas vezes | 409 com link para a importação original | §5 |
| NF01 | Repositório com branches, PRs revisados e proteção | Rulesets ativos; PRs com aprovação | RNF01 |
| NF02 | Build automatizado do back (uv) e do front (npm) | Jobs no CI | RNF02 |
| NF03 | Testes das regras críticas | 6 testes nomeados, verdes | RNF03 |
| NF04 | Pipeline GitHub Actions que reprova quando há falha + Quality Gate do SonarCloud | Checks obrigatórios | RNF04 |
| NF05 | Configuração por env, sem segredos no repositório | `.env.example`; secrets no GitHub/plataforma | RNF05 |
| NF06 | Dockerfile + Compose com instruções | Sobe só pelo README | RNF06 |
| NF07 | Logs rastreáveis de importação | Eventos com `import_id` e `reason` | RNF07 |
| NF08 | README completo | Requisitos, execução, testes, pipeline, deploy, demo | RNF08 |
| NF09 | Deploy em stage (automático) e produção (manual) na HospedeAqui | Healthcheck verde nos dois | decisão do usuário |

## 2. Ordem de execução (por dependência)

```
Onda 0 ─ pré-requisitos (usuário + Orquestrador)
  gh login · rulesets · colaboradores · SonarCloud (org, projeto, token, SONAR_TOKEN) · Issues/Project
        │
Onda 1 ─ fundações (paralelo total)
  BE1 shared/health/layouts ─ BE2 migration ─ BE4 Dockerfile/Compose/CI(+sonar)
  FE1 esqueleto+lint+test ─ FE2 api types/client
  QA1 PDFs de amostra ─ QA2 esqueleto Playwright
        │  ◆ C1: compose sobe · CI verde (backend, frontend, docker-build, sonar)
Onda 2 ─ cadastros e núcleo puro (paralelo)
  BE3 CRUD · BE5 parser · BE7a compare() + 6 testes críticos
  FE3 Produtos · FE4 Fornecedores · FE9 ClassificationBadge/formatação
  QA3 E2E dos cadastros
        │  ◆ C2: CRUD via UI; parser lê todos os samples
Onda 3 ─ importação e histórico (paralelo; o FE usa o contrato §3)
  BE6 importing (upload, sugestão, patch, confirm, resolve, ausentes) · BE7b histórico/consulta · BE8 logs
  FE5 upload · FE6 revisão · FE7 resultado/pendências/ausentes · FE8 histórico
  QA4 E2E completo §6 (local)
        │  ◆ C3: E2E local verde; Quality Gate passa
Onda 4 ─ fechamento
  BE9 README · QA5 job e2e no CI · correções
        │  ◆ C4: todos os checks verdes em development
Onda 5 ─ promoção e deploy (Orquestrador; aprovação do usuário a cada passo)
  provisiona HospedeAqui (stage + prod) → PR development→stage → autoDeploy stage → QA6 smoke stage
  → PR stage→main → deploy manual prod → QA6 smoke prod
```

Regras de paralelismo:
- O Frontend nunca espera o Backend: usa os tipos do §3 e mocks nos testes. Ele liga no back real quando o endpoint correspondente estiver pronto (o Backend avisa o Frontend direto).
- **Donos de arquivos compartilhados:**
  - Backend: `ci.yml` (exceto o job `e2e`), `Dockerfile`, `docker-compose.yml`, `.env.example`, `sonar-project.properties` e `README.md`;
  - QA: job `e2e`, `e2e/`, `samples/` e `scripts/`;
  - o Frontend informa ao Backend os comandos e caminhos de cobertura.
- Commits, PRs, rulesets, Issues e deploy: só o Orquestrador (AGENTS.md §2 e §14).
- **Gargalo humano:** cada PR exige a aprovação de outro colaborador humano. Para não travar, agrupar em **1 PR por onda** em `development` (5 PRs no total, mais 2 de promoção).

## 3. Contratos

### 3.1 Convenções

- Base `/api`, JSON e nomes em `snake_case`.
- Dinheiro e quantidades decimais trafegam como **string** (`"32.00"`). O percentual vai como string com 2 casas, arredondamento HALF_UP (`"9.38"`). O front formata em pt-BR.
- `reference_date` no formato `YYYY-MM-DD`; timestamps ISO-8601 em UTC.
- Formato de erro único: `{ "error": { "code": "...", "message": "pt-BR", "details": { } } }`. Validação → 422 com `code: "validation_error"` e `details.fields`.

### 3.2 Enums

| Enum | Valores | UI pt-BR |
|---|---|---|
| `Classification` | `INCREASED`, `DECREASED`, `UNCHANGED`, `NEW`, `PENDING` | Aumentou ▲ / Diminuiu ▼ / Sem alteração = / Novo ★ / Pendente ⚠ |
| `ImportStatus` | `AWAITING_REVIEW`, `COMPLETED`, `PARTIAL`, `FAILED` | Aguardando revisão / Concluída / Concluída com pendências / Falhou |
| `ImportItemStatus` | `VALID`, `PENDING` | Válido / Pendente |
| `IssueCode` | `missing_price`, `zero_price`, `invalid_price`, `unlinked`, `duplicated_in_file` | Preço ausente / Preço zero / Preço inválido / Sem produto associado / Duplicado no arquivo |
| `ProductStatus` | `ACTIVE`, `INACTIVE` | Ativo / Inativo |
| `LayoutCode` | `supplier_1_ref_unit_bale`, `supplier_2_wholesale_retail` | rótulos vindos de `GET /api/layouts` |
| Códigos de erro | `not_found`, `duplicate_code`, `duplicate_name`, `duplicate_file`, `layout_mismatch`, `pdf_without_text`, `pdf_unreadable`, `file_too_large`, `unsupported_file_type`, `reference_date_before_last_import`, `invalid_status`, `item_not_valid`, `superseded_by_later_import`, `validation_error` | mensagem pt-BR vinda do back |

Classificação na UI: **sempre** rótulo + ícone + valor, nunca só cor.

### 3.3 Endpoints

| Método e rota | Entrada | Saída | Erros |
|---|---|---|---|
| `GET /api/health` | — | `{"status":"ok"}` | — |
| `GET /api/layouts` | — | `[{code, label}]` | — |
| `GET /api/products` | `?q=` | `Product[]` | — |
| `POST /api/products` | `ProductInput` | 201 `Product` | 409 `duplicate_code`, 422 |
| `GET /api/products/{id}` | — | `Product` | 404 |
| `PUT /api/products/{id}` | `ProductInput` | `Product` | 404, 409, 422 |
| `GET /api/suppliers` | — | `Supplier[]` | — |
| `POST /api/suppliers` | `SupplierInput` | 201 `Supplier` | 409 `duplicate_name`, 422 |
| `GET /api/suppliers/{id}` | — | `Supplier` | 404 |
| `POST /api/imports` | multipart: `supplier_id`, `reference_date` (opcional, padrão hoje), `file` | 201 `ImportDetail` (`AWAITING_REVIEW`) | 404 supplier; 409 `duplicate_file` (`details.import_id`, `details.existing_import_id`); 422 `layout_mismatch` / `pdf_without_text` / `pdf_unreadable` / `reference_date_before_last_import` (`details.import_id`); 413; 415 |
| `GET /api/imports` | `?supplier_id=` | `ImportSummary[]` (recentes primeiro) | — |
| `GET /api/imports/{id}` | — | `ImportDetail` | 404 |
| `PATCH /api/imports/{id}/items/{item_id}` | `{ "price"?: "32.00"\|null, "product_id"?: int\|null }` | `ImportItem` (status e issues recalculados) | 404; 409 `invalid_status` (só em `AWAITING_REVIEW`, ou em `PARTIAL` com item `PENDING` ainda não registrado) |
| `POST /api/imports/{id}/confirm` | — | `ImportDetail` (comparações e ausentes preenchidos) | 409 `invalid_status` |
| `POST /api/imports/{id}/items/{item_id}/resolve` | — | `ImportDetail` | 409 `invalid_status` (import não `PARTIAL`), `item_not_valid`, `superseded_by_later_import` |
| `GET /api/price-history` | `?product_id=&supplier_id=&import_id=` | `PriceHistoryEntry[]` (recentes primeiro) | — |

Toda tentativa de upload com fornecedor existente gera um registro em `imports`, inclusive as que falham, que ficam com status `FAILED` e `error_code`.

### 3.4 Schemas

```text
ProductInput   { code: str(1..50), name: str(1..200), category: str|null, unit: str(1..20),
                 purchase_price: dec|null, sale_price: dec|null,
                 stock_current: dec = "0", stock_minimum: dec = "0", status: ProductStatus = ACTIVE }
Product        ProductInput + { id: int, created_at, updated_at }

SupplierInput  { name: str(1..200), tax_id: str|null, layout_code: LayoutCode }
Supplier       SupplierInput + { id: int, created_at }

ImportSummary  { id: uuid, supplier_id, supplier_name, file_name, file_hash, reference_date,
                 status: ImportStatus, item_count, valid_count, pending_count,
                 error_code: str|null, error_message: str|null, created_at, confirmed_at|null }
ImportDetail   ImportSummary + { items: ImportItem[], absent_items: AbsentItem[] }

ImportItem     { id, line_number, page_number, supplier_reference|null, description, unit|null,
                 presentation, quantity: dec|null, price: dec|null,
                 status: ImportItemStatus, issues: IssueCode[],
                 product_id|null, product_name|null, auto_linked: bool,
                 suggested_product_id|null, suggested_product_name|null,
                 recorded: bool,
                 comparison: Comparison|null }

Comparison     { classification, previous_price|null, current_price|null,
                 difference|null, variation_percent|null }

AbsentItem     { supplier_item_id, supplier_reference|null, description, presentation, unit|null,
                 product_id|null, product_name|null, last_price: dec, last_reference_date: date }

PriceHistoryEntry { id, import_id, reference_date, recorded_at, supplier_id, supplier_name,
                    supplier_reference|null, description, presentation, unit|null,
                    product_id, product_name, price, previous_price|null, difference|null,
                    variation_percent|null, classification }
```

### 3.5 Regras de negócio

- **Status do item:** `VALID` quando `price > 0` **e** `product_id` está definido **e** não há `duplicated_in_file`; caso contrário, `PENDING` com as issues correspondentes. `recorded = true` quando o item já entrou no `price_history`.
- **Apresentação por coluna de preço:**
  - `supplier_1_ref_unit_bale`: `Preço KG` gera `UNIDADE` e `Preço Fardo` gera `FARDO`, ambas com `unit` = coluna `Unidade`.
  - `supplier_2_wholesale_retail`: `ATACADO` e `VAREJO`, com `unit` extraída da descrição por `\d+(G|KG|ML|L)\b` ou `null`.
- **Chave do item do fornecedor:** `(supplier_id, item_key, presentation, unit_key)`, em que `item_key` = `supplier_reference` ou a descrição normalizada (maiúsculas, sem acento via NFKD, espaços colapsados, trim) e `unit_key` = `unit` ou `""`.
- **Auto-associação:** se a chave já tem um `supplier_items.product_id` salvo, o item vem com `product_id` preenchido e `auto_linked = true`.
- **Sugestão** (só quando não há vínculo salvo):
  - se o `supplier_reference` é igual ao `products.code`, ou a descrição normalizada é igual ao nome normalizado de exatamente 1 produto ativo, preenche `suggested_product_id`;
  - **não associa**: o usuário aceita via PATCH com `product_id`;
  - mais de 1 candidato → sem sugestão.
- **Ordem temporal:** no upload, se `reference_date` < a maior `reference_date` das importações `COMPLETED`/`PARTIAL` do mesmo fornecedor → 422 `reference_date_before_last_import`, com a tentativa registrada como `FAILED`.
- **Confirm** (uma transação, só a partir de `AWAITING_REVIEW`):
  1. Upsert de `supplier_items` para todos os itens com `product_id` (grava o vínculo).
  2. Para cada `VALID`: anterior = último `price_history` do mesmo `supplier_item_id`, por `reference_date` desc e depois `recorded_at` desc. Aplica `compare()`, insere o `price_history` e marca `recorded = true`.
  3. Para cada `PENDING`: `classification = PENDING`, sem histórico.
  4. **Ausentes:** todo `supplier_item` do fornecedor que tem `price_history` e não aparece nesta importação gera uma linha em `import_absences`, com o último preço válido. Nada é descontinuado.
  5. Status final `COMPLETED` se `pending_count == 0`; senão, `PARTIAL`. Preenche `confirmed_at`.
- **Resolve** (pendência depois de confirmar):
  - permitido quando a importação está `PARTIAL` e o item está `PENDING` sem registro;
  - o usuário corrige via PATCH até o item ficar `VALID`, depois chama `resolve`;
  - se já existe `price_history` do mesmo `supplier_item_id` com `reference_date` > a desta importação → 409 `superseded_by_later_import`;
  - caso contrário, faz upsert do vínculo, aplica `compare()` contra o último preço com `reference_date` ≤ a desta importação, insere no histórico e recalcula os contadores;
  - com 0 pendentes, a importação passa para `COMPLETED`.
- **`compare(previous: Decimal | None, current: Decimal) -> Comparison`** (função pura):
  - `None` → `NEW`, com `difference` e `%` nulos;
  - atual > anterior → `INCREASED`; atual < anterior → `DECREASED`; igual → `UNCHANGED`;
  - `difference = current − previous`;
  - `% = (current − previous) / previous × 100`, só quando `previous > 0`, HALF_UP com 2 casas.
- **Duplicidade:** SHA-256 do arquivo. Se já existe uma importação do mesmo fornecedor com o mesmo hash em `AWAITING_REVIEW`/`COMPLETED`/`PARTIAL` → 409, com a tentativa registrada como `FAILED`.
- **Preço de venda:** nenhuma rota de importação altera `products`.
- **Número pt-BR:** remove `R$` e espaços, depois o `.` de milhar, troca `,` por `.` e converte para `Decimal`, nunca `float`. Vazio ou `-` → `missing_price`; `0` → `zero_price`; negativo ou não numérico → `invalid_price`.

### 3.6 Parser

- Interface `PriceListParser` (Protocol, com `layout_code`, `matches(document)` e `parse(document) -> ParseResult`), mais o motor `ColumnTableParser(LayoutSpec)`.
- Palavras obtidas com `pdfplumber.extract_words()`. O cabeçalho é a linha que contém todos os rótulos do layout e define as faixas X das colunas. As linhas são agrupadas por Y com tolerância de cerca de 3 pt.
- Cada linha gera N itens, um por coluna de preço.
- **Descrição em 2 linhas:** uma linha sem referência e sem preço, com palavras só na coluna de descrição, a no máximo 1,5× o espaçamento médio de linha do item anterior, é concatenada à descrição desse item.
- **Várias páginas:** o cabeçalho repetido é ignorado e as linhas continuam.
- **Linhas fora do padrão** (rodapé, total) são ignoradas e viram uma `document_issue` informativa.
- **Erros de documento:** página sem texto → `pdf_without_text`; falha ao abrir → `pdf_unreadable`; cabeçalho não encontrado → `layout_mismatch`.
- Mesma chave duas vezes no mesmo arquivo → as duas ocorrências ficam com `duplicated_in_file`.

### 3.7 Modelo de dados (migration `0001`, com as guardas de existência)

```text
products        id serial PK, code varchar(50) UNIQUE NOT NULL, name varchar(200) NOT NULL,
                category varchar(100), unit varchar(20) NOT NULL,
                purchase_price numeric(12,2), sale_price numeric(12,2),
                stock_current numeric(12,3) NOT NULL DEFAULT 0, stock_minimum numeric(12,3) NOT NULL DEFAULT 0,
                status varchar(10) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE')),
                created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()

suppliers       id serial PK, name varchar(200) UNIQUE NOT NULL, tax_id varchar(20),
                layout_code varchar(50) NOT NULL, created_at timestamptz NOT NULL DEFAULT now()

supplier_items  id serial PK, supplier_id FK NOT NULL, item_key varchar(200) NOT NULL,
                presentation varchar(30) NOT NULL, unit_key varchar(20) NOT NULL DEFAULT '',
                supplier_reference varchar(50), description varchar(300) NOT NULL,
                product_id FK products NULL, created_at, updated_at,
                UNIQUE (supplier_id, item_key, presentation, unit_key)

imports         id uuid PK, supplier_id FK NOT NULL, file_name varchar(255) NOT NULL,
                file_hash char(64) NOT NULL, file_size int NOT NULL, reference_date date NOT NULL,
                status varchar(20) NOT NULL CHECK (status IN ('AWAITING_REVIEW','COMPLETED','PARTIAL','FAILED')),
                item_count int NOT NULL DEFAULT 0, valid_count int NOT NULL DEFAULT 0,
                pending_count int NOT NULL DEFAULT 0, error_code varchar(50), error_message text,
                created_at timestamptz NOT NULL DEFAULT now(), confirmed_at timestamptz
                UNIQUE INDEX uq_imports_active_hash ON (supplier_id, file_hash)
                    WHERE status IN ('AWAITING_REVIEW','COMPLETED','PARTIAL')

import_items    id serial PK, import_id FK NOT NULL, line_number int NOT NULL, page_number int NOT NULL,
                supplier_reference varchar(50), description varchar(300) NOT NULL,
                normalized_description varchar(300) NOT NULL, unit varchar(20),
                presentation varchar(30) NOT NULL, quantity numeric(12,3), price numeric(12,2),
                raw_line text, status varchar(10) NOT NULL, issues jsonb NOT NULL DEFAULT '[]',
                product_id FK products NULL, auto_linked bool NOT NULL DEFAULT false,
                suggested_product_id FK products NULL, supplier_item_id FK supplier_items NULL,
                recorded bool NOT NULL DEFAULT false,
                classification varchar(10), previous_price numeric(12,2),
                difference numeric(12,2), variation_percent numeric(9,2)

price_history   id serial PK, supplier_item_id FK NOT NULL, import_id FK NOT NULL,
                import_item_id FK UNIQUE NOT NULL, price numeric(12,2) NOT NULL CHECK (price > 0),
                reference_date date NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now(),
                previous_price numeric(12,2), difference numeric(12,2), variation_percent numeric(9,2),
                classification varchar(10) NOT NULL
                INDEX ix_price_history_item_date (supplier_item_id, reference_date DESC, recorded_at DESC)

import_absences id serial PK, import_id FK NOT NULL, supplier_item_id FK NOT NULL,
                last_price numeric(12,2) NOT NULL, last_reference_date date NOT NULL,
                UNIQUE (import_id, supplier_item_id)
```

O PDF não é persistido: ficam só o hash, o nome e o tamanho. O `price_history` só recebe inserções.

### 3.8 Logs (RNF07)

JSON numa linha em stdout:
- campos: `timestamp`, `level`, `event`, `import_id`, `supplier_id`, `file_name`, `reason`, `item_count`, `pending_count`;
- eventos: `import.started`, `import.extracted`, `import.failed`, `import.confirmed`, `import.item_resolved`.

Consulta:
- local: `docker compose logs app | grep <import_id>`;
- stage/prod: logs do app no painel da HospedeAqui.

## 4. Infra, CI, SonarCloud e CD

### 4.1 Local

- `docker-compose.yml`:
  - `db`: `postgres:18` com healthcheck `pg_isready` e volume montado em `/var/lib/postgresql`;
  - `app`: build do `Dockerfile`, `depends_on: db (service_healthy)`, porta `${APP_PORT:-8000}`, `RUN_MIGRATIONS_ON_START=true`.
- `Dockerfile` multi-stage:
  1. `node:22-alpine`: build do front;
  2. `python:3.12-slim` + `uv`, com o back e o `frontend/dist`; usuário **não root**; `start.sh` roda `alembic upgrade head` se `RUN_MIGRATIONS_ON_START=true` e depois `uvicorn`.
- O FastAPI serve o `dist` em `/` com fallback para `index.html` nas rotas que não começam com `/api`.
- Variáveis: `APP_ENV`, `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `APP_PORT`, `LOG_LEVEL`, `MAX_UPLOAD_MB`, `RUN_MIGRATIONS_ON_START`. O `.env.example` tem placeholders e o `.env` fica no `.gitignore`.

### 4.2 `.github/workflows/ci.yml`

Gatilhos: `push` e `pull_request` para `development`, `stage` e `main`.

| Job | Depende de | Passos | Artefatos |
|---|---|---|---|
| `backend` | — | `uv sync --frozen`; `ruff check`; `ruff format --check`; `alembic upgrade head` (service `postgres:18`); `pytest --cov=app --cov-report=xml:coverage.xml --cov-fail-under=80 --junitxml=test-results/junit.xml` | `backend/coverage.xml`, `backend/test-results/junit.xml` |
| `frontend` | — | `npm ci`; `npm run lint`; `npm run typecheck`; `npm run test:coverage` (Vitest, thresholds de 80% em linhas e branches, reporter `lcov`); `npm run build` | `frontend/coverage/lcov.info` |
| `docker-build` | backend, frontend | `docker build` da imagem única | — |
| `sonar` | backend, frontend | `actions/checkout` com `fetch-depth: 0`; download dos artefatos de cobertura; `SonarSource/sonarqube-scan-action` (major atual fixado) com `env: SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}` e `-Dsonar.qualitygate.wait=true` (Quality Gate reprovado = job falha) | — |
| `e2e` | docker-build | `cp .env.example .env`; `docker compose up -d --build --wait`; `npx playwright test` em `e2e/`; `docker compose logs app > compose-app.log` (sempre) | relatório Playwright, `compose-app.log` |
| `promotion-source` | — (só em PR para `stage`/`main`) | falha se `head_ref` não for `development` (para `stage`) ou `stage` (para `main`) | — |

Checks obrigatórios nos rulesets:
- `development`: `backend`, `frontend`, `docker-build`, `sonar`, `e2e`;
- `stage` e `main`: os mesmos + `promotion-source`.

### 4.3 `sonar-project.properties` (raiz)

```properties
sonar.organization=<ORGANIZATION_KEY>
sonar.projectKey=<PROJECT_KEY>
sonar.projectName=Nature Gestão
sonar.sourceEncoding=UTF-8

sonar.sources=backend/app,frontend/src
sonar.tests=backend/tests,frontend/src
sonar.test.inclusions=frontend/src/**/*.test.ts,frontend/src/**/*.test.tsx
sonar.exclusions=frontend/src/**/*.test.ts,frontend/src/**/*.test.tsx

sonar.python.version=3.12
sonar.python.coverage.reportPaths=backend/coverage.xml
sonar.python.xunit.reportPath=backend/test-results/junit.xml
sonar.javascript.lcov.reportPaths=frontend/coverage/lcov.info

sonar.coverage.exclusions=frontend/src/main.tsx,frontend/src/vite-env.d.ts,frontend/src/shared/api/types.ts
sonar.cpd.exclusions=backend/migrations/**
```

- `backend/migrations` fica fora de `sonar.sources`, logo fora da análise.
- **Caminhos de cobertura (pegadinha conhecida):**
  - Back: rodar o pytest dentro de `backend/` com `[tool.coverage.run] relative_files = true`. Se o Sonar mostrar 0% no back, ajustar o `<source>` do `coverage.xml` para `backend`.
  - Front: o lcov do Vitest grava `SF:src/...`. Antes do scan, reescrever com `sed -i 's#^SF:src/#SF:frontend/src/#' frontend/coverage/lcov.info`.
- O critério de pronto exige cobertura **visível e maior que 0** nas duas linguagens no painel do SonarCloud.
- **Quality Gate "Sonar way"** (código novo):
  - cobertura ≥ 80%;
  - duplicação ≤ 3%;
  - nota A em confiabilidade, segurança e manutenibilidade;
  - 100% dos *security hotspots* revisados.
- Como o gate exige 80% de cobertura, o alvo é **≥ 80% nos dois lados**, travado no próprio CI (`--cov-fail-under=80` e os thresholds do Vitest).
- Para evitar hotspots: container sem root, nenhuma credencial literal fora do `.env.example` (com placeholder), sem `eval` nem regex vulnerável.
- Hotspots que mesmo assim surgirem precisam ser **revisados no painel pelo usuário**, porque um agent não revisa no Sonar.

### 4.4 CD na HospedeAqui (opção A)

Quem executa: o Orquestrador, via MCP da plataforma, com a confirmação do usuário a cada promoção (AGENTS.md §14).

| Recurso | stage | production |
|---|---|---|
| Workspace / environment | `nature-gestao` / `stage` | `nature-gestao` / `production` |
| Banco | `nature-stage-db`, `postgres:18`, `publicAccess: false`, `br-sp` | `nature-prod-db`, idem |
| App | `nature-stage`: GitHub, branch `stage`, `buildPack: dockerfile`, porta 8000, `reservedMemoryMb: 512`, **`autoDeploy: true`** | `nature-prod`: GitHub, branch `main`, idem, **`autoDeploy: false`** (deploy manual = aprovação) |
| Runtime | `preDeployCommand: alembic upgrade head`; healthcheck `http` em `/api/health`; `RUN_MIGRATIONS_ON_START=false` | idem |
| Envs | `APP_ENV=stage`, `POSTGRES_*` (host, porta, db, usuário e senha do banco do ambiente), `LOG_LEVEL`, `MAX_UPLOAD_MB`, `APP_PORT=8000` | `APP_ENV=production`, idem |

- A senha do banco é inserida pelo usuário no painel, a menos que a plataforma injete as variáveis ao vincular o banco ao environment (a verificar no provisionamento).
- Promoção para produção: merge `stage→main` → deploy manual de `nature-prod`. Se `app_promote` usar o mesmo build do stage, preferir o promote.
- Falha: `app_rollback`.
- Itens ainda a verificar no provisionamento (`analise-inicial.md` §5.1): cobrança de CPU, URL pública/HTTPS, rede interna app→banco, `app_promote`, conta pessoal no GitHub App.

## 5. Tarefas e critério de pronto

### Backend

| # | Tarefa | Pronto quando |
|---|---|---|
| BE1 | `shared/` (pydantic-settings, engine/session async, logging JSON, handler de erro), `/api/health`, `/api/layouts` | 200 via Compose; testes do handler de erro |
| BE2 | Migration `0001` (§3.7) com guardas de existência | `alembic upgrade head` funciona em banco limpo e roda de novo sem erro, testado contra **Postgres 18 real** |
| BE3 | CRUD de `product` e `supplier` | Testes de integração com 201/200/404/409/422 |
| BE4 | `Dockerfile` (não root), `start.sh`, Compose, `.env.example`, `ci.yml` (jobs `backend`, `frontend`, `docker-build`, `sonar`, `promotion-source`), `sonar-project.properties` | `docker compose up --build` limpo sobe; todos os jobs verdes num PR; cobertura do back e do front visível no SonarCloud |
| BE5 | Parser (§3.6): `number_format`, `ColumnTableParser`, 2 `LayoutSpec`s, linha de continuação, várias páginas, erros de documento | Testes unitários com todos os PDFs de `samples/` e as fixtures do QA (multilinha, 2 páginas, sem texto) |
| BE6 | `importing`: upload (hash, tamanho, tipo, ordem temporal, registro de toda tentativa), auto-associação, sugestão, PATCH, confirm (com ausentes), resolve | Testes de integração para cada erro do §3.3 e cada transição de status |
| BE7 | `pricing`: `compare()` pura, inserção no histórico, `GET /api/price-history` com filtros | **6 testes críticos** nomeados `test_increase`, `test_decrease`, `test_unchanged`, `test_new_item`, `test_zero_price_is_pending`, `test_unlinked_is_pending`, mais um teste de % com anterior 0 |
| BE8 | Logs do §3.8 em todos os caminhos | Teste que captura stdout e valida `event`/`import_id`/`reason` |
| BE9 | README: requisitos, execução local, testes, pipeline (incluindo o Sonar), logs, deploy HospedeAqui, roteiro de demo | QA sobe a aplicação do zero seguindo só o README |
| BE-DoD | Geral | `ruff` limpo; cobertura ≥ 80%; Quality Gate verde |

### Frontend

| # | Tarefa | Pronto quando |
|---|---|---|
| FE1 | Vite + React + TS, ESLint, React Router, Vitest + Testing Library + jsdom + `@vitest/coverage-v8`; scripts `lint`, `typecheck`, `test`, `test:coverage`, `build`; layout com navegação | Todos os scripts com saída 0; `dist/` e `coverage/lcov.info` gerados |
| FE2 | `shared/api`: tipos 1:1 com o §3.4, client `fetch` com parser de erro, formatação BRL/% pt-BR | Testes unitários do client e da formatação |
| FE3 | Produtos: lista com busca, criar, editar | Testes de página com o client mockado |
| FE4 | Fornecedores: lista e criar (layout via `/api/layouts`) | idem |
| FE5 | Importações: lista, upload, erros 409 (com link para a original) / 413 / 415 / 422 em pt-BR | Testes para cada erro |
| FE6 | Revisão (`AWAITING_REVIEW`): itens, issues em texto, select de produto, botão "Aceitar sugestão", indicação de auto-associado, edição de preço, Confirmar | Testes de associação, sugestão e correção |
| FE7 | Resultado (`COMPLETED`/`PARTIAL`): tabela de comparação, resumo por classificação, pendências editáveis com "Registrar" (PATCH + resolve), seção "Itens ausentes neste arquivo" | Testes do fluxo resolve e da seção de ausentes |
| FE8 | Histórico: filtros por produto, fornecedor e importação | Testes dos filtros |
| FE9 | `ClassificationBadge` (rótulo + ícone + valor, `aria-label`) | Teste das 5 classificações sem depender de cor |
| FE-DoD | Geral | ESLint limpo; cobertura ≥ 80% (linhas e branches); Quality Gate verde |

### QA E2E

| # | Tarefa | Pronto quando |
|---|---|---|
| QA1 | `samples/` com os originais `Fornecedor_1.pdf` e `Fornecedor_2.pdf` e os gerados `Fornecedor_1_v2.pdf`, `Fornecedor_1_v3.pdf` e `Fornecedor_2_v2.pdf` (§6.1); fixtures de parser `backend/tests/fixtures/pdfs/` (multilinha, 2 páginas, sem texto); gerador versionado em `scripts/` | O parser lê cada um com os itens esperados |
| QA2 | `e2e/` com Playwright (TS) e config apontando para `http://localhost:${APP_PORT}` | `npx playwright test` roda localmente |
| QA3 | Specs dos cadastros (passos 1–3 do §6.2) | Verde local |
| QA4 | Spec do roteiro completo do §6.2 (UI + checagens via API + grep de logs) | Verde local sobre `docker compose down -v` + `up` |
| QA5 | Job `e2e` no `ci.yml` (§4.2) | Verde no PR |
| QA6 | Smoke em stage e prod (health, CRUD, 1 importação) | Relato com URL, passos e resultado |
| QA-DoD | Geral | Evidências (relatório, prints, log) em `docs/evidencias/` |

## 6. Roteiro E2E

### 6.1 Dados

| Arquivo | Linhas (Ref · Produto · Unidade · Preço KG · Preço Fardo) |
|---|---|
| `Fornecedor_1.pdf` (original) | `1076 · ACUCAR DE COCO · KG · 32 · 32` / `1077 · DOCANTE STEVIA COLOR ANDINA 40G · UN · 78 · 78` |
| `Fornecedor_1_v2.pdf` | `1076 · ACUCAR DE COCO · KG · 35 · 30` / `1077 · DOCANTE STEVIA COLOR ANDINA 40G · UN · 78 · 78` / `1078 · CHA DE HIBISCO 100G · UN · 14 · (vazio)` / `1079 · CAMOMILA 50G · UN · 0 · 0` |
| `Fornecedor_1_v3.pdf` | `1076 · ACUCAR DE COCO · KG · 35 · 30` |
| `Fornecedor_2.pdf` (original) | `ACUCAR DE COCO · 32 · 32` / `DOCANTE STEVIA COLOR ANDINA 40G · 78 · 78` (Descrição · ATACADO · VAREJO) |
| `Fornecedor_2_v2.pdf` | `ACUCAR DE COCO · 33 · 34` / `DOCANTE STEVIA COLOR ANDINA 40G · 78 · 80` |

### 6.2 Passos

Pré-condição: clone limpo, só Docker instalado; seguir **apenas o README**.

| # | Ação | Resultado esperado |
|---|---|---|
| 1 | `cp .env.example .env`; `docker compose up --build` | `GET /api/health` → `{"status":"ok"}`; a UI abre |
| 2 | Criar os fornecedores "Fornecedor 1" (`supplier_1_ref_unit_bale`) e "Fornecedor 2" (`supplier_2_wholesale_retail`) | Aparecem na lista; um nome repetido → erro "já existe" |
| 3 | Criar `ACU-001` "Açúcar de coco" (KG, venda R$ 50,00), `ADO-001` "Adoçante stevia 40g" (UN, R$ 120,00), `CHA-001` "Chá de hibisco 100g" (UN, R$ 25,00) e `CAM-001` "Camomila 50g" (UN, R$ 22,00); editar a categoria de um deles | Persistem; um código repetido → erro |
| 4 | Importar `Fornecedor_1.pdf` no Fornecedor 1, com data 2026-11-01 | `AWAITING_REVIEW`; 4 itens `PENDING` com `unlinked`; os 2 itens 1076 trazem **sugestão ACU-001**; os 1077 vêm sem sugestão |
| 5 | Aceitar a sugestão nos itens 1076 e associar os 1077 → ADO-001; Confirmar | `COMPLETED`; 4 itens `NEW`, sem % |
| 6 | Reimportar `Fornecedor_1.pdf` | 409 "arquivo já importado" com link; tentativa `Falhou`; histórico inalterado |
| 7 | Importar `Fornecedor_1_v3.pdf` com data 2026-10-01 | 422 "data anterior à última importação"; tentativa `Falhou` |
| 8 | Importar `Fornecedor_1_v2.pdf` com data 2026-11-15 | 8 itens. Os 4 itens 1076/1077 vêm **auto-associados** (`VALID`). 1078 UNIDADE: `unlinked`, com **sugestão CHA-001**. 1078 FARDO: `missing_price` + `unlinked`, com sugestão CHA-001. 1079 UNIDADE e FARDO: `zero_price` + `unlinked`, com sugestão CAM-001 |
| 9 | Aceitar a sugestão em 1078 UNIDADE; Confirmar | `PARTIAL`: `valid_count` 5, `pending_count` 3 |
| 10 | Ver o resultado da v2 | 1076 UNIDADE R$ 32,00 → R$ 35,00, +R$ 3,00, **+9,38% Aumentou ▲**; 1076 FARDO R$ 32,00 → R$ 30,00, −R$ 2,00, **−6,25% Diminuiu ▼**; 1077 ×2 R$ 78,00 → R$ 78,00, **0,00% Sem alteração =**; 1078 UNIDADE R$ 14,00 **Novo ★**; 1078 FARDO e 1079 ×2 **Pendente ⚠** com o motivo em texto; nenhum ausente |
| 11 | Na v2, pendente 1079 UNIDADE: preço R$ 20,00, aceitar a sugestão CAM-001 e Registrar | O item vira **Novo ★** e é registrado; a importação continua `PARTIAL` (`valid_count` 6, `pending_count` 2) |
| 12 | Importar `Fornecedor_1_v3.pdf` com data 2026-11-29 e Confirmar | `COMPLETED`; 1076 ×2 **Sem alteração**; **Itens ausentes**: 1077 UNIDADE, 1077 FARDO, 1078 UNIDADE e 1079 UNIDADE, cada um com o último preço (R$ 78,00, R$ 78,00, R$ 14,00, R$ 20,00) |
| 13 | Na v2, tentar Registrar 1078 FARDO com preço R$ 120,00 | Registra como **Novo** (não há histórico posterior desse item); a v2 fica com `pending_count` 1 |
| 14 | Histórico filtrado por ACU-001 | 3 entradas por apresentação (`NEW` → `INCREASED`/`DECREASED` → `UNCHANGED`); os registros antigos continuam intactos |
| 15 | Histórico filtrado pelo Fornecedor 1 + importação v2 | 7 entradas (5 do confirm + 2 resolvidas) |
| 16 | Conferir o produto ACU-001 | O preço de venda continua R$ 50,00 |
| 17 | Importar `Fornecedor_2.pdf` no Fornecedor 1 | 422 "layout não reconhecido"; `Falhou` |
| 18 | Importar `Fornecedor_2.pdf` no Fornecedor 2 (2026-11-01), aceitar a sugestão ACU-001 nos 2 itens ACUCAR, associar DOCANTE ×2 → ADO-001 e Confirmar; depois importar `Fornecedor_2_v2.pdf` (2026-11-15) e Confirmar | v1: 4 itens `NEW`. v2: 4 itens auto-associados; ATACADO ACUCAR +3,13% ▲; VAREJO ACUCAR +6,25% ▲; ATACADO DOCANTE 0,00% =; VAREJO DOCANTE +2,56% ▲ |
| 19 | `docker compose logs app \| grep <id da v2>` | Eventos `import.started`, `import.extracted`, `import.confirmed` e `import.item_resolved` (×2); para o passo 17, `import.failed` com `reason` |
| 20 | GitHub: checks do PR | `backend`, `frontend`, `docker-build`, `sonar` (Quality Gate *Passed*) e `e2e` verdes; os 6 testes críticos no relatório |
| 21 | GitHub: PRs | Os PRs para `development`, `stage` e `main` têm 1 aprovação de outro colaborador e foram integrados por merge |
| 22 | Stage e prod (HospedeAqui) | `/api/health` 200 nas duas URLs; smoke do QA6 verde; prod publicado por deploy manual |

**Nota sobre o passo 4 e o passo 8:** a sugestão compara o nome normalizado do produto com a descrição normalizada. Por isso os nomes cadastrados no passo 3 precisam normalizar **exatamente** para a descrição do PDF:
- "Açúcar de coco" → `ACUCAR DE COCO`;
- "Chá de hibisco 100g" → `CHA DE HIBISCO 100G`;
- "Camomila 50g" → `CAMOMILA 50G`.

"Adoçante stevia 40g" não casa com "DOCANTE STEVIA COLOR ANDINA 40G", então a associação é manual.

Os passos 1–19 são automatizados no Playwright (QA4/QA5). Os passos 20–22 são verificados pelo Orquestrador e pelo QA6.

## 7. O que o usuário precisa providenciar

1. **GitHub CLI:** `winget install GitHub.cli`, depois `! gh auth login` e `! gh auth refresh -s project`. Sem isso o Orquestrador não cria rulesets, Issues, Project nem PRs.
2. **Colaboradores e aprovadores:** Sabrina e Hélio como colaboradores com Write no repositório transferido, e disponíveis para aprovar **1 PR por onda** (cerca de 7 PRs).
3. **SonarCloud** (sonarcloud.io):
   1. Entrar com a conta GitHub do Thiago.
   2. *Create organization* → importar a conta GitHub do Thiago → plano **Free** (repositório público). Autorizar o GitHub App do SonarCloud no repositório `nature-gestao`.
   3. *Analyze new project* → selecionar `nature-gestao`.
   4. No projeto: *Administration → Analysis Method* → **desligar Automatic Analysis** e escolher GitHub Actions.
   5. Manter o Quality Gate **Sonar way** e a *New Code definition* padrão (*Previous version*).
   6. *My Account → Security* → gerar um token.
   7. No GitHub: *Settings → Secrets and variables → Actions* → criar o secret **`SONAR_TOKEN`**, colado pelo próprio usuário, nunca em mensagem.
   8. Informar ao Orquestrador a **organization key** e a **project key** (não são segredos) para o `sonar-project.properties`.
   9. Quando o Sonar apontar *security hotspots*, revisá-los no painel, porque só um humano com acesso ao projeto pode marcá-los.
4. **HospedeAqui:**
   - autorizar o Orquestrador a criar o workspace descartável;
   - instalar o GitHub App da plataforma no repositório `nature-gestao`, agora na conta do Thiago;
   - inserir as credenciais do banco nas envs dos apps pelo painel, se a plataforma não as injetar;
   - aprovar cada deploy em produção.
5. **Ambiente local para o QA:** Docker Desktop ativo na máquina.
