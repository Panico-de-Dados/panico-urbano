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

Abra o endereço mostrado no terminal. O arquivo .env.demo ativa explicitamente o modo local, sem credenciais. O mapa aceita visitantes. Para registrar ocorrências na demonstração, cadastre uma conta local com dados fictícios. Os papéis da equipe são gerenciados no ambiente conectado. Dados fictícios estão em src/data/seed.js e ficam no localStorage. Limpar os dados do site reinicia a demonstração. A ferramenta de falha de envio existe somente na revisão em modo demo.

## Supabase real

Projeto desta implementação: **panico-urbano**, ref **pfllltukdzinwrdbfnlt**. A migração inicial já foi aplicada no projeto original. Antes de publicar esta versão, aplique as migrações locais posteriores em ordem. Para um novo projeto, aplique todas as migrações de `supabase/migrations`.

Copie .env.example para .env.local (no PowerShell: Copy-Item .env.example .env.local) e configure com a URL e a chave publicável do projeto:

```dotenv
VITE_DEMO_MODE=false
VITE_SUPABASE_URL=https://pfllltukdzinwrdbfnlt.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Execute npm run dev. Configuração ausente exibe instruções; não há fallback silencioso para demo. Nunca use secret/service_role em VITE_. Os atalhos de demonstração ficam desativados no ambiente conectado.

**Authentication → URL Configuration**: configure Site URL para a URL publicada e permita https://panico-urbano-senai.vercel.app/** e http://127.0.0.1:5173/** em Redirect URLs. Se for usar a prévia conectada na porta 5177 para cadastro ou recuperação de senha, permita também http://127.0.0.1:5177/**. Essa configuração não é editável pela integração disponível e precisa ser conferida no Dashboard. E-mails externos de confirmação e recuperação exigem SMTP/limites adequados. Não desative confirmação para contornar entrega.

## Login com Google

Para o APK, consulte [Login com Google no Android](docs/android.md#login-com-google-no-android).

No Google Cloud, cadastre como URI de redirecionamento autorizada `https://<ref>.supabase.co/auth/v1/callback`. No Supabase, habilite o provedor Google e configure o ID e o segredo do cliente OAuth. Na lista de Redirect URLs do Supabase, inclua a origem do ambiente seguida de `/conta**`, por exemplo `http://127.0.0.1:5173/conta**`. O botão está disponível no ambiente conectado.

## Proprietário, administradores e revisores

A equipe inicial é formada por `rafael.e.freitas@aluno.senai.br` (proprietário) e `matheus.n.souza10@aluno.senai.br` (administrador). Para que essas duas pessoas possam entrar sem clicar em um link, provisione suas contas pela administração do Supabase com confirmação automática. No Dashboard, use **Authentication → Users → Add user → Create new user**, com **Auto Confirm User** marcado.

O mesmo fluxo está disponível via `node scripts/provision-initial-admin.mjs <e-mail>`. Execute uma vez por conta, com `SUPABASE_URL`, `SUPABASE_SECRET_KEY` e a senha dessa conta em `SUPABASE_INITIAL_ADMIN_PASSWORD` no ambiente privado. As migrações definem os papéis. O menu **Gerenciar equipe** permite ao proprietário conceder ou revogar acessos.

Administradores podem moderar, publicar, alterar andamento e verificar relatos. Revisores podem registrar se uma ocorrência existe ou é inexistente. O resultado aparece no histórico. A equipe administrativa vê a autoria de relatos anônimos.

## Comandos e verificações

```sh
npm test
npm run build
npm run build:demo
npm run test:e2e
```

Para E2E, mantenha o modo demo na porta 5173. Outra porta no PowerShell: $env:BASE_URL='http://127.0.0.1:5175'; npm run test:e2e. Os testes usam Edge instalado; para Chromium, ajuste channel em playwright.config.js e instale o navegador com Playwright. Capturas: docs/screenshots. Relatório: playwright-report.

Integração real: tests/supabase-integration.mjs e tests/connected-browser.mjs exigem contas temporárias e arquivo local ignorado .qa.local.json (url, key publicável, password das contas QA). Não são parte de npm test nem devem ser executados contra contas reais. As contas/arquivos usados nesta execução são removidos ao final.

## Gravação e fotos

O UUID do rascunho é a chave idempotente. reserve_report cria/retoma uma reserva privada; as novas fotos vão para report/UUID/photo; finalize_report conclui registro + primeiro histórico em transação. Repetições retornam o protocolo existente. Falha mantém rascunho/reserva para retry, sem arquivos soltos: o caminho continua associado ao UUID reservado. Ao remover a foto antes de retomar, o cliente apaga o objeto antigo antes de concluir sem foto. Fotos submetidas são imutáveis para o cidadão.

Relatos com foto entram no mapa como Não verificado. Sem foto, o relato aguarda a triagem. O autor pode ocultar o nome dos demais cidadãos. A equipe administrativa mantém acesso à autoria e controla a verificação.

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
