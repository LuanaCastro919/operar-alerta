# OPERAR ALERTA — plataforma web de gestão preventiva de riscos psicossociais

> **Da percepção do trabalhador à prevenção no canteiro.** · Identificar. Prevenir. Acompanhar. Agir.

Plataforma independente (frontend + backend + banco + autenticação) construída a partir do *Projeto do Aplicativo MVP* e da *Cartilha Técnica v3*. Não depende do aplicativo original.

Ciclo implementado: **IDENTIFICAR → ANALISAR → INTERVIR → ACOMPANHAR → REAVALIAR** (check-ins → mapa/matriz → plano de ação → diário/indicadores → comparação antes/depois).

## Execução rápida

Requisito: **Node.js 22.13 ou superior** (usa o SQLite embutido `node:sqlite`; não precisa de compilador nem de banco externo).

```bash
npm install        # só necessário para recompilar o frontend (react, esbuild)
npm run build      # gera web/dist (já vem compilado no pacote)
npm start          # http://localhost:3000
```

Sem `npm install`, o pacote já roda com `node server/index.mjs`, pois `web/dist` vem compilado.
Na primeira execução o banco `data/operar-alerta.db` é criado e a obra **demonstrativa** é carregada.

- `npm run seed` — recria o banco do zero com os dados demonstrativos.
- `npm test` — 18 testes funcionais da API (autenticação, permissões, privacidade, CRUD, relatórios).
- `npm run dev` — recompila o frontend ao salvar e reinicia o servidor.

## Contas demonstrativas (senha única: `Demo@2026`, não é senha real)

| Perfil | E-mail |
|---|---|
| Trabalhador | trabalhador@operaralerta.demo |
| Técnico de Segurança | tecnico@operaralerta.demo |
| SST/SESMT | sst@operaralerta.demo |
| CIPA | cipa@operaralerta.demo |
| Gestor | gestor@operaralerta.demo |
| Administrador | admin@operaralerta.demo |

Há ainda 80 trabalhadores fictícios (`trab101@…`, etc., mesma senha). Em produção, use `SEED_DEMO=false`: o sistema cria `admin@operaralerta.local` com senha aleatória exibida uma vez no console (ou `INITIAL_ADMIN_PASSWORD`).

**Todos os dados fictícios têm `demo=1` e aparecem com o aviso “DADOS DEMONSTRATIVOS — NÃO REPRESENTAM UMA OBRA REAL.”** Dashboard, relatórios e painel do gestor separam obras demonstrativas e reais; nunca são somadas.

Obras demonstrativas: *Residencial Boa Vista* (5 fases, 10 frentes, 11 equipes, 63 trabalhadores, 10 semanas de check-ins, 7 riscos, 7 ações, 7 registros no diário) e *Edifício Comercial Pátio Central* (para comparação). A equipe “Apoio (3 pessoas)” existe de propósito para demonstrar a anonimização.

## Tecnologias

| Camada | Escolha |
|---|---|
| Frontend | React 19 + TypeScript (TSX), roteador próprio, CSS próprio (design system), gráficos SVG próprios |
| Build | esbuild (`scripts/build.mjs`) |
| Backend | Node.js 22, `http` nativo, roteador e validador próprios (sem dependências) |
| Banco | SQLite persistente (`node:sqlite`), com chaves estrangeiras e transações |
| Autenticação | scrypt (hash), cookie `HttpOnly` + `SameSite=Lax` assinado com HMAC-SHA256, 8 h |
| Relatórios | CSV (UTF-8, `;`) e PDF gerados no servidor |

## Estrutura

```
server/
  index.mjs            servidor HTTP, segurança, arquivos estáticos
  seed.mjs             dados iniciais e demonstrativos
  lib/                 db (esquema), security, validate, analytics (anonimização), pdf, csv, constants (permissões)
  routes/              auth, worker, registry, analytics, planning, content, reports
web/
  src/pages/           Public, Worker, Staff (dashboard/mapa/gestor/relatórios), Manage (obra/matriz/plano/diário/DDS/usuários)
  src/lib, components/ api, router, auth, ui kit, gráficos, layouts
materiais/             PDF da cartilha e materiais complementares (lista automática na página Cartilha)
tests/api.test.mjs     suíte funcional
```

## Banco de dados (SQLite)

`users`, `obras`, `fases`, `frentes`, `equipes`, `contexto_confirmacoes`, `checkins` (única por trabalhador/dia), `checkin_fatores`, `riscos`, `acoes`, `acao_historico`, `diario`, `dds`, `biblioteca`, `canais_apoio`, `config`, `auditoria`.

Hierarquia: OBRA → FASE → FRENTE → EQUIPE → TRABALHADORES. O check-in guarda o contexto (obra/fase/frente/equipe) do momento.

## Perfis e permissões

Definidos em `server/lib/constants.mjs` (`CAPS`) e aplicados em **todas** as rotas no servidor; o frontend apenas reflete.

| Recurso | Trab. | Técnico | SST | CIPA | Gestor | Admin |
|---|---|---|---|---|---|---|
| Área do trabalhador / check-in | ✔ | | | | | |
| Dashboard, Mapa, Relatórios | | ✔ | ✔ | ✔ | ✔ | ✔ |
| Painel do gestor | | | ✔ | | ✔ | ✔ |
| Minha Obra (editar) | | consulta | ✔ | consulta | consulta | ✔ |
| Matriz de riscos (editar) | | ✔ | ✔ | consulta | consulta | ✔ |
| Plano de ação (editar) | | ✔ | ✔ | consulta | ✔ | ✔ |
| Diário (registrar) | | ✔ | ✔ | ✔ | consulta | ✔ |
| DDS (gerar/editar) | consulta | ✔ | ✔ | ✔ | ✔ | ✔ |
| Usuários e privacidade | | | | | | ✔ |

Usuários podem ser restritos a uma obra (campo “Restringir a uma obra”).

## Privacidade e segurança

- Indicadores sempre **coletivos**: qualquer grupo (fase, frente, equipe, semana ou filtro) com menos respondentes distintos que o mínimo (padrão **5**, configurável de 3 a 30 pelo administrador) é **ocultado**; fatores com menos de *k* citações também.
- Nenhuma API de gestão devolve respostas individuais, nomes de respondentes ou observações livres. O histórico individual só é visível ao próprio trabalhador.
- A auditoria registra ações administrativas **sem** o conteúdo das respostas.
- Check-in sem diagnóstico e sem juízo de aptidão; o resultado exibe aviso explícito.
- Validação de todos os formulários no servidor; proteção CSRF por verificação de origem + `SameSite`; exigência de JSON; limite de 8 tentativas de login/15 min; cabeçalhos CSP, `X-Frame-Options`, `nosniff`; proteção contra injeção de fórmulas no CSV; exclusões bloqueadas quando há registros dependentes.
- Política de privacidade em `/privacidade` (texto-base acadêmico: uma implantação real deve ser revisada à luz da LGPD).

## Configuração (`.env.example`)

`PORT`, `DB_PATH`, `SESSION_SECRET` (se vazio, gerado em `data/.secret`), `APP_TZ` (padrão `America/Recife`), `SEED_DEMO`, `COOKIE_SECURE` (use `true` atrás de HTTPS), `INITIAL_ADMIN_PASSWORD`.

> **Supabase:** não foi usado porque não havia projeto/credencial disponíveis, conforme as instruções do enunciado. A persistência é SQLite local (arquivo em `DB_PATH`).

## Publicação

1. **Docker** (qualquer host com volume persistente): `docker build -t operar-alerta .` e `docker run -p 3000:3000 -v oa-data:/data -e SEED_DEMO=false -e SESSION_SECRET=troque-isto operar-alerta`.
2. **Render / Railway / Fly.io**: serviço Node 22, comando de build `npm install && npm run build`, comando de início `npm start`, **disco persistente** montado e `DB_PATH` apontando para ele. Defina `COOKIE_SECURE=true`.
3. **VPS**: `npm start` atrás de Nginx/Caddy com HTTPS; faça backup do arquivo `DB_PATH`.

Para apresentar em aula, basta `npm start` localmente com `SEED_DEMO=true`.

## Roteiro de demonstração (5 min)

1. `trabalhador@…` → “BOM TRABALHO!”, confirma local (tente “Não”), faz check-in amarelo com 2 fatores → resultado e histórico.
2. `sst@…` → Dashboard (filtros) → Mapa Psicossocial (Boa Vista → Acabamento → Pintura; veja a equipe de apoio oculta) → “Registrar ação” já preenchida → Plano (status e histórico) → Diário.
3. `gestor@…` → comparação de obras, tendências, pendências e a tabela “Reavaliação” (Alvenaria: queda de *Falhas de comunicação* após a ação) → Relatórios em PDF/CSV.
4. `admin@…` → Usuários e privacidade: mude o mínimo de respondentes e veja o mapa ocultar mais grupos.

## Limitações conhecidas

- Sem recuperação de senha por e-mail (o administrador redefine senhas).
- Sessões são stateless (logout limpa o cookie, mas um token roubado vale até expirar em 8 h).
- Limitador de login em memória (reinicia com o processo; use um proxy com rate limit em produção).
- Sem canal de denúncias/ouvidoria nem integração externa (previstos como evolução na cartilha).
- Tipagem TypeScript do frontend é permissiva (`strict:false`); `npm run typecheck` exige instalar `@types/react`.

## Publicar no GitHub + Vercel + Render

A Vercel não executa o backend (serverless, sem disco persistente). Arquitetura de publicação: **Vercel** serve o site e faz proxy de `/api` para a **Render**, que roda o servidor Node com o SQLite.

1. Suba o código para o GitHub (`git init`, `git add .`, `git commit`, `git push`).
2. Render: *New → Blueprint* (usa `render.yaml`) ou *Web Service* com start `node --disable-warning=ExperimentalWarning server/index.mjs`. Copie a URL gerada.
3. Edite `vercel.json` trocando `SEU-BACKEND.onrender.com` pela URL da Render, faça commit e push.
4. Vercel: *Add New → Project* → importe o repositório (as configurações vêm do `vercel.json`).
5. Na Render, defina `ALLOWED_ORIGINS` com o domínio da Vercel (sem `https://`) e redeploy.

No plano gratuito da Render o disco é efêmero: o banco é recriado com os dados demonstrativos a cada reinício. Para dados permanentes, use disco persistente (plano pago) apontando `DB_PATH` para ele.
