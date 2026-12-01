# Publicação — resultado da execução

Código entregue: https://github.com/Panico-de-Dados/panico-urbano
Commit da aplicação: c11714a (build local aprovado).

A nova versão NÃO teve publicação confirmada. Não trate o domínio existente como esta implementação.

Tentativas na Vercel:
- Integração Git: HTTP 429, limite temporário da API GitHub.
- Envio direto: deployment dpl_EkVfanrxss4wPA6AfpxDQKwLZPcM terminou ERROR, ENOENT, npm run build saiu com código 1. Os logs detalhados não puderam ser recuperados porque o conector Vercel deixou de estar disponível.
- Preview: parâmetro target=preview rejeitado pela API; não criou uma demonstração. Ao retomar pela API, omita target para Preview.
- CLI Vercel e autenticação local não estavam disponíveis.

Configuração já preparada no projeto panico-urbano, equipe team_epRRNqOpPVZV3RL1ym9nh9mZ:
- Production: VITE_DEMO_MODE=false, URL Supabase e chave publicável.
- Preview: VITE_DEMO_MODE=true.
- vercel.json: Vite, saída dist, rewrite SPA.

Para concluir: reconecte Vercel, publique pelo repositório acima e confira os logs. Se enviar arquivos diretamente a partir do Windows, normalize todos os caminhos para barras /. Valide HTTPS, rota direta de detalhe e geolocalização depois do estado READY. Esses testes HTTPS permanecem pendentes.

Demonstração local: npm run dev:demo.
Aplicação conectada local: npm run dev (arquivo .env configurado neste workspace).

Auth: confira Site URL, Redirect URLs e SMTP no Supabase. O administrador matheus.n.souza10@aluno.br precisa se cadastrar e confirmar o e-mail antes da promoção documentada no README. Nenhuma promoção automática foi instalada.
