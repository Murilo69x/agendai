# Agendaí

[![CI](https://github.com/Murilo69x/agendai/actions/workflows/ci.yml/badge.svg)](https://github.com/Murilo69x/agendai/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)
![NestJS](https://img.shields.io/badge/NestJS-12-E0234E)
![React](https://img.shields.io/badge/React-19-61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791)

**Agenda online para pequenos negócios de serviços** (barbearias, salões, estúdios, consultórios).
O dono cadastra serviços e expediente; o cliente abre um link (`/barbearia-do-ze`), escolhe serviço,
dia e horário, e agenda sem precisar mandar mensagem.

Aplicação full-stack em monorepo: **API NestJS + Prisma + PostgreSQL** e **front-end React + Vite + Tailwind**.

<p align="center">
  <img src="docs/booking.png" alt="Página pública de agendamento" width="62%">
  <img src="docs/booking-mobile.png" alt="Agendamento no celular" width="24%">
</p>

<p align="center">
  <img src="docs/dashboard.png" alt="Painel com a agenda do dia" width="86%">
</p>

## O problema técnico mais interessante: dois clientes, o mesmo horário

Se duas pessoas clicam em "Confirmar 10:00" ao mesmo tempo, as duas requisições verificam a agenda,
as duas veem o horário livre e as duas gravam. Checar na aplicação não basta.

A solução usa uma **constraint de exclusão do PostgreSQL** sobre intervalos de tempo:

```sql
ALTER TABLE appointments ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (business_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)
  WHERE (status = 'CONFIRMED');
```

O banco recusa qualquer agendamento confirmado que **se sobreponha** a outro do mesmo negócio,
inclusive sobreposições parciais (10:00–10:50 contra 10:30–11:00). A API traduz essa violação
(SQLSTATE `23P01`) em `409 Conflict` com uma mensagem amigável, e o front recarrega a grade para o
cliente escolher outro horário. Agendamentos cancelados ficam fora da regra, então cancelar libera o horário.

## Funcionalidades

**Cliente (página pública, sem login)**
- Escolhe serviço → dia (próximos 14) → horário livre → informa nome e celular
- Grade calculada no servidor: respeita expediente, pausas (almoço), duração do serviço, antecedência mínima de 30 min e agendamentos existentes

**Dono (painel)**
- Agenda do dia com previsão de faturamento e cancelamento
- Cadastro de serviços (duração e preço); desativar em vez de apagar, preservando o histórico
- Expediente semanal com vários intervalos por dia

## Arquitetura

```mermaid
flowchart LR
    subgraph Web [apps/web — React]
      P[Página pública] --> Q[TanStack Query]
      D[Painel] --> Q
    end
    Q -->|/api| N[nginx]
    N --> API
    subgraph API [apps/api — NestJS]
      AU[Auth JWT] --> S[Services]
      C[Catálogo] --> S
      H[Expediente] --> S
      A[Agendamentos] --> AV[computeAvailableSlots<br/>função pura]
    end
    S --> PR[Prisma 7 + adapter pg] --> DB[(PostgreSQL<br/>EXCLUDE constraint)]
```

- **Algoritmo de disponibilidade como função pura** (`apps/api/src/schedule/availability.ts`): recebe expediente,
  agendamentos e "agora", devolve os horários. Sem banco nem relógio global, então é testado em milissegundos.
- **Fusos horários tratados explicitamente**: o expediente é guardado em minutos no fuso do negócio e convertido
  para UTC com `@date-fns/tz`. Agendamentos são `timestamptz`.
- **Relógio injetável** (`Clock`): os testes congelam o tempo em vez de depender da data em que rodam.
- **O servidor nunca confia no cliente**: ao agendar, a API recalcula a disponibilidade; um horário forjado
  fora do expediente é recusado.

## Stack

| Camada | Tecnologias |
|---|---|
| API | Node 22, NestJS 12 (ESM), Prisma 7, PostgreSQL 16, JWT, class-validator, Helmet, rate limiting (`@nestjs/throttler`), Swagger |
| Web | React 19, Vite 8, TypeScript strict, React Router 8, TanStack Query 5, Tailwind CSS 4 |
| Qualidade | Vitest, Supertest, Testing Library, oxlint, Prettier, GitHub Actions |
| Infra | pnpm workspaces, Docker multi-stage, nginx, docker compose |

## Como rodar

**Com Docker:**

```bash
docker compose up --build
```

Acesse `http://localhost:8080`. Para dados de demonstração:

```bash
docker compose exec api npx prisma db seed
```

Depois entre no painel com `demo@agendai.dev` / `demo12345` ou abra `http://localhost:8080/barbearia-demo`.

**Em desenvolvimento** (Node 22, pnpm e PostgreSQL local):

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm --filter @agendai/api exec prisma migrate deploy
pnpm --filter @agendai/api db:seed
pnpm dev
```

Web em `http://localhost:5173` (o Vite encaminha `/api` para a API) e documentação da API em `http://localhost:3000/api/docs`.

## Testes

```bash
pnpm --filter @agendai/api test:cov   # unitários + e2e contra PostgreSQL real
pnpm --filter @agendai/web test       # componentes e fluxos com Testing Library
```

**60 testes.** Na API, 97% de cobertura de linhas (a CI falha abaixo de 85%).

| Suíte | O que cobre |
|---|---|
| `availability.spec.ts` | Grade de horários, bordas de intervalos semiabertos, pausa do almoço, antecedência, conversão de fuso |
| `time.spec.ts` | Datas inexistentes (30/02), dia da semana, `America/Sao_Paulo` e `Europe/Lisbon` |
| `appointments.service.spec.ts` | Corrida resolvida pelo banco: violação `23P01` vira 409 e outros erros não são mascarados |
| `app.e2e-spec.ts` | Fluxo completo via HTTP: cadastro, isolamento entre negócios, agendar/cancelar, 10 requisições simultâneas pelo mesmo horário |
| `BookingPage.test.tsx` | Jornada do cliente até a confirmação e tratamento do 409 com recarga da grade |
| `AuthPages.test.tsx` | Login, token no cabeçalho, redirecionamentos e sugestão automática do endereço |

## Endpoints principais

| Método | Rota | Acesso |
|---|---|---|
| `POST` | `/api/auth/register` · `/api/auth/login` | público |
| `GET` | `/api/public/businesses/:slug` | público |
| `GET` | `/api/public/businesses/:slug/availability?serviceId=&date=` | público |
| `POST` | `/api/public/businesses/:slug/appointments` | público, com rate limit |
| `GET/POST/PATCH/DELETE` | `/api/services` | dono |
| `GET/PUT` | `/api/working-hours` | dono |
| `GET` | `/api/appointments?date=` · `PATCH /api/appointments/:id/cancel` | dono |

## Próximos passos

- [ ] Lembrete automático por WhatsApp/e-mail 24h antes (fila com BullMQ)
- [ ] Link para o cliente cancelar o próprio agendamento
- [ ] Vários profissionais por negócio
- [ ] Deploy (Fly.io / Railway) com banco gerenciado

## Sobre o desenvolvimento

Projeto desenvolvido com apoio de inteligência artificial (Claude) na escrita do código. As decisões de projeto,
os trade-offs e a forma de validar cada regra estão documentados neste README e nos testes automatizados.

## Licença

[MIT](LICENSE)
