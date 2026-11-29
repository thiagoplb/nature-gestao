# Nature Gestão

Sistema de gestão de compras, estoque e precificação para lojas de produtos naturais.

Projeto integrador desenvolvido na disciplina de DevOps do curso de Sistemas para Internet do UNIESP, sob orientação do professor Jonas Bernardino.

## Sobre o projeto

O Nature Gestão tem como objetivo transformar informações contidas em PDFs de fornecedores em dados estruturados e rastreáveis, facilitando o acompanhamento das compras, do estoque e dos preços.

A proposta é manter o histórico de importações e permitir a comparação automática das variações nos preços de compra, apoiando a gestão e a precificação dos produtos.

## Funcionalidades previstas

- Importação de PDFs de fornecedores.
- Extração e validação dos dados dos documentos.
- Cadastro e consulta de produtos e fornecedores.
- Gestão de compras e estoque.
- Histórico de importações.
- Comparação das variações nos preços de compra.
- Apoio à precificação dos produtos.

## Requisitos

- Docker Desktop (Compose v2).
- Python 3.12 + `uv` (só para rodar o back fora do Compose).
- Node 22 + npm (front, Onda 1 em diante).

## Execução local

```bash
cp .env.example .env
docker compose up --build
```

- API: `http://localhost:8000/api/health` → `{"status":"ok"}`.
- UI: `http://localhost:8000/` (o FastAPI serve o `frontend/dist`).
- Layouts: `GET /api/layouts`.
- Logs: `docker compose logs app | grep <import_id>`.
- Parar: `docker compose down` (com `-v` para limpar o banco local).

As migrations rodam sozinhas no boot (`RUN_MIGRATIONS_ON_START=true` no Compose).
Fora do Compose: `cd backend && alembic upgrade head`.

## Configuração

Copie `.env.example` para `.env` (já ignorado pelo git).
Nunca commite `.env` nem credenciais reais; em stage/prod as envs vão no painel da hospedagem.

## Testes

```bash
cd backend && uv sync --frozen
uv run ruff check . && uv run ruff format --check .
uv run pytest --cov=app --cov-report=xml:coverage.xml --cov-fail-under=80 --junitxml=test-results/junit.xml
```

Front (Onda 1): `cd frontend && npm ci && npm run lint && npm run typecheck && npm run test:coverage && npm run build`.

## Pipeline

`.github/workflows/ci.yml` (branches `development`, `stage`, `main`): jobs `backend`, `frontend`, `docker-build`, `sonar` (+ `promotion-source`, que só aceita `development→stage` e `stage→main`). O job `e2e` é dono do QA e entra na Onda 4. O SonarCloud usa `sonar-project.properties` com Quality Gate que reprova o job quando o gate falha.

## Estrutura

- `backend/app`: FastAPI (`main.py`), `shared/` (config, database, logging, errors, layouts).
- `backend/migrations`: Alembic (`0001` com guardas de existência).
- `frontend/`: Vite + React + TS (dono do Frontend).
- `docker-compose.yml`: `db` (postgres:18) + `app` (imagem única).
- `docs/plano-implementacao.md`: fonte de verdade dos contratos.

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
