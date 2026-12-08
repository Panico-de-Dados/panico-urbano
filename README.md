# Pânico Urbano

TCC do squad **Pânico de Dados**, Técnico em Desenvolvimento de Sistemas, **Escola SENAI Ricardo Gaspar Júnior**, Sorocaba – SP.

> Se a cidade está em caos, a tecnologia entra em ação.

React + Vite, JavaScript/JSX, Tailwind CSS, React Router, Leaflet/OpenStreetMap e Supabase Auth/PostgreSQL/Storage. Acompanhamento acadêmico, sem integração com atendimento municipal.

## Instalação e demonstração

Node.js 22.16+ e npm. Dependências fixadas no package-lock.json.

```sh
npm ci
npm run dev:demo
```

Abra o endereço mostrado no terminal. O arquivo .env.demo ativa explicitamente o modo local, sem credenciais. Em Conta, use **Entrar como cidadão** ou **Entrar como equipe**. Registre um relato, entre como equipe, publique/atualize na triagem e retorne como cidadão para ver o histórico. Dados fictícios estão em src/data/seed.js e ficam no localStorage. Limpar os dados do site reinicia a demonstração. A ferramenta de falha de envio existe somente na revisão em modo demo.

## Testar no celular pela rede local

No computador, execute `npm run dev:lan` e abra no celular a URL **Network**
que o Vite mostrar. Os dois dispositivos precisam estar na mesma rede Wi-Fi.
A porta é 5178 e o servidor reflete as alterações do código durante o desenvolvimento.
O endereço `localhost` no celular aponta para o próprio celular.

A prévia usa a configuração local do Supabase quando disponível. Para testar só
com dados demonstrativos, execute `npm run dev:lan -- --mode demo`.
O GPS e a prévia de vídeo da câmera no navegador precisam de HTTPS em um celular
físico. Em HTTP na rede local, use a seleção manual no mapa e a captura nativa
quando oferecida pelo navegador do celular.

## Supabase real

Projeto desta implementação: **panico-urbano**, ref **pfllltukdzinwrdbfnlt**. A migração inicial já foi aplicada; não reaplique manualmente no mesmo projeto. Para novo projeto, execute supabase/migrations/20261201171552_initial_schema.sql pelo SQL Editor ou CLI.

Copie .env.example para .env.local (no PowerShell: Copy-Item .env.example .env.local) e configure com a URL e a chave publicável do projeto:

```dotenv
VITE_DEMO_MODE=false
VITE_SUPABASE_URL=https://pfllltukdzinwrdbfnlt.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Execute npm run dev. Configuração ausente exibe instruções; não há fallback silencioso para demo. Nunca use secret/service_role em VITE_. Os atalhos de demonstração ficam desativados no ambiente conectado.

**Authentication → URL Configuration**: configure Site URL para a URL publicada e permita https://panico-urbano.vercel.app/** e http://127.0.0.1:5173/** em Redirect URLs. Se for usar a prévia conectada na porta 5177 para cadastro ou recuperação de senha, permita também http://127.0.0.1:5177/**. Essa configuração não é editável pela integração disponível e precisa ser conferida no Dashboard. Em **Authentication → Sign In / Providers → Email**, mantenha **Confirm email** desativado para o cadastro abrir a sessão imediatamente. A recuperação de senha ainda usa e-mail e depende da configuração de entrega do Supabase.

## Primeiro administrador

Todo cadastro recebe citizen. O responsável indicou **matheus.n.souza10@aluno.br**, conta ainda inexistente durante a configuração. Não foi criada promoção automática.

1. Cadastre a conta. Confirme por um canal conhecido com o responsável que a conta é dele antes de conceder acesso administrativo.
2. Um proprietário executa no SQL Editor:

```sql
update public.profiles p set role = 'admin'
from auth.users u
where p.id = u.id
  and lower(u.email) = 'matheus.n.souza10@aluno.br'
  and u.email_confirmed_at is not null
returning p.id, p.name, p.role;
```

Se retornar zero linhas, confira cadastro/confirmacão. Saia e entre novamente. Cidadãos não podem alterar profiles. Permissões usam o papel no banco, nunca user_metadata.

## Comandos e verificações

```sh
npm test
npm run build
npm run build:demo
npm run test:e2e
```

Para E2E, mantenha o modo demo na porta 5173. Outra porta no PowerShell: $env:BASE_URL='http://127.0.0.1:5175'; npm run test:e2e. Os testes usam Edge instalado; para Chromium, ajuste channel em playwright.config.js e instale o navegador com Playwright. Capturas atuais: test-results. Capturas de referência: docs/screenshots. Relatório: playwright-report.

Integração real: tests/supabase-integration.mjs e tests/connected-browser.mjs exigem contas temporárias e arquivo local ignorado .qa.local.json (url, key publicável, password das contas QA). Não são parte de npm test nem devem ser executados contra contas reais. As contas/arquivos usados nesta execução são removidos ao final.

## Gravação e fotos

O UUID do rascunho é a chave idempotente. reserve_report cria/retoma uma reserva privada; a foto vai para owner/UUID/photo; finalize_report conclui registro + primeiro histórico em transação. Repetições retornam o protocolo existente. Falha mantém rascunho/reserva para retry, sem arquivos soltos: o caminho continua associado ao UUID reservado. Ao remover a foto antes de retomar, o cliente apaga o objeto antigo antes de concluir sem foto. Fotos submetidas são imutáveis para o cidadão.

Reservas abandonadas não entram no mapa/triagem. Para manutenção, remova objetos via Storage API/Dashboard antes de remover reservas não submetidas. Não apague storage.objects diretamente. Não há job automático de expiração nesta versão.

Bucket privado, MIME JPEG/PNG/WebP, limite 5 MB. URLs assinadas duram 5 minutos: retirar publicação bloqueia novas assinaturas, mas uma já emitida pode funcionar até expirar. Motivos de recusa e notas internas ficam em tabelas separadas. Dados de conta ficam protegidos. Evite dados pessoais nas fotos e descrições públicas.

## Organização

- src/features: páginas públicas, conta, registro e gestão.
- src/components: mapa e componentes compartilhados.
- src/data: repository e seed fictício.
- src/domain.js: validações/filtros.
- supabase: migrações e seed SQL opcional de homologação.
- tests: validação, E2E e integração.
- docs: arquitetura, modelos, 3FN, dicionário, UX, testes, wireframes e capturas.

## Deploy

Vercel: projeto panico-urbano / equipe team_epRRNqOpPVZV3RL1ym9nh9mZ. vercel.json configura Vite, dist e fallback de rotas SPA. Produção usa VITE_DEMO_MODE=false e credenciais publicáveis; Preview usa VITE_DEMO_MODE=true. Recompile após mudar variáveis. Proteções existentes da Vercel são preservadas. Resultado e links: docs/deploy.md.

**Limites verificados:** GPS permitido/negado foi simulado no navegador, sem telefone físico. Entrega de e-mail e fluxo completo de recuperação dependem do Auth/SMTP. Consulte docs/testes.md para resultados observados.
