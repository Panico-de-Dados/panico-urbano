# UX e navegação

```mermaid
flowchart TD
 I[Início] --> M[Mapa / busca / filtros]
 M --> D[Detalhe / histórico]
 I --> R[Registro: foto, dados e pino]
 R --> V[Revisão]
 V --> A{Autenticado?}
 A -->|Não| L[Login / cadastro / recuperação]
 L --> R
 A -->|Sim| C[Protocolo / confirmação]
 C --> D
 U[Minhas ocorrências] --> D
 E[Painel equipe] --> T[Triagem]
 T --> P[Publicar ou recusar / andamento]
 P --> D
 I --> S[Sobre / perguntas]
```

Rascunho persistido a cada mudança, com UUID mantido. Autenticação retoma preenchimento e pede revisão. GPS mostra dispositivo/precisão sem presumir o problema. Clique/toque, arraste e Marcar centro do mapa são alternativas. GPS negado não bloqueia registro.

Barra lateral escura, vermelho nas ações, superfícies claras e fotografia ilustrativa identificada como São Paulo. Atuação em Sorocaba. Cartões/mapa lado a lado no desktop; empilhados no celular. Menu móvel rotulado, fechamento por sobreposição, link de salto, foco visível, estados por texto e cor, tema salvo localmente e CSS para redução de movimento.

Busca por título/bairro/protocolo. Lista e mapa usam o mesmo filtro; seleção centraliza/destaca pino, popup abre detalhes. Indicadores/gráficos administrativos usam a mesma lista filtrada por data, categoria, bairro, moderação e andamento. Contadores públicos usam apenas publicados.

Estados de carregamento, vazio, erro, revisão e confirmação. Bloqueio de envio e chave idempotente; fotos verificadas e reduzidas até 1600 px. Não existe promessa de reparo municipal.

Wireframes: wireframes/*.svg e *.png. Capturas reais desktop/celular: screenshots. Testes móveis são emulação, não hardware. Não houve pesquisa com participantes; leitor de tela em aparelho físico e avaliação de contraste/usabilidade com usuários permanecem para validação acadêmica.
