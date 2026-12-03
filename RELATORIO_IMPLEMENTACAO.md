# Pânico Urbano — Relatório de implementação

## Auditoria inicial do Figma

[Arquivo oficial, node 0:1](https://www.figma.com/design/Dcbx7dQrif9NKHho7xNad4/P%C3%A2nico-Urbano?node-id=0-1&p=f). O acesso direto e o Edge automatizado receberam HTTP 403 do CloudFront. A integração Figma está disponível para instalação, mas ainda não conectada neste ambiente. Páginas, frames, variantes e interações aguardam acesso.

## Estado do site

A prévia local em modo demonstração respondeu em http://127.0.0.1:4173/. O Git já continha alterações locais do redesign anterior. A auditoria consultou rotas, scripts, dependências, configuração do Vite e da Vercel, repositório de dados e migração do Supabase.

| Funcionalidade | Tela no Figma | Existe no site? | Funciona corretamente? | Situação | Ação |
|---|---|---|---|---|---|
| Início com indicadores, cards e mapa | A confirmar | Sim | Tela renderizada no demo | Não verificável no Figma | Comparar após obter acesso |
| Mapa de ocorrências | A confirmar | Sim | Tela renderizada no demo | Não verificável no Figma | Comparar filtros, marcadores e navegação |
| Registro de ocorrências | A confirmar | Sim | Tela renderizada no demo e validação unitária aprovada | Não verificável no Figma | Comparar etapas e testar persistência conectada |
| Minhas ocorrências e acompanhamento | A confirmar | Sim | Rotas e componentes identificados no código | Não verificável no Figma | Comparar fluxo e histórico |
| Autenticação | A confirmar | Sim | Login demonstrativo da equipe confirmado | Não verificável no Figma | Comparar fluxo e verificar autenticação conectada |
| Painel e moderação | A confirmar | Sim | Painel e gráfico de categorias renderizados no demo | Não verificável no Figma | Comparar ações, permissões e relatórios |
| Sobre, FAQ e tema | A confirmar | Sim | Rotas e controle identificados no código | Não verificável no Figma | Comparar interações após obter acesso |

A classificação de funcionalidades ausentes, incompletas ou exclusivas depende da inspeção do protótipo.

## Implementações e Supabase

Este relatório é o único arquivo adicionado nesta etapa. A migração existente contempla perfis, categorias, ocorrências, histórico, registros privados, notas administrativas e o bucket privado de fotos, com políticas RLS. A prévia usou os dados de demonstração. A validação com Supabase real requer um ambiente configurado para testes. O ambiente consultado continha apenas os arquivos de exemplo e demonstração.

## Testes

- `node --test tests/domain.test.js` — 3 testes aprovados.
- Edge — 20 capturas de início, mapa, registro, conta e painel, em 1920 × 1080, 1366 × 768, 768 × 1024 e 390 × 844. Arquivos em `%TEMP%\panico-urbano-baseline-figma`.
- Build de produção, suíte completa e comparação visual posterior ficam para a etapa de implementação. As capturas atuais servem de referência.

## Acesso ao arquivo original

Instalar e conectar a integração Figma com uma conta que tenha acesso de visualização ao arquivo oficial. Como alternativa, fornecer as páginas e frames exportados junto com o mapa de navegação e as interações do protótipo. Com essa evidência, será possível completar a matriz por node e verificar quais alterações estão autorizadas pelo escopo.

## Comparação e implementação com os prints enviados

As imagens fornecidas cobrem registro, acompanhamento e painel administrativo. Textos de exemplo, endereços, protocolos, datas, contagens, porcentagens e zonas das imagens não foram importados.

| Funcionalidade | Tela no Figma | Existe no site? | Funciona corretamente? | Situação | Ação |
|---|---|---|---|---|---|
| Categoria, descrição, endereço e seleção no mapa | Registro | Sim | Fluxo existente | Completa | Preservado |
| Upload com seleção e arraste, prévia e remoção | Registro | Sim | Aceitava até 5 MB na entrada | Incompleta | Entrada de até 10 MB, com validação do JPEG final para o limite atual do Storage |
| Envio da ocorrência | Registro | Sim | Fluxo existente com revisão antes do envio | Completa | Preservado |
| Protocolo, data, status, linha do tempo e mensagem contextual | Acompanhamento | Sim | Usam o relato e seu histórico | Completa | Preservado |
| Aviso de mudança de status | Acompanhamento | Parcialmente | A tela antes carregava uma cópia inicial | Incompleta | Atualização periódica e anúncio ao titular enquanto o detalhe está aberto |
| Total, resolvidas, em análise e este mês | Painel | Sim | Calculados a partir dos registros do painel | Completa | Preservado |
| Distribuição por categoria | Painel | Sim | Percentuais calculados a partir dos registros | Completa | Preservado |
| Ranking geográfico | Painel | Sim | Agrupado pelo bairro ou referência existente | Parcialmente verificável | Preservado. O banco não contém classificação oficial por zona |
| Menu do administrador exibido fechado | Painel | Acesso ao painel e à saída já disponíveis | As opções internas do menu não aparecem no print | Não verificável | Preservado |

Arquivos da implementação: src/domain.js, src/features/ReportForm.jsx, src/features/Management.jsx e tests/domain.test.js. Sem novas dependências, alterações de CSS, migrations ou gravações no Supabase. O aviso funciona dentro do detalhe para o titular. A captura não define um canal externo, como push ou e-mail.

Validação desta etapa: três testes unitários aprovados e build de produção executado. No Edge em modo demonstração, foi aceito um JPEG de 6 MB, rejeitado um arquivo acima de 10 MB e confirmada a atualização do acompanhamento sem recarregar após uma alteração feita pela equipe. A integração com o banco remoto e a publicação na Vercel não foram exercitadas.
## Entrada e cadastro com base no print

- Entrada por e-mail mantém recuperação de senha e ganha a opção Lembrar de mim. Com a opção desmarcada, a sessão fica no armazenamento da aba. As sessões persistentes existentes continuam reconhecidas.
- Cadastro por e-mail valida a confirmação da senha, aceita telefone opcional e solicita concordância com os termos exibidos na página. O telefone informado e o aceite do cadastro por e-mail são enviados como metadados da conta no Supabase, sem uso em permissões.
- Google usa OAuth do Supabase e volta ao destino solicitado, inclusive ao rascunho de registro. O cadastro iniciado pelo botão do Google exige o aceite na tela. O provedor autentica com os dados da conta Google. Os campos do cadastro por e-mail pertencem ao fluxo por e-mail.
- Para ativar o Google no projeto, habilite o provedor em Authentication, configure o ID e o segredo do cliente no Supabase e cadastre a URL de callback indicada pelo Supabase no cliente OAuth do Google. Na configuração de URLs do Supabase, autorize os retornos do aplicativo, incluindo /conta?modo=google&retorno=%2Fminhas e /conta?modo=google&retorno=%2Fregistrar nas origens usadas. Consulte o [guia do provedor Google](https://supabase.com/docs/guides/auth/social-login/auth-google) e o [guia de URLs de retorno](https://supabase.com/docs/guides/auth/redirect-urls).
- A implementação não requer migração nem dependências adicionais. A autenticação real pelo Google depende da configuração do provedor externo.

## Telas responsivas dos prints

| Funcionalidade confirmada | Implementação |
|---|---|
| Navegação móvel e voltar da conta | Menu com fechamento por Escape e retorno do foco. Link Voltar no login e cadastro, com destino interno preservado quando informado. |
| Ocorrências recentes | Cartões navegáveis com rolagem horizontal apenas no celular. |
| Filtros rápidos do mapa | Seleção por andamento sincronizada com o filtro existente, a lista e os marcadores. GPS opcional ordena os resultados por distância. |
| Minhas ocorrências | Filtros rápidos com contagens dos relatos da conta e cartões compactos no celular. |
| Sobre o projeto e FAQ | Indicadores calculados a partir dos relatos públicos, instruções para participar e acordeão de perguntas atualizado. |
| Registro | Mantidos o formulário responsivo, a seleção de localização, o upload de foto e a etapa de revisão. |

Foram usados a cidade, os registros, os status e as imagens do sistema. O fluxo existente permite uma foto por ocorrência. Sem dependências, migrações ou conteúdo de exemplo proveniente dos prints.

## Conexão ao Supabase do projeto

O projeto panico-urbano, referência pfllltukdzinwrdbfnlt, estava ativo e com a migração inicial aplicada. O ambiente local foi configurado em .env.local, ignorado pelo Git, com modo demonstração desativado e chave publicável obtida do projeto.

A consulta do banco confirmou seis tabelas com RLS, as três funções de registro e moderação e o bucket privado de fotos. A API pública confirmou cinco categorias e nenhuma ocorrência publicada. No Edge, a página inicial consultou o banco real, exibiu o estado vazio e restringiu o painel a usuários autorizados. Os três testes unitários e o build de produção passaram.

O provedor de e-mail está habilitado e o Google está desabilitado no Supabase. Como o banco ainda não tem perfis cadastrados, login bem-sucedido, envio de foto e moderação autenticada não foram exercitados nesta etapa. A configuração e a prévia estão locais. Nenhuma migração, cadastro de teste, alteração de dados ou publicação foi feita.
