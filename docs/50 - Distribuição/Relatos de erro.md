# Relatos de erro

Quando um processamento falha, a pessoa pode escolher **Preparar relato de erro**. O ScribaOWS monta o resumo técnico no computador, copia o texto para a área de transferência e abre o formulário de Issues do GitHub no navegador. A pessoa revisa, cola no formulário e decide se envia.

O aplicativo não envia telemetria nem publica uma Issue automaticamente. O relato preparado contém a versão do ScribaOWS, a versão e arquitetura do Windows, o modo e as opções selecionadas, a GPU identificada, a etapa e uma mensagem de erro limitada e sanitizada. O aplicativo tenta remover caminhos locais, nomes comuns de mídia e arquivos de saída, endereços de e-mail e formatos conhecidos de chaves. Gravações, transcrições, capturas e logs completos não são anexados.

Esse fluxo também funciona na versão AppX da Microsoft Store: ela abre o navegador padrão do Windows. É necessário ter internet e uma conta GitHub para enviar a Issue. Issues do repositório são públicas, por isso a tela do aplicativo pede que a pessoa revise o conteúdo antes de colar e enviar.

## Limites e privacidade

- Se o GitHub, o repositório ou o formulário estiver indisponível, o texto continua na área de transferência para envio posterior.
- A sanitização pode não reconhecer todo dado inesperado em uma mensagem de erro. A revisão manual é obrigatória antes do envio.
- O formulário de Issue só estará disponível depois que o responsável publicar o modelo `.github/ISSUE_TEMPLATE/bug_report.yml` no repositório.
- Não adicionar Sentry, analytics, envio automático ou uploads de logs sem decisão explícita do responsável e uma nova revisão de privacidade.
