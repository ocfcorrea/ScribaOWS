# Transcrição Local

Aplicativo desktop local-first para transformar gravações de aulas e reuniões em transcrições, relatórios e documentos Word com capturas de tela sincronizadas.

## Princípios do projeto

- Vídeos e áudios permanecem no computador do usuário; não há upload para um servidor web.
- O usuário escolhe arquivos e pasta de saída pelo seletor nativo do sistema.
- Transcrição básica usa reconhecimento de fala local e não precisa de chave de API.
- Recursos de linguagem avançados podem usar um modelo local ou, se a pessoa optar, um provedor de IA configurado por ela.
- GPU NVIDIA é opcional; processamento em CPU deve continuar disponível.
- Dados temporários, modelos e resultados ficam fora do controle de versão.
- O sumário do `.docx` será um campo nativo do Word, com paginação atualizável.

## Modos planejados

1. **Transcrição:** texto reconhecido com timestamps, processado localmente.
2. **Transcrição limpa:** correção de hesitações e repetições, sem resumir o conteúdo; requer modelo de linguagem local ou API.
3. **Resumo e pautas:** síntese organizada, tópicos, perguntas e encaminhamentos; requer modelo de linguagem.
4. **Capturas da apresentação:** extração local de quadros relevantes; descrever o conteúdo visual com IA será opcional.
5. **Completo:** relatório, transcrição com timestamps, capturas intercaladas e `.docx` com sumário automático do Word.

## Desenvolvimento local

Requer Node.js 24+ e Python 3.12+ no Windows. Instale o aplicativo e o motor local:

```powershell
npm install
.\scripts\setup-local.ps1
npm start
```

Para instalar também as bibliotecas CUDA/cuDNN e permitir o uso da GPU NVIDIA:

```powershell
.\scripts\setup-local.ps1 -EnableNvidia
```

A primeira transcrição pergunta antes de baixar o modelo escolhido. Os pesos do modelo ficam no diretório de dados local do aplicativo; o vídeo, áudio e texto não são enviados. Para NVIDIA no Windows, o perfil GPU instala cuBLAS, CUDA Runtime 12 e cuDNN 9 no ambiente isolado; o worker adiciona as DLLs apenas ao processo local. Sem CUDA compatível, selecione Automático ou CPU. O PyAV está fixado em 18.1.0 para manter compatibilidade com faster-whisper 1.2.1.

O modelo `small` já foi baixado neste computador para a pasta local de dados do aplicativo; modelos e mídia não fazem parte do Git. A implementação atual executa transcrição separada para cada arquivo selecionado e grava TXT com timestamps na pasta escolhida. O protótipo ainda não gera resumos, capturas nem DOCX; o botão de processamento fica desabilitado quando esses modos estão selecionados. O worker foi verificado com fala sintética em português na RTX 3070; a qualidade em gravações reais ainda precisa de avaliação.

## Estado do projeto

- Fase 1: documentação, estrutura Obsidian, regras de segurança e Git local.
- Fase 2: protótipo Electron da interface e seleção local de caminhos.
- Fase 3: integração do motor local faster-whisper, configuração de GPU e saída TXT em desenvolvimento.

Consulte [[docs/00 - Início/Índice do projeto|o índice das notas]] para navegar pela documentação.

## Segurança e privacidade

Leia [AGENTS.md](AGENTS.md) antes de alterar o repositório. Ele contém regras obrigatórias para agentes de IA, incluindo a proibição de fazer `git push`.

Não coloque gravações, transcrições reais, chaves, tokens ou dados pessoais no Git. Consulte [`.gitignore`](.gitignore).

Tokens de provedores ainda não são solicitados nesta versão. Quando a integração de linguagem for implementada, o armazenamento será criptografado com o mecanismo seguro do Windows via Electron; .env não será usado como cofre, pois armazena texto puro.

O worker de transcrição foi verificado com fala sintética em português na RTX 3070. A qualidade em gravações reais ainda requer avaliação.

## Licença

Ainda não definida. Não redistribua o projeto até a licença ser escolhida e registrada.
