# ADR-0001 — Processamento local como padrão

- Estado: Aceita como princípio de produto; detalhes técnicos pendentes.
- Data: 2026-12-13

## Contexto

O usuário quer processar mídia escolhida no computador sem importar ou enviar os arquivos a uma aplicação web hospedada. Também quer deixar recursos de IA avançada opcionais.

## Decisão

A aplicação será local-first. Vídeo e áudio serão lidos do disco pela aplicação local. Transcrição básica usará um modelo ASR local. Síntese/limpeza e descrição visual poderão usar modelo local ou API, com escolha e aviso explícitos.

## Consequências

- A interface deve usar seleção nativa de arquivos e pasta de saída.
- O processamento deve ser por etapas, com temporários configuráveis e limites de recursos.
- GPU NVIDIA é uma aceleração opcional, nunca requisito funcional absoluto.
- Chaves e conteúdo não serão enviados por padrão.
- O software deve explicar que ASR local também usa um modelo de IA, embora não exija API ou envio de mídia.

## Alternativas avaliadas

- Aplicação web hospedada que recebe upload: rejeitada por contrariar privacidade e uso de memória/rede.
- API de transcrição como requisito: rejeitada por custo, dependência de conexão e transferência de mídia.

## Pendências

Escolher framework desktop, backend ASR, modelo de linguagem local, formato final de distribuição e licença do produto.
