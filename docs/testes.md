# Testes — 01/12/2026

Windows, Node 22.16.0, Vite 8.4.0, Edge/Playwright. Desktop 1440×1000 e viewport móvel 390×844. **Viewport móvel não é teste em telefone físico.**

| Caso                                       | Esperado                            | Observado                                       |
| ------------------------------------------ | ----------------------------------- | ----------------------------------------------- |
| Campos vazios/curtos                       | Bloquear revisão                    | Passou unitário e navegador                     |
| Pino ausente/NaN/fora limites              | Rejeitar                            | JS passou; latitude 91 rejeitada no banco       |
| MIME inválido / foto >5 MB                 | Rejeitar                            | Unitário passou; TXT rejeitado na UI            |
| GPS negado                                 | Mensagem e alternativa manual       | Passou; negativa simulada                       |
| GPS permitido                              | Posição/precisão sem confirmar pino | Passou; coordenadas simuladas, 20 m             |
| Login durante registro                     | Preservar rascunho/foto/pino        | Passou desktop e móvel                          |
| Falha de envio / retry                     | Preservar e enviar depois           | Passou, falha deliberada no demo                |
| Idempotência                               | Sem duplicata                       | RPC real repetida: mesmo protocolo/evento único |
| Revisão → envio → detalhe → reload         | Coordenadas iguais                  | Passou demo                                     |
| Google Maps                                | Mesmas coordenadas                  | Passou                                          |
| Triagem/publicação                         | Equipe atualiza histórico           | Passou demo e API real                          |
| Filtro vazio / limpar                      | Vazio e restauração                 | Passou                                          |
| Rota direta / reload                       | Detalhe acessível                   | Passou local                                    |
| Nota interna na UI cidadão                 | Ausente                             | Passou                                          |
| Tiles OSM                                  | Carregados / atribuição             | 9 tiles HTTP 200 em inspeção                    |
| Visitante/outro cidadão, pendente          | Não ler relato/foto                 | Passou API real                                 |
| Cidadão modera/promove papel/update direto | Negado                              | Passou API real                                 |
| Foto publicada                             | URL assinada acessível              | Passou API real                                 |
| Substituir foto submetida                  | Negado                              | Passou API real                                 |
| Nota >2000 ao atualizar                    | Rollback integral                   | Passou; andamento não mudou                     |
| Motivo recusa                              | Só autor/equipe                     | Passou API real                                 |
| Security Advisor                           | Sem alertas                         | Nenhum alerta retornado                         |

3 testes de domínio e 6 testes E2E passaram. Evidências: tests/supabase-results.json; integração do navegador conectada gera tests/connected-browser.json quando concluída. Roteiros reproduzíveis em ../tests. Capturas em screenshots.

Correções: marcação do filtro de datas, codificação UTF-8, seletor do roteiro de moderação e tolerância à animação GPS. As falhas iniciais foram corrigidas antes da repetição. O teste conectado passou a esperar o texto da linha do tempo, não a prévia do textarea, antes de trocar de sessão.

Pendentes externos: GPS em dispositivo físico; entrega de confirmação/recuperação em caixa postal; Site URL/redirects/SMTP no Dashboard; avaliação com leitores de tela/usuários. HTTPS e publicação constam em deploy.md. Não foram enviadas mensagens para a conta administrativa informada.

## Navegador conectado

PASS: login real, upload privado, criação e protocolo, reload com coordenadas exatas, troca para equipe, publicação e resolução, retorno do cidadão com histórico persistido. Evidência: tests/connected-browser.json. Capturas: supabase-conectado-desktop.png e supabase-conectado-mobile.png.
