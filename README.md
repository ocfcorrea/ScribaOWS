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
- O sumário do `.docx` usa um campo nativo do Word, com paginação atualizável ao abrir o documento.

## Modos disponíveis

1. **Transcrição:** texto reconhecido com timestamps, processado localmente.
2. **Transcrição limpa:** correção de hesitações e repetições, sem resumir o conteúdo; requer modelo de linguagem local ou API.
3. **Resumo e pautas:** síntese organizada, tópicos, perguntas e encaminhamentos; requer modelo de linguagem.
4. **Capturas da apresentação:** extração local de quadros quando a imagem muda, com arquivos JPEG e manifesto JSON com timestamps. Precisa de vídeo; não usa reconhecimento de fala nem chave de IA.
5. **Completo:** TXT original, TXT limpo, resumo Markdown, capturas e `.docx` com transcrição original intercalada com imagens, versão limpa e sumário nativo do Word. Usa reconhecimento de fala local e Gemma local ou API remota para a parte textual.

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

No assistente, selecione um ou mais arquivos diretamente no disco, escolha a pasta de saída, o resultado desejado e os recursos. A opção **Concatenar gravações** soma as durações no DOCX; desmarque para manter os horários individuais. Capturas cria uma pasta de JPEG e um manifesto JSON. Completo também cria TXT original, TXT limpo, resumo Markdown e um DOCX. Abra o DOCX no Word e atualize o campo de sumário para calcular os números de página após a paginação da máquina. O aplicativo marca o campo para atualização ao abrir.

A revisão verifica os componentes de fala, imagens/Word e IA separadamente. Se a instalação foi feita antes da inclusão dos modos visuais, execute novamente `.\scripts\setup-local.ps1` e reinicie o aplicativo. O processamento é bloqueado antes de começar caso faltem as bibliotecas de capturas/DOCX.

As capturas usam diferenças visuais locais e examinam até cerca de 120 pontos por gravação. Não há OCR nem interpretação automática dos slides: texto, fórmulas, códigos e diagramas visíveis precisam de conferência humana. O resumo é gerado a partir da transcrição de áudio; portanto, ele não descreve conteúdo que apareça apenas na tela. A transcrição original fica preservada no DOCX junto às imagens para auditoria, além da versão limpa criada por IA.

Para verificar o gerador com vídeos criados pelo próprio teste, sem mídia pessoal:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
node --check main.js
node --check src\renderer\renderer.js
```

A primeira transcrição pergunta antes de baixar o modelo escolhido. Os pesos do modelo ficam no diretório de dados local do aplicativo; o vídeo, áudio e texto não são enviados. Para NVIDIA no Windows, o perfil GPU instala cuBLAS, CUDA Runtime 12 e cuDNN 9 no ambiente isolado; o worker adiciona as DLLs apenas ao processo local. Sem CUDA compatível, selecione Automático ou CPU. O PyAV está fixado em 18.1.0 para manter compatibilidade com faster-whisper 1.2.1.

### Escolha do modelo de linguagem

Na seção **IA para limpeza e resumo**, escolha Gemma local ou API remota. O padrão é **Gemma local**: o botão **Preparar modelo local** pede confirmação e baixa o runtime portable/motor e os pesos. A alternativa remota libera o uso sem GPU dedicada, mas precisa de internet, conta/chave do provedor e envia o texto transcrito somente depois da confirmação para cada tarefa.

Esta versão aceita APIs de **OpenAI**, **Anthropic (Claude)**, **Google AI Studio (Gemini)**, **DeepSeek**, **OpenRouter**, **Groq** e **OpenCode Console API**, além de endpoint HTTPS personalizado compatível com Chat Completions, Anthropic Messages ou Gemini `generateContent`. Os modelos e IDs precisam estar habilitados na conta da pessoa. No OpenCode, o preset permite selecionar Chat Completions, Anthropic Messages ou Gemini conforme a família do modelo. Modelos gratuitos podem ser restritos ao próprio cliente OpenCode. A configuração é cifrada com a API assíncrona `safeStorage` do Electron (DPAPI no Windows) em `userData`; a interface nunca recebe a chave de volta. O endpoint personalizado rejeita HTTP, IPs literais, DNS que resolva para endereços privados e redirecionamentos. O app não garante modelos gratuitos: disponibilidade, cotas e cobranças dependem do provedor e da conta. A assinatura ChatGPT não inclui saldo da API OpenAI; o uso da API é faturado separadamente. Não há fallback automático entre local e remoto.

No OpenCode, clique em **Carregar modelos OpenCode** e escolha um modelo na lista. Isso consulta o [catálogo público de inferência](https://opencode.ai/docs/console/api/models/) após o clique, sem enviar chave, transcrição ou mídia. A escolha preenche o ID e o formato da API. Modelos gratuitos aparecem desabilitados porque a [API de inferência do OpenCode](https://opencode.ai/docs/console/api/inference/) informa que o nível gratuito de chat funciona somente no cliente OpenCode, não em aplicativos externos. A lista mostra apenas modelos de chat compatíveis com os formatos atualmente implementados; IDs de modelos habilitados na sua conta que não apareçam podem ser informados manualmente. Se a chave não tiver saldo/permissão, a configuração pode ser salva, mas o processamento remoto será recusado pelo provedor.

Para cada tarefa remota, uma caixa de diálogo informa provedor, modelo e número de gravações. O envio contém apenas segmentos de texto transcrito e instruções de síntese; nomes/caminhos dos arquivos, áudio e vídeo permanecem locais. Leia os termos/privacidade do provedor escolhido, pois retenção e uso dos dados dependem dele.

### Modelo de linguagem local

Na interface, **Preparar modelo local** pede confirmação antes de baixar o runtime Windows Vulkan do `llama.cpp` (aprox. 38 MB) e o Gemma 4 E2B Q4 (aprox. 3,35 GB). Os arquivos ficam em `%APPDATA%\Transcricao Local\runtime` e `language-models`, fora do repositório. O runtime é uma cópia portable gerenciada pelo aplicativo; não requer instalação separada de Ollama nem do CUDA Toolkit. O backend Vulkan depende de um driver compatível; em NVIDIA, a disponibilidade e velocidade dependem do driver. Com os modelos instalados, limpeza, resumo e modo Completo locais ficam disponíveis.

O instalador fixa o release `b13144` do `llama.cpp` e valida SHA-256 do pacote e dos pesos antes de usá-los. Os pesos do modelo são distribuídos pelo repositório oficial Google Gemma no Hugging Face. O download grande requer conexão e espaço em disco; não há retomada após interrupção nesta fase. A RTX 3070 de 8 GB pode acomodar o modelo Q4 com contexto conservador, mas o uso real depende da memória disponível. Em GPU de 2 GB, o runtime pode descarregar apenas parte das camadas e usar RAM/CPU, com desempenho menor; não promete execução rápida ou compatível em qualquer máquina.

Ao gerar limpeza ou resumo, o aplicativo inicia um processo local protegido por chave aleatória, ligado somente a `127.0.0.1`, e o encerra ao final do job. O processo recebe um ambiente de sistema reduzido, sem herdar variáveis arbitrárias que possam conter tokens.

O runtime Vulkan fixado neste protótipo é um build pré-lançamento do projeto `llama.cpp`; antes de distribuir o aplicativo, revisar atualização, licença/avisos de terceiros e origem dos binários. A integração remota atual limita-se aos provedores mencionados e a modelos compatíveis com chat completions. Ela requer opt-in e aviso por tarefa; opções gratuitas podem ter cotas variáveis e não são garantidas.

As novas dependências são `python-docx` 1.2.0 (MIT) e Pillow 12.3.0 (MIT-CMU). O código PyAV declara BSD-3-Clause, mas há [relato sobre FFmpeg GPL nos wheels distribuídos](https://github.com/PyAV-Org/PyAV/issues/2270); antes de empacotar ou redistribuir binários, revise as licenças efetivas dos wheels e codecs. Consulte [python-docx](https://pypi.org/project/python-docx/) e [Pillow](https://pypi.org/project/pillow/12.3.0/) para a origem e os avisos das bibliotecas.

O modelo de fala `small` já foi baixado neste computador para a pasta local de dados do aplicativo; modelos e mídia não fazem parte do Git. A transcrição cria TXT por arquivo com timestamps. Com o Gemma local instalado, os modos **Transcrição limpa**, **Resumo e pautas** e **Completo** criam TXT/Markdown correspondentes. O modo **Capturas** salva JPEG e JSON sem Gemma. O DOCX usa as saídas textuais e capturas locais. A síntese de IA precisa ser conferida contra a gravação; a seleção visual detecta mudanças de quadro, mas ainda não interpreta texto de slides, códigos ou diagramas.

## Estado do projeto

- Fase 1: documentação, estrutura Obsidian, regras de segurança e Git local.
- Fase 2: protótipo Electron da interface e seleção local de caminhos.
- Fase 3: integração do motor local faster-whisper, configuração de GPU e saída TXT.
- Fase 4: preparação opcional de runtime portable Vulkan e Gemma 4 local, com confirmação e verificação SHA-256.
- Fase 5: inferência Gemma local para transcrição limpa e resumo/pautas, processando trechos com timestamps.
- Fase 6: minimização das variáveis de ambiente herdadas pelo runtime local.
- Fase 7: instalação/verificação local do runtime portable Vulkan.
- Fase 8: configuração opcional de provedores remotos com chave protegida por safeStorage e consentimento por processamento.
- Fase 12: extração de capturas, manifesto JSON, relatório DOCX com imagens intercaladas, timestamps consolidados e sumário do Word.

Consulte [[docs/00 - Início/Índice do projeto|o índice das notas]] para navegar pela documentação.

## Segurança e privacidade

Leia [AGENTS.md](AGENTS.md) antes de alterar o repositório. Ele contém regras obrigatórias para agentes de IA, incluindo a proibição de fazer `git push`.

Não coloque gravações, transcrições reais, chaves, tokens ou dados pessoais no Git. Consulte [`.gitignore`](.gitignore).

O Gemma local não precisa de token. As chaves remotas são opcionais e cifradas pelo `safeStorage` assíncrono do Electron; no Windows, DPAPI as protege de outros usuários da máquina, não de outros processos executados como a mesma conta. Nenhuma chave é enviada ao renderer depois de salva; `.env` não é usado como cofre.

O worker de transcrição foi verificado com fala sintética em português na RTX 3070. A qualidade em gravações reais ainda requer avaliação.

## Licença

Ainda não definida. Não redistribua o projeto até a licença ser escolhida e registrada.

## Fluxo guiado da interface

O aplicativo conduz a pessoa por quatro etapas: gravações e destino, tipo de resultado, recursos locais/remotos e revisão antes de iniciar. A linha do tempo superior permite voltar a qualquer etapa. A revisão enumera os bloqueios para iniciar; em particular, Gemma é separado do motor de fala Whisper, necessário para transcrever áudio/vídeo. Se o Whisper não estiver pronto, a tela aponta o comando de instalação e a reinicialização necessária.

Os cinco modos estão disponíveis. Em Capturas, a etapa Recursos dispensa Whisper e Gemma. Em Completo, a revisão exige fala local e Gemma ou API remota; a caixa de confirmação remota informa que apenas texto transcrito será transmitido. Quando o Gemma já estiver instalado, o botão passa a se chamar “Verificar novamente” e atualiza o estado do modelo/runtime.
### Tempo e dispositivo durante o processamento

O progresso mostra tempo decorrido e uma estimativa baseada no avanço medido: percentual da gravação atual durante o reconhecimento de fala e número de chamadas concluídas durante a análise. Antes de haver progresso suficiente, a tela informa que está calculando; a estimativa pode mudar entre arquivos e trechos. A revisão informa o dispositivo planejado. Durante a execução, as etiquetas mostram se a fala usa CUDA/CPU e quantas camadas do Gemma o runtime carregou efetivamente na GPU; quando não é possível confirmar, o aplicativo informa isso explicitamente.

Para o Gemma 4 local, a requisição desativa o modo de raciocínio, pois o runtime pode consumir o limite de geração em `reasoning_content` e devolver `content` vazio. O texto de raciocínio não é tratado como resposta final. O progresso da transcrição não marca o trabalho inteiro como concluído enquanto limpeza/resumo estiver em andamento.
