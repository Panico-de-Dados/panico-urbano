# Android e notificações do Sprint 3

O workflow **APK Android** monta um APK de depuração para instalação em um Android 7 ou superior. Depois de uma execução verde, baixe o artefato em **GitHub → Actions → APK Android → Artifacts**, extraia o ZIP e instale o arquivo `app-debug.apk`. O APK usa a assinatura de depuração.

## Build conectado

No GitHub, em **Settings → Secrets and variables → Actions**, cadastre:

| Tipo | Nome | Valor |
|---|---|---|
| Variable | `VITE_SUPABASE_URL` | URL do projeto Supabase |
| Variable | `VITE_SUPABASE_PUBLISHABLE_KEY` | Chave publicável do Supabase |
| Secret | `FIREBASE_ANDROID_CONFIG` | Conteúdo de `google-services.json` do app Android Firebase com pacote `br.senai.panicourbano` |

O workflow exige as duas variáveis e gera um APK conectado ao Supabase. Contas, perfis, permissões, ocorrências e fotos vêm do mesmo projeto usado pelo site. O Android usa preferências nativas para sessão e configurações e um arquivo privado para o rascunho. A opção de ativar avisos depende do arquivo Firebase.

Para o Google OAuth do APK, mantenha o callback do Google apontando para o Supabase e adicione `br.senai.panicourbano://auth/conta**` em **Supabase → Authentication → URL Configuration → Redirect URLs**. O app abre o login no navegador do sistema e troca o código de retorno pelo PKCE. Links de recuperação e confirmação solicitados pelo APK retornam ao aplicativo.

## Configuração do push

1. Registre o app Android no Firebase e habilite Firebase Cloud Messaging.
2. Aplique a migração `notificacoes_mobile` no Supabase conectado e publique a Edge Function `mobile-push` com `supabase functions deploy mobile-push --no-verify-jwt`. A função autentica o agendador pelo cabeçalho `x-job-secret`.
3. Configure `FIREBASE_SERVICE_ACCOUNT` como segredo da Edge Function com o JSON da conta de serviço autorizada a enviar FCM. Gere um valor aleatório forte para `MOBILE_PUSH_JOB_SECRET`, cadastre-o como segredo da Edge Function e guarde o mesmo valor no Supabase Vault como `mobile_push_job_secret`. A chave da conta de serviço fica no backend.
4. No Supabase Cron, configure um job por minuto para chamar a Edge Function. Com `pg_net` habilitado, use este comando SQL no job e substitua `PROJECT_REF` pelo identificador do projeto.

```sql
select net.http_post(
  url := 'https://PROJECT_REF.supabase.co/functions/v1/mobile-push',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-job-secret', (select decrypted_secret from vault.decrypted_secrets
                      where name = 'mobile_push_job_secret')
  ),
  body := '{}'::jsonb,
  timeout_milliseconds := 10000
);
```

## Validação em um celular

- Entre no APK conectado e abra **Avisos perto de mim** pelo menu. Escolha um raio e permita GPS e notificações. A área fica fixa na localização selecionada até você atualizá-la.
- Com o app em segundo plano, mude o status de uma ocorrência pública dentro do raio usando uma conta de equipe. Aguarde o processamento e toque no aviso. Confirme que abre o detalhe certo.
- Repita com uma ocorrência fora do raio, uma ocorrência privada e uma edição que preserve o status. Nenhuma deve gerar aviso. Desative os avisos e teste novamente.
- Tire uma foto, revise e envie. Confira o protocolo e a imagem no detalhe após a gravação no Supabase.
- Compare o mapa com GPS permitido e negado, categoria **Outros** sem especificação e as animações com a preferência de movimento reduzido ativada.
