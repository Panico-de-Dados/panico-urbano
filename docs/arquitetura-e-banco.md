# Arquitetura e banco

## Arquitetura

```mermaid
flowchart LR
 U[Cidadão / equipe / visitante] --> UI[React + Vite / Router / Tailwind]
 UI --> R[Repository + domínio]
 R -->|demo explícita| L[localStorage fictício]
 R -->|conectado| A[Supabase Auth]
 R --> API[PostgREST / RPC]
 API --> DB[PostgreSQL: RLS / CHECKs / transações]
 R --> S[Storage privado]
 UI --> M[Leaflet / OpenStreetMap]
 UI -->|clique explícito| G[Geolocation API]
 V[Vercel HTTPS / SPA] --> UI
```

A chave publicável não concede privilégios. Auth identifica usuário, banco/Storage autorizam operações. Funções privilegiadas ficam em private, search_path vazio, EXECUTE restrito e verificação explícita de auth.uid(). Wrappers em public são SECURITY INVOKER. Todas as seis tabelas públicas têm RLS.

## Modelo conceitual

Usuário possui perfil; perfil registra ocorrências; categoria classifica ocorrências; ocorrência recebe eventos de histórico. Perfil autorizado opera eventos. Uma ocorrência pode ter motivo de recusa, nota interna e foto privada.

## Modelo lógico

```mermaid
erDiagram
 AUTH_USERS ||--|| PROFILES : possui
 PROFILES ||--o{ REPORTS : registra
 CATEGORIES ||--o{ REPORTS : classifica
 REPORTS ||--o{ REPORT_HISTORY : recebe
 PROFILES ||--o{ REPORT_HISTORY : opera
 REPORTS ||--o| REPORT_PRIVATE : tem
 REPORTS ||--o| INTERNAL_NOTES : tem
 PROFILES ||--o{ INTERNAL_NOTES : atualiza
 PROFILES {
 uuid id PK,FK
 text name
 text role
 timestamptz created_at
 }
 CATEGORIES {
 text name PK
 }
 REPORTS {
 uuid id PK
 text protocol UK
 uuid owner_id FK
 text category FK
 text title
 text description
 text neighborhood
 float8 latitude
 float8 longitude
 text moderation
 text status
 boolean submitted
 text photo_path
 boolean illustrative
 timestamptz created_at
 timestamptz updated_at
 }
 REPORT_HISTORY {
 uuid id PK
 uuid report_id FK
 text status
 text actor
 uuid actor_id FK
 text note
 timestamptz created_at
 }
 REPORT_PRIVATE {
 uuid report_id PK,FK
 text rejection_reason
 }
 INTERNAL_NOTES {
 uuid report_id PK,FK
 text note
 uuid updated_by FK
 timestamptz updated_at
 }
```

## Dicionário de dados

| Tabela         | Campo                  | Tipo/restrição                               | Uso                          |
| -------------- | ---------------------- | -------------------------------------------- | ---------------------------- |
| profiles       | id                     | UUID PK/FK auth.users, cascade               | Identidade                   |
| profiles       | name                   | text 1–80                                    | Nome privado                 |
| profiles       | role                   | citizen/admin, default citizen               | Autorização                  |
| profiles       | created_at             | timestamptz now()                            | Criação                      |
| categories     | name                   | text PK 1–80                                 | Categoria natural            |
| reports        | id                     | UUID PK                                      | Idempotência do rascunho     |
| reports        | protocol               | text UNIQUE, sequência privada               | Protocolo humano             |
| reports        | owner_id               | UUID FK profiles                             | Autor / RLS                  |
| reports        | category               | text FK categories                           | Classificação                |
| reports        | title                  | text trim 5–120                              | Resumo público               |
| reports        | description            | text trim 15–3000                            | Descrição pública            |
| reports        | neighborhood           | text trim 1–160                              | Bairro/referência livre      |
| reports        | latitude, longitude    | float8 -90..90, -180..180                    | Pino confirmado              |
| reports        | moderation             | Pendente/Publicada/Recusada                  | Publicação                   |
| reports        | status                 | Registrado/Em análise/Em andamento/Resolvido | Andamento                    |
| reports        | submitted              | boolean default false                        | Reserva ou relato concluído  |
| reports        | photo_path             | text nullable, owner/id/photo                | Foto privada                 |
| reports        | illustrative           | boolean default false                        | Imagem demonstrativa         |
| reports        | created_at, updated_at | timestamptz                                  | Submissão/alteração          |
| report_history | id                     | UUID PK gerado                               | Evento                       |
| report_history | report_id              | UUID FK reports cascade                      | Relato                       |
| report_history | status                 | CHECK igual reports.status                   | Estado naquele evento        |
| report_history | actor                  | text NOT NULL                                | Papel público responsável    |
| report_history | actor_id               | UUID FK profiles                             | Operador; sem SELECT público |
| report_history | note                   | text nullable até 2000                       | Nota pública                 |
| report_history | created_at             | timestamptz now()                            | Instante do evento           |
| report_private | report_id              | UUID PK/FK reports cascade                   | Relato                       |
| report_private | rejection_reason       | text nullable até 2000                       | Motivo, autor/equipe         |
| internal_notes | report_id              | UUID PK/FK reports cascade                   | Relato                       |
| internal_notes | note                   | text nullable até 2000                       | Nota atual da equipe         |
| internal_notes | updated_by             | UUID FK profiles                             | Operador                     |
| internal_notes | updated_at             | timestamptz now()                            | Alteração                    |

Storage: report-photos privado, 5 MB, JPEG/PNG/WebP. Contas/e-mails/senhas ficam no Auth. UUID de autoria não permite consultar perfis de terceiros. Descrição/foto são públicas após aprovação, não anonimizadas automaticamente.

## Normalização até 3FN

**1FN:** colunas atômicas; histórico em linhas próprias; coordenadas separadas; foto referenciada por caminho.
**2FN:** chaves simples UUID/categoria, sem dependência parcial de chave composta.
**3FN:** perfil/categoria não têm atributos repetidos nas ocorrências; dados privados têm extensão 1:1; não existem atributos de bairro dependentes de neighborhood. O bairro aceita ponto de referência livre; cadastro oficial de bairros é evolução futura. actor é um papel histórico, não cópia do nome atual. status atual em reports e status do evento têm semânticas diferentes e são mantidos atomicamente pela RPC.

Índices cobrem FKs, autoria, publicação recente, triagem e histórico por data. Policies usam subconsultas para auth.uid/is_admin. Filtros/gráficos da UI usam a mesma consulta autorizada, adequada ao TCC; para maior escala, adicionar busca/paginação/agregação no servidor.

## Operações

reserve_report: criação idempotente, FOR UPDATE, autoria, atualização apenas de reserva. finalize_report: valida objeto/caminho, atualiza relato e insere primeiro evento em transação. moderate_report: verifica papel e motivo obrigatório de recusa, atualiza relato/histórico/dados privados numa transação. Falha desfaz tudo. Histórico é append-only para clientes.

| Recurso             | Visitante | Cidadão             | Equipe              |
| ------------------- | --------- | ------------------- | ------------------- |
| Publicados          | Ler       | Ler                 | Ler                 |
| Pendentes/recusados | Não       | Próprios            | Ler                 |
| Reservas            | Não       | Próprias            | Fora da triagem     |
| Criar               | Não       | RPC/autoria própria | RPC/autoria própria |
| Moderar/andamento   | Não       | Não                 | RPC                 |
| Perfis              | Não       | Próprio             | Ler                 |
| Motivo recusa       | Não       | Próprio             | Ler                 |
| Notas internas      | Não       | Não                 | Ler/gravar RPC      |
| Fotos pendentes     | Não       | Próprias            | Ler                 |

Notas internas são a nota atual, não histórico de comentários internos. Foto publicada usa URL assinada curta; ver limite de revogação no README.
