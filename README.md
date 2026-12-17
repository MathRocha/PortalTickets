# Portal de Tickets de Suporte

Protótipo full-stack de um portal interno de suporte: funcionários abrem tickets e acompanham os próprios; a equipe de suporte vê a fila inteira, filtra, ordena e move o status. O acesso é protegido por login (JWT) com dois papéis.

- **Backend:** Python 3.11+ · FastAPI · SQLAlchemy 2 · SQLite · JWT + Argon2
- **Frontend:** React 18 · TypeScript · Vite (sem biblioteca de UI ou de estado)
- **API:** REST/JSON, documentada automaticamente em `http://localhost:8000/docs`

## Como rodar

Pré-requisitos: Python 3.11+ e Node 18+.

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

python -m app.seed                 # cria usuários e 10 tickets de exemplo (veja "Contas de demonstração")
uvicorn app.main:app --reload      # http://localhost:8000
```

O arquivo `tickets.db` (SQLite) é criado na pasta `backend/` na primeira execução.

**Variáveis de ambiente (opcionais em desenvolvimento):**

| Variável | Padrão | Uso |
|---|---|---|
| `SECRET_KEY` | chave de desenvolvimento (com aviso no log) | Assina os tokens JWT. **Obrigatória em produção.** |
| `ACCESS_TOKEN_TTL_MINUTES` | `480` | Duração da sessão |
| `DATABASE_URL` | `sqlite:///./tickets.db` | Banco de dados |
| `CORS_ORIGINS` | `http://localhost:5173` | Origens permitidas, separadas por vírgula |

### Contas de demonstração

Criadas por `python -m app.seed` (**somente para demonstração**):

| Papel | E-mail | Senha |
|---|---|---|
| Suporte | `suporte@empresa.com.br` | `suporte123` |
| Funcionário | `carla@empresa.com.br` (também `rafael@`, `juliana@`, `marcos@`…) | `senha1234` |

Sem o seed, crie o primeiro usuário de suporte com `python -m app.create_support --name "Nome" --email voce@empresa.com.br` (a senha é pedida no terminal). Funcionários se cadastram sozinhos pela tela **Criar conta**; novos usuários de suporte são criados por quem já é do suporte (botão **Novo usuário de suporte**).

### 2. Frontend (outro terminal)

```bash
cd frontend
npm install
npm run dev                        # http://localhost:5173
```

Em desenvolvimento o Vite encaminha `/api` para `http://localhost:8000`, então não há CORS nem URL fixa no código. Para apontar para outra API: `VITE_API_PROXY=http://host:porta npm run dev` (dev) ou `VITE_API_URL=https://api.exemplo.com npm run build` (build).

### 3. Testes e checagens

```bash
cd backend && pytest               # 46 testes de API, regras de negócio, autenticação e permissões
cd frontend && npm test            # 90 testes (Vitest + Testing Library)
cd frontend && npm run build       # checagem de tipos (tsc) + build de produção
```

### O que os testes cobrem

- **Backend (46):** regras do fluxo de status, filtros, ordenação, paginação, validação, login, tokens inválidos/expirados/forjados e permissões por papel (incluindo isolamento entre funcionários).
- **Frontend (90):** cliente HTTP (montagem de parâmetros, header de autenticação, tratamento de 401/409/422 e falha de rede), validação do formulário, tabela, filtros, painel de detalhe (ações só para suporte, histórico), tela de login e fluxos completos do `App` com a API simulada (login por papel, sessão restaurada ou expirada, filtro voltando à página 1, logout) e a sincronização dos filtros com a URL (leitura, valores inválidos, `pushState` x `replaceState` e botão Voltar).

## Como o requisito foi atendido

| Requisito | Onde |
|---|---|
| (1) Envio de tickets | Funcionário logado: botão **Novo ticket** → `POST /api/tickets`. O solicitante é o usuário autenticado. Validação no cliente (mensagens em português) e no servidor. |
| (2) Listagem | Tabela com nº, título, solicitante, categoria, prioridade (medidor + texto), status e data. Suporte vê todos os tickets; funcionário vê só os seus. |
| (3) Filtro e ordenação | `GET /api/tickets?status=&category=&priority=&q=&sort_by=&order=`; ordenação por data ou prioridade. Também há busca por texto e paginação. |
| (4) Fluxo de status | `PATCH /api/tickets/{id}/status`, **somente suporte**. Só avança um passo: Aberto → Em andamento → Resolvido → Fechado. |
| (5) Detalhe + histórico | `GET /api/tickets/{id}` (funcionário só acessa os próprios) devolve o ticket, o histórico completo e as próximas transições permitidas. Abre em um painel lateral ao clicar na linha. |

## API

Todas as rotas, exceto `register`, `login` e `health`, exigem `Authorization: Bearer <token>`.

| Método e rota | Quem acessa | Descrição |
|---|---|---|
| `POST /api/auth/register` | público | Cadastro de **funcionário** (o papel nunca vem do cliente). |
| `POST /api/auth/login` | público | Formulário OAuth2 (`username` = e-mail, `password`). Devolve o token. |
| `GET /api/auth/me` | logado | Usuário atual e papel. |
| `POST /api/users` | suporte | Cria um novo usuário de **suporte**. |
| `POST /api/tickets` | funcionário | Cria um ticket (`201`). Entra como `open`, com a primeira linha do histórico. |
| `GET /api/tickets` | logado | Lista paginada (`items`, `total`, `page`, `page_size`). Funcionário recebe só os seus. Parâmetros: `status`, `category`, `priority`, `q`, `sort_by` (`created_at`\|`priority`), `order` (`asc`\|`desc`), `page`, `page_size` (máx. 100). |
| `GET /api/tickets/{id}` | logado | Detalhe com `history` e `allowed_transitions`. |
| `PATCH /api/tickets/{id}/status` | suporte | Corpo `{ "status": "in_progress", "note": "opcional" }`. |
| `GET /api/health` | público | Verificação de saúde. |

Códigos de erro: `401` sem token, token inválido ou expirado · `403` papel sem permissão · `404` ticket inexistente (ou de outro usuário, para funcionários) · `409` transição inválida ou e-mail já cadastrado · `422` payload ou parâmetro inválido.

## Decisões técnicas

**FastAPI.** Validação e documentação saem dos próprios tipos (Pydantic), o que reduz código repetido e deixa o contrato da API explícito. O `/docs` serve de documentação viva para quem for avaliar.

**SQLite + SQLAlchemy.** Para um protótipo que o avaliador precisa rodar em um comando, SQLite não exige instalar nada, mas ainda é um banco relacional de verdade (índices, chaves estrangeiras, transações), o que importa para o histórico de status. Uma abordagem baseada em arquivo JSON perderia atomicidade e consultas eficientes. O SQLAlchemy mantém o código independente do banco: trocar para PostgreSQL é mudar `DATABASE_URL`. Os enums são gravados como `VARCHAR` (`native_enum=False`), o que mantém o schema portável e evita migração para adicionar um valor.

**Camadas simples.** `routers/` (HTTP) → `services.py` (regras de negócio, sem conhecer HTTP) → `models.py` (persistência). As regras do fluxo vivem em um único lugar (`enums.STATUS_TRANSITIONS`). Os testes cobrem essa fronteira pela API.

**Autenticação e autorização.** Login com e-mail e senha devolve um JWT (HS256, expira em 8 h). Senhas são guardadas com Argon2id (`pwdlib`). A autorização é feita no servidor por dependências do FastAPI (`require_role`), reutilizáveis em qualquer rota; a UI só esconde botões por conveniência. Escolhi dois papéis em um enum (`employee`, `support`) por ser o que o enunciado pede; se surgissem mais papéis, evoluiria para permissões por recurso.

**Isolamento de dados.** Funcionário só lista e abre os próprios tickets. Ao tentar abrir o de outra pessoa, recebe `404` (e não `403`), para não revelar que o ticket existe. O solicitante vem do token, nunca do corpo da requisição, então ninguém abre ticket em nome de outro.

**Cadastro seguro de papéis.** O cadastro público sempre cria funcionário, e um campo `role` enviado pelo cliente é ignorado. O primeiro usuário de suporte nasce por linha de comando (`app.create_support`) ou pelo seed; os demais são criados por quem já é do suporte.

**Login resistente a enumeração.** E-mail inexistente e senha errada devolvem a mesma mensagem, e o servidor gasta o mesmo tempo de hash nos dois casos.

**Fluxo de status imposto no servidor.** A UI só mostra o botão da próxima etapa, mas quem garante a regra é a API (`409` ao pular etapa ou voltar). O frontend não duplica o fluxo: usa `allowed_transitions` devolvido em cada ticket.

**Histórico append-only.** Cada mudança vira uma linha em `status_changes` (de, para, observação, data). A criação do ticket é a primeira linha (`from_status = NULL`), então o histórico é sempre completo e nunca é editado.

**Ordenação por prioridade.** Armazeno a prioridade como texto legível e ordeno no SQL com um `CASE` (baixa < média < alta < urgente). Em empate, os mais recentes vêm primeiro, para a ordem ser estável entre requisições.

**Datas em UTC.** O backend grava e devolve ISO 8601 com offset (`+00:00`); o navegador converte para o fuso do usuário. Evita ambiguidade de fuso entre servidor e cliente.

**Frontend sem dependências extras.** O estado é pequeno (filtros, ticket selecionado, formulário), então `useState` + um hook de dados bastam. O hook cancela requisições obsoletas com `AbortController` quando os filtros mudam rápido, e a busca tem debounce de 300 ms. Qualquer mudança de filtro volta para a página 1.

**Filtros na URL.** Status, categoria, prioridade, busca, ordenação e página vivem na query string (`?status=open&priority=urgent&page=2`), então é possível compartilhar uma visão, recarregar sem perdê-la e usar Voltar/Avançar. Implementei com `URLSearchParams` e a History API, sem biblioteca de roteamento, já que o app tem uma única tela. Detalhes: a URL é entrada editável por qualquer pessoa, então `parseFilters` valida cada valor e cai no padrão se for inválido (nunca vira erro `422`); só o que difere do padrão aparece na URL; mudar filtro, ordenação ou página cria uma entrada de histórico (`pushState`), enquanto a digitação na busca só substitui a atual (`replaceState`), para o Voltar não ficar poluído; e um link com filtros sobrevive ao login. O link não concede acesso: a API continua filtrando por papel.

**Experiência de uso.** Listagem para triagem rápida (o medidor de prioridade lê de relance e também tem texto, sem depender só de cor); estados de carregando, vazio e erro com ação de recuperação; erros do formulário com foco no primeiro campo inválido; diálogos com `role="dialog"`, fechamento por Esc, foco preso e devolvido; linha da tabela clicável com botão real dentro (acessível por teclado); `prefers-reduced-motion` respeitado; layout responsivo.

## Suposições

- **Autenticação própria, sem SSO.** O enunciado fala em "funcionário" e "suporte" sem definir login; implementei e-mail e senha com dois papéis. Só funcionários abrem tickets e só o suporte muda status (o suporte não abre tickets em nome de terceiros).
- **Cadastro aberto para funcionários.** Em uma empresa real o acesso viria do provedor de identidade corporativo; aqui qualquer pessoa pode criar conta de funcionário para facilitar a demonstração.
- **Fluxo estritamente linear.** Sem reabertura nem cancelamento, exatamente como definido. `Fechado` é terminal.
- **Categorias:** TI, Instalações, RH, Financeiro e Outros (o enunciado dá exemplos, não uma lista fechada). Estão em `enums.py`.
- **Sem edição ou exclusão de tickets** e sem anexos, por não estarem no escopo.
- **Idioma:** interface em português; códigos da API em inglês (`in_progress`, `urgent`), com rótulos traduzidos no frontend.

## Trade-offs

- **`create_all` em vez de migrações.** Simples para o protótipo; em produção usaria Alembic.
- **Busca com `ILIKE %texto%`.** Suficiente para milhares de tickets; para volume maior, índice de texto completo (PostgreSQL `tsvector`) ou um motor de busca.
- **Paginação por `OFFSET`.** Simples e permite pular para qualquer página; fica lenta em tabelas muito grandes (paginação por cursor resolveria).
- **Lista não atualiza sozinha.** Recarrega ao filtrar e após mudanças feitas na própria tela; mudanças de outros usuários só aparecem ao recarregar.
- **SQLite aceita uma escrita por vez.** Adequado ao protótipo; é a primeira coisa a trocar sob carga concorrente.
- **Token no `localStorage`.** Simples, mas exposto a roubo em caso de XSS. Em produção usaria cookie `HttpOnly` + `SameSite` com proteção contra CSRF.
- **Sem refresh token nem revogação.** O token vale até expirar; trocar `SECRET_KEY` invalida todos.
- **Sem limite de tentativas de login.** Em produção, rate limiting e bloqueio temporário.
- **Cadastro revela e-mails existentes** (`409`). Aceitável numa rede interna; em produção, fluxo com confirmação por e-mail.

## O que eu melhoraria com mais tempo

1. **Identidade corporativa:** SSO (OIDC), recuperação de senha, confirmação de e-mail, cookies `HttpOnly`, refresh token, rate limiting e auditoria de quem mudou cada status (hoje o histórico guarda a mudança, mas não o autor).
2. **Atribuição de responsável** e **SLA por prioridade**, com destaque de tickets atrasados.
3. **Comentários no ticket**, anexos e notificações por e-mail quando o status muda.
4. **Concorrência otimista:** hoje, dois atendentes podem agir no mesmo ticket; a segunda ação recebe `409`, mas a mensagem poderia explicar que o ticket mudou.
5. **Ticket aberto na URL** (`?ticket=12`, para compartilhar link direto) e atualização periódica da lista ou via SSE.
6. **Teste E2E** (Playwright) do caminho principal contra a API real: login, abrir ticket, mover status. Os testes de frontend atuais mockam a API; os de backend cobrem o contrato.
7. **Operação:** Alembic, `Dockerfile`/`docker-compose` com PostgreSQL, CI (lint + testes), logs estruturados e rate limiting.

## Estrutura

```
backend/
  app/
    main.py          # app FastAPI, CORS, rotas
    security.py      # hash de senha (Argon2) e JWT
    deps.py          # usuário atual e checagem de papel
    users.py         # criação e autenticação de usuários
    config.py        # variáveis de ambiente
    database.py      # engine/sessão
    enums.py         # status, prioridade, categoria, papéis e fluxo de transições
    models.py        # User, Ticket, StatusChange
    schemas.py       # contratos de entrada e saída (Pydantic)
    services.py      # regras de negócio
    routers/auth.py, routers/tickets.py
    seed.py          # usuários e tickets de exemplo
    create_support.py# cria o primeiro usuário de suporte
  tests/             # pytest (46 testes)
frontend/
  src/
    api.ts           # cliente HTTP tipado (token, login, tickets)
    auth/AuthContext.tsx  # sessão do usuário
    hooks/useTickets.ts
    components/      # AuthPage, Filters, TicketTable, TicketForm, TicketDrawer, SupportUserForm, Dialog, Badges
    App.tsx, labels.ts, format.ts, types.ts, styles.css
    filtersUrl.ts    # filtros ⇄ query string (validação e URL limpa)
    test/            # setup do Vitest e factories; testes ficam ao lado do código (*.test.ts[x])
```
