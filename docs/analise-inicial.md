# Análise inicial — Projeto Integrador DevOps (UNIESP)

Fontes:
- `requisitos.pdf` (versão revisada, prof. Jonas Bernardino);
- os PDFs de referência `Fornecedor_1.pdf` e `Fornecedor_2.pdf`;
- `AGENTS.md`;
- o README do repositório `SabrinaHF/nature-gestao`, que é público e tem só o `README.md` na `main`;
- consultas de leitura à plataforma HospedeAqui (tarifas, regiões, catálogo de bancos, contratos das operações).

## 0. Decisões tomadas

| # | Decisão | Origem |
|---|---|---|
| D1 | Back-end em Python, todo async: **FastAPI** (`async def`), **SQLAlchemy 2 async** com **asyncpg** e **Alembic** | usuário |
| D2 | Front-end em **React + Vite + TypeScript**, com build via npm | usuário |
| D3 | **Monolito modular** | usuário, PDF §7 |
| D4 | Escopo: **só o MVP (RF01–RF10)** | usuário |
| D5 | Sem login. **Compose obrigatório só para rodar local** (requisito do PDF) | usuário |
| D6 | Branches fixas `development`, `stage` e `main`. CD em stage e produção | usuário |
| D7 | UI em pt-BR e código em inglês | usuário |
| D8 | Hospedagem na **HospedeAqui (HospedaBR)**: cada ambiente tem um app e um Postgres gerenciado | usuário |
| D9 | **Sem secret scanning** | usuário |
| D10 | O repositório será **transferido para o Thiago**, que passa a ser o admin | usuário |
| D11 | **Aprovação manual antes do deploy em produção** | usuário |
| D12 | **PostgreSQL 18** em todos os ambientes, inclusive o local. Na plataforma, o 16 aparece como `legacy` e o 18 como `current` | verificado no catálogo |
| D13 | Extração com **pdfplumber** (MIT). Os PDFs de referência têm texto selecionável | verificado |

## 1. O que o PDF pede (resumo)

- **RF01–RF10:**
  - CRUD de produtos (com estoque atual e mínimo) e de fornecedores;
  - vínculo entre item/apresentação do fornecedor e produto interno;
  - upload de PDF por fornecedor com status;
  - extração com pré-visualização;
  - pendências para itens inválidos ou não reconhecidos;
  - comparação com o último preço **válido** do mesmo item, fornecedor e apresentação;
  - classificação AUMENTOU/DIMINUIU/SEM ALTERAÇÃO/NOVO/PENDENTE;
  - histórico por produto, fornecedor e importação;
  - exibição do preço anterior e do atual, da diferença e do %, com status textual acessível.
- **Regras críticas (§5):**
  - na primeira ocorrência o item é NOVO e não tem %;
  - preço zero ou ausente vira PENDENTE e não entra no histórico;
  - o código sozinho não identifica o item (unidade e embalagem diferenciam);
  - associação automática só quando for segura, com o vínculo memorizado;
  - item ausente não é tratado como descontinuado;
  - reimportação detectada por hash + fornecedor;
  - falha parcial nunca conta como validada;
  - o preço de venda nunca muda automaticamente;
  - % = (atual − anterior) / anterior × 100, só quando o anterior for maior que 0.
- **RNF01–RNF08:** GitHub com PRs revisados, build automatizado, testes das 6 regras críticas, GitHub Actions que reprova quando há falha, configuração por env sem segredos, Dockerfile + Compose, logs de importação com id e motivo, README.
- **Aceite (§10):**
  - a aplicação sobe só com o README;
  - 2 PDFs do **mesmo** fornecedor mostram aumento, redução, valor igual, item novo e pendência;
  - os testes passam no CI;
  - há 1 PR revisado;
  - a equipe consulta os logs.

## 2. PDFs de referência

### 2.1 O que foi verificado

| | `Fornecedor_1.pdf` | `Fornecedor_2.pdf` |
|---|---|---|
| Tipo | **Texto selecionável**, gerado pelo Excel 365, sem imagens | igual |
| Páginas | 1 | 1 |
| Bordas/linhas de tabela | **nenhuma** (0 desenhos): detecção por linhas não funciona | igual |
| Cabeçalho | `Ref. Interna` · `Produto` · `Unidade` · `Preço KG` · `Preço Fardo` | `Descrição` · `ATACADO` · `VAREJO` |
| Linhas de item | 2 | 2 |
| Exemplo | `1076 · ACUCAR DE COCO · KG · 32 · 32` / `1077 · DOCANTE STEVIA COLOR ANDINA 40G · UN · 78 · 78` | `ACUCAR DE COCO · 32 · 32` / `DOCANTE STEVIA COLOR ANDINA 40G · 78 · 78` |
| Código do item | sim (`Ref. Interna`) | **não**: só a descrição |
| Unidade | coluna própria (`KG`, `UN`) | **não**: só dentro da descrição (`40G`) |
| Preços | 2 colunas: por unidade (`Preço KG`, que no item `UN` vale por unidade) e por fardo | 2 colunas: atacado e varejo |
| Formato numérico | inteiros sem `R$` e sem decimais | igual |
| Fornecedor no documento | **não aparece** | **não aparece** |
| Vigência/data | **não aparece** | **não aparece** |
| Quantidade | **não aparece** | **não aparece** |

Observações:
- O texto está em maiúsculas e sem acento (`ACUCAR`), e há um erro de digitação (`DOCANTE` = adoçante).
- Os dois fornecedores vendem os mesmos 2 produtos pelo mesmo preço.
- As colunas ficam em posições X fixas: F1 com cabeçalhos em x≈39/151/388/436/486 e F2 em x≈39/276/375. As linhas ficam espaçadas de cerca de 15 pt em Y.

### 2.2 Consequências para o desenho

1. **Os PDFs fornecidos não bastam para o aceite.** O §10 exige 2 PDFs do *mesmo* fornecedor que mostrem aumento, redução, igualdade, item novo e pendência. Temos 1 PDF por fornecedor, com 2 itens cada. É preciso **gerar versões sucessivas** no mesmo layout: editar a planilha e exportar `Fornecedor_1_v2.pdf` com um preço maior, um menor, um igual, um item novo e um preço zero ou vazio. Pergunta ao usuário: o professor tem mais PDFs, ou a equipe produz essas versões?
2. **Fornecedor:** como ele não aparece no PDF, o usuário escolhe o fornecedor no upload (RF04 já prevê isso). Cada fornecedor tem um `layout_code` que define o parser. Se o cabeçalho do PDF não bater com o layout do fornecedor, a importação vai para `FAILED` com o motivo "layout não reconhecido para o fornecedor".
3. **Vigência:** como não há data no PDF, a importação tem uma `reference_date`, informada no upload (padrão: hoje) e editável na pré-visualização. A "última ocorrência válida" segue a ordem `reference_date` e, depois, a data de confirmação.
4. **Apresentação comercial (identidade do item):** cada **coluna de preço** gera uma apresentação distinta. O PDF diz que unidade e embalagem diferenciam apresentações.
   - F1: chave = (fornecedor, `Ref. Interna`, apresentação). As apresentações são `UNIDADE (<Unidade>)` e `FARDO`, então `1076/KG` e `1076/FARDO` são dois itens.
   - F2: chave = (fornecedor, descrição normalizada, apresentação). As apresentações são `ATACADO` e `VAREJO`. A unidade vem por regex da descrição (`\d+(G|KG|ML|L)\b`); se não houver, fica nula, sem virar pendência.
   - Normalização da descrição: maiúsculas, remoção de acentos (NFKD), espaços colapsados e trim.
5. **Associação segura (§5, "descrição divergente"):**
   - automática **só** quando já existe um vínculo salvo para a chave da apresentação;
   - se a descrição normalizada for igual ao nome de um produto interno, o sistema apenas *sugere*, e o usuário confirma;
   - nos demais casos, a associação é manual e o vínculo é gravado para as próximas importações;
   - o erro `DOCANTE` cai na associação manual.

### 2.3 Estratégia do parser

Um **motor genérico de tabela por colunas** configurado por uma **especificação declarativa de layout por fornecedor**, atrás de uma interface comum. Hoje os dois layouts são o mesmo problema (tabela sem bordas, colunas em X fixo) com mapeamentos diferentes. Uma classe de código por fornecedor duplicaria lógica. A interface aceita uma implementação própria no dia em que um layout não couber no motor.

Contrato (em `backend/app/modules/importing/parsers/`):

```python
class PriceListParser(Protocol):
    layout_code: str
    def matches(self, document: PdfDocument) -> bool: ...
    def parse(self, document: PdfDocument) -> ParseResult: ...

@dataclass(frozen=True)
class ColumnSpec:
    header_label: str
    field: Literal["supplier_reference", "description", "unit", "quantity", "price"]
    presentation: str | None = None

@dataclass(frozen=True)
class LayoutSpec:
    layout_code: str
    columns: tuple[ColumnSpec, ...]

@dataclass(frozen=True)
class ExtractedItem:
    line_number: int
    page_number: int
    supplier_reference: str | None
    description: str
    normalized_description: str
    unit: str | None
    presentation: str
    quantity: Decimal | None
    price: Decimal | None
    raw_line: str
    issues: tuple[ItemIssue, ...]

@dataclass(frozen=True)
class ParseResult:
    items: tuple[ExtractedItem, ...]
    document_issues: tuple[DocumentIssue, ...]
```

Layouts iniciais:
- `supplier_1_ref_unit_kg_bale`: as colunas `Ref. Interna`, `Produto` e `Unidade` mais os preços `Preço KG` (apresentação `UNIDADE`) e `Preço Fardo` (apresentação `FARDO`);
- `supplier_2_wholesale_retail`: `Descrição` mais `ATACADO` e `VAREJO`.

Uma linha do PDF gera **N `ExtractedItem`**, um por coluna de preço.

Algoritmo:
1. `pdfplumber.extract_words()` em cada página.
2. Localizar a linha de cabeçalho (todos os rótulos do layout presentes) e derivar as faixas X de cada coluna.
3. Agrupar as palavras por Y, com tolerância de cerca de 3 pt.
4. Atribuir cada palavra à coluna pela faixa X.

Casos de borda:

| Caso | Tratamento | RF |
|---|---|---|
| PDF sem texto (escaneado) ou corrompido | importação `FAILED` com motivo `pdf_without_text` / `pdf_unreadable` | RF04 |
| Cabeçalho não encontrado ou diferente do layout do fornecedor | `FAILED` com motivo `layout_mismatch` | RF04 |
| Preço vazio, `-`, `0` ou `0,00` | item `PENDING`, issue `missing_price` / `zero_price`, fora do histórico | RF06, §5 |
| Preço negativo ou não numérico | item `PENDING`, issue `invalid_price` | RF06 |
| Número pt-BR: `32`, `32,5`, `1.234,56`, `R$ 32,00` | parser único: remove `R$` e espaços, depois `.` de milhar, troca `,` por `.` e converte para `Decimal` (nunca `float`) | RF05 |
| Quebra de página com cabeçalho repetido | cabeçalho reconhecido em cada página é ignorado; as linhas continuam | RF05 |
| Descrição quebrada em 2 linhas (linha sem ref e sem preço logo abaixo de um item) | concatenada à descrição anterior | RF05 |
| Linha fora do padrão (rodapé, total, observação) | ignorada e registrada como `document_issue` informativa | RF05 |
| Mesma chave de apresentação 2× no mesmo PDF | as duas ocorrências ficam `PENDING` com issue `duplicated_in_file` | RF06, §5 |
| Mesmo arquivo reimportado (SHA-256 + fornecedor) | bloqueado com 409 e referência à importação anterior | §5 |
| Item sem vínculo com produto interno | `PENDING` com issue `unlinked`, até a associação | RF03, RF06 |
| Parte dos itens com erro | importação concluída como `PARTIAL`, nunca `COMPLETED` | §5 |

Ligação com os RF:
- RF04: upload, hash e registro de cada tentativa;
- RF05: `parse` e a pré-visualização;
- RF06: as `issues`;
- RF03: o vínculo;
- RF07–RF10: o módulo `pricing`, que consome só os itens válidos confirmados.

## 3. Fluxo de branches e PRs

```
feature/<issue>-<slug>  ──PR──▶  development  ──PR──▶  stage  ──PR──▶  main
   (fix/*, chore/*)               (integração)      (homologação)     (produção)
                                                     │ deploy auto      │ deploy com aprovação manual
```

- O trabalho nasce em `feature/*`, `fix/*` ou `chore/*`, a partir de `development`.
- O merge de uma feature pode ser squash.
- **As promoções** (`development→stage`, `stage→main`) **são sempre por merge commit**, para que a árvore da `main` seja a mesma da `stage`.
- Ninguém comita direto em `stage` ou `main`. Hotfix entra como `fix/*` e segue o fluxo.

**Proteção** (rulesets, iguais nas três branches salvo onde indicado):

| Regra | development | stage | main |
|---|---|---|---|
| Push direto, force push e exclusão bloqueados; **lista de bypass vazia**, inclusive para o admin | ✔ | ✔ | ✔ |
| PR obrigatório com **1 aprovação** de quem não é o autor, anulada quando entra commit novo | ✔ | ✔ | ✔ |
| Branch atualizada com a base e conversas resolvidas | ✔ | ✔ | ✔ |
| Checks obrigatórios | `backend`, `frontend`, `docker-build` | os mesmos + `promotion-source` | os mesmos + `promotion-source` |

O job `promotion-source` existe porque o GitHub não restringe nativamente a branch de origem do PR. Ele só aceita `development` como origem para `stage` e `stage` para `main`.

**Transferência do repositório** (antes de qualquer configuração):
1. A Sabrina transfere `SabrinaHF/nature-gestao` para a conta do Thiago (*Settings → Transfer*). O GitHub redireciona a URL antiga.
2. O Thiago confere se Sabrina e Hélio continuam como colaboradores com permissão **Write**; se não, convida os dois de novo.
3. Só então o Thiago cria as branches e os rulesets e instala o GitHub App da HospedeAqui no repositório. O app precisa ver o repositório já com o novo dono.

**Review com grupo pequeno.** O PDF exige "um PR que evidencie revisão". O GitHub não deixa o autor aprovar o próprio PR.
- **Recomendado:** os 3 integrantes como colaboradores com Write e 1 aprovação obrigatória nas três branches. Quem escreveu não aprova; qualquer um dos outros dois aprova.
- **Se só o Thiago estiver ativo no dia a dia:** manter 1 aprovação obrigatória em `stage` e `main` (poucos PRs, fácil de pedir aos colegas) e baixar para **0 aprovações em `development`**, mantendo PR e checks obrigatórios. A evidência de revisão do §10 sai dos PRs de promoção.
- **Não fazer:** colocar o admin na lista de bypass ou usar uma segunda conta própria para aprovar. As duas coisas anulam a evidência exigida.

## 4. Pipeline CI/CD

### 4.1 CI: `.github/workflows/ci.yml` (sem mudança de essência)

Gatilhos: `pull_request` para `development`, `stage` e `main`, e `push` nessas três branches.

| Job | Passos |
|---|---|
| `backend` | Python 3.12 + `uv sync --frozen`, `ruff check`, `ruff format --check`, `alembic upgrade head` contra o service `postgres:18`, `pytest` (pytest-asyncio + httpx `AsyncClient`) com JUnit XML como artefato |
| `frontend` | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` (Vitest), `npm run build` |
| `docker-build` (`needs` os dois anteriores) | `docker build` da imagem única `app` (ver §5.2), sem push |
| `promotion-source` (só em PR para `stage`/`main`) | valida `github.head_ref` |

Os testes das 6 regras críticas são unitários da função pura de comparação em `pricing`. Os testes do parser usam os 2 PDFs reais e as versões sucessivas, guardados como fixtures.

### 4.2 CD na HospedeAqui: duas opções

| | **A. Integração GitHub da plataforma (recomendada)** | B. Imagem no GHCR via GitHub Actions |
|---|---|---|
| Como funciona | App `nature-stage` ligado à branch `stage` com `autoDeploy` ligado. App `nature-prod` ligado à `main` com `autoDeploy` **desligado**. A plataforma constrói a imagem pelo `Dockerfile` (`buildPack: dockerfile`) | O Actions constrói a imagem, publica no GHCR e chama a API da plataforma para trocar `dockerImage` e fazer o deploy |
| Gate de qualidade | Branch protection: só chega em `stage`/`main` um merge de PR com CI verde | o mesmo, mais o job de deploy |
| Aprovação manual de produção (D11) | Depois do merge `stage→main`, o operador dispara o deploy no painel. Se o *promote* `stage→prod` (`app_promote`) usar o mesmo build, é preferível | `environment: production` com *required reviewers* no GitHub |
| Secrets no GitHub | **nenhum** | token da API da plataforma por environment |
| Pré-requisito não confirmado | GitHub App da plataforma instalado no repo | **existir um token de API para CI** (o MCP usa OAuth interativo) e a imagem ser **pública** (o provisionamento por imagem diz "imagem Docker pública") |
| Contras | Imagem construída pela plataforma, não pelo CI; produção liberada no painel, fora do GitHub | Mais peças: GHCR, token, script de deploy |

**Recomendação: A.** É o caminho com menos peças e nenhum segredo de deploy no GitHub. A aprovação manual é natural (produção sem auto deploy), e cada recurso que ela usa aparece no contrato da plataforma: `autoDeploy` + `branch`, `preDeployCommand`, healthcheck HTTP e `app_promote`. A opção B só entra se vocês quiserem a aprovação dentro do GitHub e a plataforma tiver token para CI.

Configuração do app em cada ambiente:
- `preDeployCommand: alembic upgrade head`: a migration roda antes de o tráfego virar;
- healthcheck `http` em `/api/health`;
- `reservedMemoryMb: 512`;
- `replicas: 1`;
- região `br-sp`.

Deploy com falha: rollback pelo painel (`app_rollback`).

## 5. Hospedagem HospedeAqui

### 5.1 O que foi verificado e o que falta confirmar

**Verificado** por consulta de leitura nesta sessão:
- regiões `br-sp` (padrão) e `us-east`;
- tarifa `payg:v1` em BRL: CPU R$59,90/vCPU-mês, RAM R$29,90/GiB-mês, disco R$0,60/GiB-mês, backup R$0,50/GiB-mês (retenção de 7 dias), egress de 50 GB incluso e depois R$0,25/GB, mês de referência de 720 h;
- Postgres 15 a 19 no catálogo (18 = `current`);
- operações que a plataforma oferece:
  - apps via GitHub (`nixpacks`/`dockerfile`/`static`) ou via imagem Docker pública;
  - `autoDeploy` por branch;
  - `preDeployCommand` e `testCommand`;
  - healthcheck HTTP;
  - `app_promote` entre apps da "mesma família de environments";
  - rollback;
  - envs criptografadas por app;
  - banco com acesso público desligável e TLS configurável;
  - environments e workspaces;
  - `app_stop`/`database_stop`.
- A credencial atual aponta para a organização "joao guilherme reis almeida", no plano "Padrão".

**Não consigo confirmar (para o orquestrador verificar):**
1. Como a **CPU** é cobrada: o app só tem `reservedMemoryMb`. É uma fração fixa por app ou pelo uso? E qual **CPU/RAM** é alocada a um banco gerenciado? O `database_provision` não aceita tamanho.
2. Se app ou banco **parado** (`app_stop`/`database_stop`) deixa de cobrar CPU/RAM. Isso reduz o custo do stage.
3. Se o app recebe **URL pública com HTTPS** automaticamente e se dá para usar subdomínio próprio.
4. Como o app alcança o banco pela **rede interna**: hostname e se as variáveis de conexão são injetadas quando se vincula o banco ao environment (`workspace_service_link`) ou se precisam ser copiadas à mão.
5. Se `app_promote` reaproveita o **mesmo build** do stage, e se exige que os apps estejam no mesmo workspace com environments `stage`/`production`.
6. Se existe **token de API para uso em CI** (necessário só na opção B).
7. Se o GitHub App da plataforma funciona com repositório de **conta pessoal** (após a transferência) e se a organização "joao guilherme reis almeida" é a que vai pagar a conta. Isso é decisão do usuário.
8. Tamanho mínimo e cobrança do disco do banco, e se o backup é ativado por padrão (é cobrado à parte).

### 5.2 Redução de custo: imagem única

Um app por ambiente, servindo o SPA e a API:
- `Dockerfile` multi-stage na raiz;
- estágio 1 `node:22` com `npm ci && npm run build`;
- estágio 2 `python:3.12-slim` com o back-end, que copia o `dist/` e o serve via `StaticFiles`, com fallback para `index.html` nas rotas do SPA;
- a API fica em `/api/*`.

Ganhos: um app a menos por ambiente, sem nginx, sem CORS, com a mesma origem e o mesmo artefato do local ao prod.

No **Compose local**, os serviços são `db` (`postgres:18`) e `app`, construído pelo mesmo `Dockerfile`. Para desenvolver o front com hot reload, `npm run dev` fora do Compose, com proxy do Vite para `/api` → `localhost:8000`.

### 5.3 Custo mensal estimado (2 ambientes, mínimo)

Premissa: app com 0,5 GiB e banco com 0,5 GiB, 1 GiB de disco no banco e backup de 1 GiB, tráfego dentro da franquia.

| Item por ambiente | Se a CPU **não** for cobrada à parte | Se cada serviço tiver **0,25 vCPU** cobrada |
|---|---|---|
| App: 0,5 GiB RAM | R$14,95 | R$14,95 + R$14,98 |
| Banco: 0,5 GiB RAM | R$14,95 | R$14,95 + R$14,98 |
| Disco 1 GiB + backup 1 GiB | R$1,10 | R$1,10 |
| **Por ambiente** | **≈ R$31** | **≈ R$61** |
| **2 ambientes** | **≈ R$62/mês** | **≈ R$122/mês** |

- A versão com 2 apps (web separado) somaria cerca de R$7,50 a R$15 por ambiente.
- Parar o stage fora do horário de uso pode cortar quase metade desse custo, se a plataforma não cobrar recurso parado (item 2 acima).
- A faixa só fecha depois de confirmar os itens 1 e 2 de §5.1.

## 6. Ambientes e configuração

| Ambiente | Onde | Config | Banco |
|---|---|---|---|
| `local` | Compose (`db` + `app`) | `.env` copiado de `.env.example` | container `postgres:18`, volume local |
| `ci` | GitHub Actions | `env:` do workflow com valores descartáveis | service `postgres:18` efêmero |
| `stage` | HospedeAqui, app `nature-stage` (branch `stage`) | envs do app no painel (criptografadas) | Postgres gerenciado `nature-stage-db`, privado |
| `production` | HospedeAqui, app `nature-prod` (branch `main`) | envs do app no painel | Postgres gerenciado `nature-prod-db`, privado |

| Variável | Exemplo em `.env.example` | Secret? |
|---|---|---|
| `APP_ENV` | `local` | não |
| `POSTGRES_HOST` / `POSTGRES_PORT` | `db` / `5432` | não |
| `POSTGRES_DB` / `POSTGRES_USER` | `nature` / `nature` | não |
| `POSTGRES_PASSWORD` | `change-me` | **sim** fora de `local` |
| `APP_PORT` | `8000` | não |
| `LOG_LEVEL` | `INFO` | não |
| `MAX_UPLOAD_MB` | `10` | não |

- A `api` monta a URL `postgresql+asyncpg://` a partir das partes, via `pydantic-settings`. É um único caminho de configuração.
- Em stage e prod, as credenciais do banco são copiadas pelo usuário do painel do banco para as envs do app. Isso pode mudar se a plataforma injetar as variáveis ao vincular o banco (§5.1, item 4).
- Nada de credencial em repositório, documento, note ou mensagem.
- No local, o `.env` fica no `.gitignore`.
- **Logs:** JSON em stdout com `import_id`, `supplier_id`, `event` (`import.started`/`import.completed`/`import.partial`/`import.failed`) e `reason`.
  - Local: `docker compose logs app | grep <import_id>`.
  - Stage/prod: logs do app no painel (`app_logs`).
  - A tabela `imports` guarda status e erros para a UI.

## 7. Estrutura de pastas

```
/
├── Dockerfile                      (multi-stage: build do front → runtime Python servindo API + SPA)
├── docker-compose.yml              (db, app — só para local)
├── .env.example
├── backend/
│   ├── pyproject.toml / uv.lock
│   ├── alembic.ini
│   ├── migrations/                 (Alembic, env async)
│   ├── app/
│   │   ├── main.py                 (FastAPI, routers, /api/health, StaticFiles do SPA)
│   │   ├── shared/                 (config.py, database.py, logging.py, errors.py)
│   │   └── modules/
│   │       ├── product/            (models, schemas, repository, service, router)   RF01
│   │       ├── supplier/           (+ supplier_item/apresentação, vínculo, layout_code) RF02–RF03
│   │       ├── importing/          (upload, hash, pré-visualização, confirmação)     RF04–RF06
│   │       │   └── parsers/        (protocol, column_table_engine, layouts, number_format)
│   │       └── pricing/            (histórico append-only; comparison.py puro)       RF07–RF10
│   └── tests/
│       ├── fixtures/pdfs/          (Fornecedor_1/2 + versões sucessivas)
│       ├── unit/                   (comparison, number_format, parsers, matching)
│       └── integration/            (endpoints + Postgres: histórico, duplicidade, PARTIAL)
├── frontend/
│   ├── package.json / vite.config.ts / tsconfig.json
│   └── src/
│       ├── app/                    (rotas, layout)
│       ├── shared/                 (api client, UI, formatação BRL/%)
│       └── features/
│           ├── products/
│           ├── suppliers/
│           ├── imports/            (upload, pré-visualização, associação, confirmação)
│           └── price-history/
├── samples/                        (PDFs de referência para a demo)
├── docs/
├── .github/workflows/              (ci.yml)
├── README.md
└── CLAUDE.md
```

- **Fronteiras:** um módulo só acessa outro pelo `service` dele.
- **Dependências:** `importing` depende de `supplier`, `pricing` e `product`; `pricing` depende de `supplier`. Ninguém depende de `importing`.
- Estoque fica como campos do `product`.
- `cd.yml` só existe se a opção B for escolhida.

## 8. GHCR: o que é

- O GitHub Container Registry (`ghcr.io`) é o "Docker Hub" do GitHub: guarda imagens Docker ao lado do repositório e é grátis para imagens públicas.
- **Pública:** qualquer pessoa pode baixar a imagem, e a plataforma puxa sem credencial. Como o repositório já é público, não expõe nada novo, desde que nenhuma imagem contenha segredos, o que é regra de qualquer forma.
- **Privada:** só quem tem token baixa, e a plataforma precisaria de credencial de registry, o que não está confirmado que ela suporte.
- **Recomendação:** com a opção A (recomendada), **o GHCR não é usado**, porque a plataforma constrói a partir do repositório. Se for a opção B, usar imagem **pública**.

## 9. Cronograma sugerido (relativo, em ordem de risco)

O maior risco está no fluxo de importação (parser + associação + comparação) e na plataforma nova. Os dois são atacados cedo, com um *walking skeleton* publicado no stage já na semana 2.

| Semana | Marco | Entregas | Risco que abate |
|---|---|---|---|
| S1 | E0 + E1 (início) | Transferência do repo, rulesets, Issues/Project com as histórias, esqueleto back/front, Compose local, CI verde | fluxo de equipe e CI |
| S2 | E1 (fim) + E4 parcial | CRUD de produto e fornecedor; app `nature-stage` + banco na HospedeAqui com deploy automático e `/api/health` | **plataforma desconhecida** |
| S3 | E2 | Parser (motor + 2 layouts) com fixtures, upload, hash/duplicidade, pré-visualização com issues | **extração** |
| S4 | E2 (fim) + E3 (início) | Associação manual memorizada, confirmação transacional, histórico append-only, PDFs sucessivos gerados | integridade do histórico |
| S5 | E3 | Comparação, classificação e %, casos de borda, consultas de histórico, testes críticos no CI | regras §5 |
| S6 | E4 | App `nature-prod`, aprovação manual, rollback testado, Dockerfile e Compose finais | promoção |
| S7 | E5 | Logs estruturados, README completo, roteiro de demo (2 PDFs, 5 classificações), ensaio | apresentação |
| S8 | folga | Correções do ensaio | atraso |

As datas ficam com o usuário. Se o prazo for menor que 8 semanas, comprime-se S7+S8 e S1+S2, nunca S3–S5.

## 10. Decisões em aberto (usuário)

1. **PDFs sucessivos:** o professor fornece mais PDFs do mesmo fornecedor, ou a equipe gera as versões (`Fornecedor_1_v2.pdf` etc.) editando a planilha? Sem isso não há como demonstrar o §10.
2. **Apresentações:** as colunas de preço (F1: unidade e fardo; F2: atacado e varejo) viram apresentações distintas, todas comparadas (**recomendado**), ou só uma coluna por fornecedor conta como preço de compra? Se for só uma, qual?
3. **CD:** opção A (integração GitHub da plataforma, prod liberado no painel; **recomendada**) ou B (GHCR + Actions + aprovação no GitHub)?
4. **Organização na HospedeAqui:** a org atual ("joao guilherme reis almeida") é a que hospeda e paga? Ou será criada uma org ou workspace próprio?
5. **Itens da plataforma a verificar** (§5.1, 1–8), principalmente a cobrança de CPU e de recurso parado (custo) e a conexão interna app→banco.
6. **Review:** os 3 integrantes ficam como colaboradores e revisores (recomendado), ou 0 aprovações em `development` caso só o Thiago esteja ativo?
7. **Datas** de início e de entrega final, para encaixar no cronograma de §9.
