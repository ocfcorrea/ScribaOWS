# Transcrição Local

Aplicativo desktop local-first para transformar gravações de aulas e reuniões em transcrições, relatórios e documentos Word com capturas de tela sincronizadas.

## Princípios do projeto

- Vídeos e áudios permanecem no computador do usuário; não há upload para um servidor web.
- O usuário escolhe arquivos e pasta de saída pelo seletor nativo do sistema.
- Transcrição básica usa reconhecimento de fala local e não precisa de chave de API.
- Recursos de linguagem avançados podem usar um modelo local ou, se a pessoa optar, um provedor de IA configurado por ela.
- GPU NVIDIA é opcional; processamento em CPU deve continuar disponível.
- Recursos de linguagem podem usar um runtime `llama.cpp` gerenciado pelo próprio aplicativo e o modelo Gemma local, sem instalar Ollama.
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

### Modelo de linguagem local (preparação experimental)

Na interface, **Preparar modelo local** pede confirmação antes de baixar o runtime Windows Vulkan do `llama.cpp` (aprox. 38 MB) e o Gemma 4 E2B Q4 (aprox. 3,35 GB). Os arquivos ficam em `%APPDATA%\Transcricao Local\runtime` e `language-models`, fora do repositório. O runtime é uma cópia portable gerenciada pelo aplicativo; não requer instalação separada de Ollama nem do CUDA Toolkit. O backend Vulkan depende de um driver compatível; em NVIDIA, a disponibilidade e velocidade dependem do driver. Com os modelos instalados, limpeza e resumo locais ficam disponíveis; capturas e DOCX ainda estão em desenvolvimento.

O instalador fixa o release `b13144` do `llama.cpp` e valida SHA-256 do pacote e dos pesos antes de usá-los. Os pesos do modelo são distribuídos pelo repositório oficial Google Gemma no Hugging Face. O download grande requer conexão e espaço em disco; não há retomada após interrupção nesta fase. A RTX 3070 de 8 GB pode acomodar o modelo Q4 com contexto conservador, mas o uso real depende da memória disponível. Em GPU de 2 GB, o runtime pode descarregar apenas parte das camadas e usar RAM/CPU, com desempenho menor; não promete execução rápida ou compatível em qualquer máquina.

Ao gerar limpeza ou resumo, o aplicativo inicia um processo local protegido por chave aleatória, ligado somente a `127.0.0.1`, e o encerra ao final do job. O processo recebe um ambiente de sistema reduzido, sem herdar variáveis arbitrárias que possam conter tokens.

O runtime Vulkan fixado neste protótipo é um build pré-lançamento do projeto `llama.cpp`; antes de distribuir o aplicativo, revisar atualização, licença/avisos de terceiros e origem dos binários. Não use gravações sensíveis com qualquer API remota sem consentir explicitamente com o envio do texto/transcrição. Groq e modelos gratuitos via OpenRouter são candidatos a uma integração remota futura, com cotas que variam; essa opção não está habilitada nesta versão.

O modelo de fala `small` já foi baixado neste computador para a pasta local de dados do aplicativo; modelos e mídia não fazem parte do Git. A transcrição cria TXT por arquivo com timestamps. Com o Gemma local instalado, os modos **Transcrição limpa** e **Resumo e pautas** também executam localmente e criam TXT/Markdown correspondentes. Capturas da apresentação e DOCX completo ainda não estão implementados. A integração do LLM ainda precisa de validação ponta a ponta com o modelo baixado; não processe conteúdo sensível sem revisar as saídas geradas automaticamente.

## Estado do projeto

- Fase 1: documentação, estrutura Obsidian, regras de segurança e Git local.
- Fase 2: protótipo Electron da interface e seleção local de caminhos.
- Fase 3: integração do motor local faster-whisper, configuração de GPU e saída TXT.
- Fase 4: preparação opcional de runtime portable Vulkan e Gemma 4 local, com confirmação e verificação SHA-256.
- Fase 5: inferência Gemma local para transcrição limpa e resumo/pautas, processando trechos com timestamps; API remota, capturas e DOCX continuam pendentes.

Consulte [[docs/00 - Início/Índice do projeto|o índice das notas]] para navegar pela documentação.

## Segurança e privacidade

Leia [AGENTS.md](AGENTS.md) antes de alterar o repositório. Ele contém regras obrigatórias para agentes de IA, incluindo a proibição de fazer `git push`.

Não coloque gravações, transcrições reais, chaves, tokens ou dados pessoais no Git. Consulte [`.gitignore`](.gitignore).

Tokens de provedores ainda não são solicitados nesta versão. O modelo local não precisa de token. Uma futura API remota deve ser opt-in, declarar o envio de transcrição/texto e usar armazenamento seguro do Windows via Electron; .env não será usado como cofre, pois armazena texto puro.

O worker de transcrição foi verificado com fala sintética em português na RTX 3070. A qualidade em gravações reais ainda requer avaliação.

## Licença

Ainda não definida. Não redistribua o projeto até a licença ser escolhida e registrada.
