# Nature Gestão

Sistema de gestão de compras, estoque e precificação para lojas de produtos naturais.

Projeto integrador desenvolvido na disciplina de DevOps do curso de Sistemas para Internet do UNIESP, sob orientação do professor Jonas Bernardino.

## Sobre o projeto

O Nature Gestão transforma informações contidas em PDFs de fornecedores em dados estruturados e rastreáveis, facilitando o acompanhamento das compras, do estoque e dos preços.

A proposta é manter o histórico de importações e permitir a comparação automática das variações nos preços de compra, apoiando a gestão e a precificação dos produtos.

## Funcionalidades

- Importação de PDFs de fornecedores.
- Extração e validação dos dados dos documentos.
- Cadastro e consulta de produtos e fornecedores.
- Gestão de compras e estoque.
- Histórico de importações.
- Comparação das variações nos preços de compra.
- Apoio à precificação dos produtos.

## Requisitos

- Docker Desktop com Compose v2.
- Python 3.12 + `uv` (só para rodar o back e os testes fora do Compose).
- Node 22 + npm (front e E2E).
- Navegador Chromium do Playwright (só para o E2E, instalado uma vez).

## Execução local (só pelo README)

```bash
cp .env.example .env
docker compose up --build
```

Aguarde o `db` ficar saudável; o `app` sobe em seguida e roda as migrations sozinho (`RUN_MIGRATIONS_ON_START=true`).

- UI: `http://localhost:8000/`.
- API: `http://localhost:8000/api/health` → `{"status":"ok"}`.
- Layouts: `GET /api/layouts`.
- Parar: `docker compose down` (adicione `-v` para limpar o banco local).

A porta vem de `APP_PORT` (padrão `8000`).

## Configuração

| Variável | Exemplo | Segredo? |
|---|---|---|
| `APP_ENV` | `local` | não |
| `POSTGRES_HOST` / `POSTGRES_PORT` | `db` / `5432` | não |
| `POSTGRES_DB` / `POSTGRES_USER` | `nature` / `nature` | não |
| `POSTGRES_PASSWORD` | `change-me` | **sim, fora do `local`** |
| `APP_PORT` | `8000` | não |
| `LOG_LEVEL` | `INFO` | não |
| `MAX_UPLOAD_MB` | `10` | não |
| `RUN_MIGRATIONS_ON_START` | `true` | não |

Copie `.env.example` para `.env` (já ignorado pelo git). Nunca commite `.env` nem credenciais reais; em `stage`/`prod` as variáveis vão no painel da hospedagem.

## Testes

### Backend

```bash
cd backend
uv sync --frozen
uv run ruff check .
uv run ruff format --check .
uv run pytest --cov=app --cov-report=xml:coverage.xml --cov-fail-under=80 --junitxml=test-results/junit.xml
```

Os testes de integração precisam de um PostgreSQL 18 acessível via `POSTGRES_*` (o `db` do Compose não publica porta; a API o alcança pela rede interna). Exemplo local:

```bash
docker run -d --name pg-test -e POSTGRES_PASSWORD=nature -p 5432:5432 postgres:18
cd backend && alembic upgrade head
POSTGRES_HOST=localhost POSTGRES_USER=nature POSTGRES_PASSWORD=nature POSTGRES_DB=nature uv run pytest
```

No CI, o banco é o service `postgres:18` do job `backend`.

### Frontend

```bash
cd frontend
npm ci
npm run lint
npm run typecheck
npm run test:coverage
npm run build
```

Cobertura mínima de 80% em linhas e branches, travada no próprio `test:coverage`.

### E2E (Playwright)

```bash
cd e2e
npm ci
npx playwright install chromium
npm test
```

O E2E espera o stack limpo no ar (`docker compose down -v` e depois `up --build`) e usa `http://localhost:${APP_PORT:-8000}`. Relatório: `npm run test:report`.

## Pipeline

`.github/workflows/ci.yml`, em `push` e `pull_request` para `development`, `stage` e `main`:

| Job | Faz |
|---|---|
| `backend` | `uv sync`, `ruff`, `alembic upgrade head` (service `postgres:18`), `pytest` com cobertura e JUnit |
| `frontend` | `npm ci`, `lint`, `typecheck`, `test:coverage`, `build` |
| `docker-build` | `docker build` da imagem única (precisa dos dois anteriores) |
| `sonar` | baixa as coberturas, ajusta os caminhos e roda o scan com Quality Gate obrigatório |
| `promotion-source` | só em PR para `stage`/`main`; só aceita `development→stage` e `stage→main` |
| `e2e` | sobe o stack (`compose up --build --wait`), roda o Playwright, confere os logs de importação, salva relatório e derruba tudo (dono: QA) |

Checks obrigatórios: `backend`, `frontend`, `docker-build`, `sonar` e `e2e` (mais `promotion-source` em `stage`/`main`).

### SonarCloud e Quality Gate

`sonar-project.properties` aponta as fontes (`backend/app`, `frontend/src`) e os relatórios de cobertura. O job `sonar` falha se o Quality Gate reprovar. O gate ("Sonar way", código novo) exige cobertura ≥ 80%, duplicação ≤ 3%, nota A em confiabilidade, segurança e manutenibilidade, e 100% dos security hotspots revisados.

Segredos do Sonar (passo do usuário, nunca em mensagem ou arquivo):

1. Organização e projeto no SonarCloud com a conta GitHub do Thiago, plano Free.
2. No projeto: desligar a análise automática (usar GitHub Actions).
3. Gerar o token em *My Account → Security* e cadastrar como secret `SONAR_TOKEN` em *Settings → Secrets and variables → Actions*.
4. Preencher `sonar.organization` e `sonar.projectKey` no `sonar-project.properties`.
5. Revisar os security hotspots no painel (só humano com acesso ao projeto revisa).

## Branches e fluxo de PR

```
feature/* → development → stage → main
```

- Trabalho nasce em `feature/*` (ou `fix/*`, `chore/*`) a partir de `development`.
- Todo PR exige **1 aprovação** de outro colaborador; nada de commit direto em `stage` ou `main`.
- Promoções (`development→stage`, `stage→main`) são por **merge commit**.
- 1 PR por onda em `development`.

## Logs

Logs de importação em JSON, uma linha por evento, no stdout do `app`:

| Campo | Exemplo |
|---|---|
| `timestamp`, `level`, `event` | `2026-11-29T...`, `INFO`, `import.confirmed` |
| `import_id`, `supplier_id`, `file_name` | uuid, `3`, `Fornecedor_1_v2.pdf` |
| `reason`, `item_count`, `pending_count` | `layout_mismatch`, `8`, `3` |

Eventos: `import.started`, `import.extracted`, `import.failed`, `import.confirmed`, `import.item_resolved`.

Consulta:

```bash
docker compose logs app | grep <import_id>
```

Em `stage`/`prod`, os logs ficam no painel da HospedeAqui.

## Deploy na HospedeAqui (opção A)

Quem executa é o Orquestrador, com a confirmação do usuário a cada promoção.

| | stage | production |
|---|---|---|
| Banco | `nature-stage-db`, `postgres:18`, privado, `br-sp` | `nature-prod-db`, idem |
| App | `nature-stage`, branch `stage`, `autoDeploy: true` | `nature-prod`, branch `main`, `autoDeploy: false` (deploy manual = aprovação) |
| Runtime | `preDeployCommand: alembic upgrade head`; healthcheck `http` em `/api/health`; `RUN_MIGRATIONS_ON_START=false` | idem |
| Envs | `APP_ENV=stage`, `POSTGRES_*`, `LOG_LEVEL`, `MAX_UPLOAD_MB`, `APP_PORT=8000` | `APP_ENV=production`, idem |

- Credenciais do banco inseridas pelo usuário no painel (ou injetadas ao vincular o banco).
- Promoção: merge `stage→main` e deploy manual de `nature-prod` (ou promote do build do stage).
- Falha: `app_rollback`.
- Pré-requisitos: GitHub App da plataforma instalado no repositório e secrets das envs cadastradas no painel.

## Roteiro de demo

Com o stack no ar e o banco limpo (`docker compose down -v` antes), usando os PDFs de `samples/`:

1. Abra `http://localhost:8000/` e confira `GET /api/health` → `{"status":"ok"}`.
2. Cadastre os fornecedores "Fornecedor 1" (`supplier_1_ref_unit_bale`) e "Fornecedor 2" (`supplier_2_wholesale_retail`). Nome repetido → erro "já existe".
3. Cadastre `ACU-001` "Açúcar de coco" (KG, venda R$ 50,00), `ADO-001` "Adoçante stevia 40g" (UN, R$ 120,00), `CHA-001` "Chá de hibisco 100g" (UN, R$ 25,00) e `CAM-001` "Camomila 50g" (UN, R$ 22,00). Código repetido → erro.
4. Importe `Fornecedor_1.pdf` no Fornecedor 1 (data 2026-11-01): 4 itens `PENDING`; os dois itens 1076 trazem sugestão `ACU-001`.
5. Aceite a sugestão nos 1076, associe os 1077 ao `ADO-001` e confirme: `COMPLETED`, 4 itens `NEW`, sem %.
6. Reimporte o mesmo arquivo: 409 "arquivo já importado", com link para a original; tentativa `Falhou`.
7. Importe `Fornecedor_1_v3.pdf` com data 2026-10-01: 422, "data anterior à última importação".
8. Importe `Fornecedor_1_v2.pdf` (2026-11-15): 8 itens; 1076/1077 auto-associados; 1078 UNIDADE com sugestão `CHA-001`; 1078 FARDO sem preço; 1079 zerados.
9. Aceite a sugestão em 1078 UNIDADE e confirme: `PARTIAL` (5 válidos, 3 pendentes). Resultado: 1076 UNIDADE +R$ 3,00 **+9,38% Aumentou ▲**; 1076 FARDO −R$ 2,00 **−6,25% Diminuiu ▼**; 1077 ×2 **0,00% Sem alteração =**; 1078 UNIDADE **Novo ★**; demais **Pendente ⚠**.
10. Na v2, corrija o pendente 1079 UNIDADE (preço R$ 20,00, produto `CAM-001`) e registre: vira **Novo ★**.
11. Importe `Fornecedor_1_v3.pdf` (2026-11-29) e confirme: `COMPLETED`; seção "Itens ausentes neste arquivo" com 1077 ×2, 1078 UNIDADE e 1079 UNIDADE (últimos preços R$ 78,00, R$ 78,00, R$ 14,00 e R$ 20,00).
12. Filtre o histórico por `ACU-001`: 3 entradas por apresentação (`NEW` → `INCREASED`/`DECREASED` → `UNCHANGED`).
13. Importe `Fornecedor_2.pdf` no Fornecedor 2 (2026-11-01), associe e confirme; depois `Fornecedor_2_v2.pdf` (2026-11-15): ATACADO ACUCAR +3,13% ▲, VAREJO +6,25% ▲.
14. Confira os logs: `docker compose logs app | grep <id da v2>` mostra `import.started`, `import.extracted`, `import.confirmed` e `import.item_resolved`.

## Estrutura

- `backend/app`: FastAPI (`main.py` serve a API em `/api` e o SPA em `/`), `shared/` (config, database, logging, errors, layouts, types), `modules/` (`product`, `supplier`, `importing` com `parsers/`, `pricing`).
- `backend/migrations`: Alembic (`0001` com guardas de existência).
- `backend/tests`: unitários e integração (Postgres real).
- `frontend/src`: Vite + React + TS (`app/`, `features/`, `shared/`).
- `e2e/`: Playwright (specs em `e2e/tests`, `playwright.config.ts`).
- `samples/`: PDFs de referência e versões geradas para a demo.
- `scripts/`: gerador das versões dos PDFs.
- `docs/`: `plano-implementacao.md` (fonte de verdade), `analise-inicial.md`.
- `Dockerfile` (multi-stage, usuário não root), `docker-compose.yml` (`db` + `app`), `start.sh`, `.env.example`.

## Objetivo acadêmico

Construir uma aplicação funcional e aplicar, de forma verificável, práticas de DevOps relacionadas a:

- Versionamento de código.
- Qualidade de software.
- Integração contínua.
- Conteinerização.
- Entrega e operação de software.

## Equipe

- Hélio de Siqueira
- Sabrina Holanda
- Thiago Barreto

## Instituição

**UNIESP — Sistemas para Internet**
**Disciplina:** DevOps
**Professor:** Jonas Bernardino
