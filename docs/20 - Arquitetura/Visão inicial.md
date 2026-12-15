# Visão de arquitetura inicial

## Direção

Aplicativo desktop Electron local-first, com orquestração Node.js. A interface seleciona arquivos e opções por API nativa; um processo Python local executa o reconhecimento de fala e grava resultados na pasta escolhida. A UI não recebe bytes da mídia nem caminhos absolutos: o processo principal mantém caminhos atrás de identificadores temporários.

## Protótipo atual

- Janela Electron com protocolo local `app://ui` e lista permitida de cinco recursos estáticos (a imagem de apoio Pix é disponibilizada apenas fora do pacote Microsoft Store).
- Renderer sem acesso direto ao Node; `contextIsolation`, sandbox e Node integration desligada.
- Preload expõe apenas operações IPC específicas.
- Processo principal abre seletores nativos, valida a origem IPC e mantém caminhos de mídia/saída em memória.
- Renderer não possui conexão de rede; a CSP bloqueia conexões e conteúdo remoto.
- Motor local faster-whisper, modo de transcrição e TXT com timestamps estão implementados. O uso exige instalar o ambiente pelo script local.
- Modelos baixam apenas após confirmação e ficam em diretório de dados do aplicativo; não se enviam mídias.
- Transcrição limpa e resumo/pautas rodam com Gemma local ou API remota configurada; consentimento obrigatório por job remoto. Capturas e DOCX completo usam PyAV/Pillow e RapidOCR local para extrair texto das imagens; OCR pode errar e não compreende diagramas.

## Pipeline atual de transcrição

1. Selecionar uma ou mais gravações pelo diálogo nativo.
2. Confirmar o modelo local na primeira utilização; pesos são armazenados no computador.
3. Escolher modelo, idioma e dispositivo (automático, NVIDIA CUDA ou CPU). Automático usa CUDA NVIDIA quando disponível; sem CUDA, seleciona o backend whisper.cpp com Vulkan, que pode acelerar NVIDIA/AMD/Intel compatíveis e tem backend CPU genérico embutido.
4. Node inicia o worker Python com argumentos separados, sem shell.
5. O worker processa arquivos sequencialmente, emite progresso sem texto transcrito e cria um TXT independente por entrada.
6. O modo automático tenta CUDA e, quando não disponível, Vulkan; se Vulkan não iniciar ou falhar durante o trabalho, repete pela CPU. A seleção CPU evita a sondagem de CUDA.

## Pipeline atual de limpeza/resumo

1. O modo limpo ou resumo começa pela transcrição local do áudio.
2. O usuário escolhe Gemma local ou API remota previamente configurada.
3. No modo local, o Python encerra para liberar VRAM; Node inicia `llama-server` em loopback e envia trechos de texto via API local.
4. No modo remoto, um diálogo nativo pede autorização por tarefa; Node envia apenas os trechos de texto e prompts ao provedor HTTPS configurado.
5. A análise é gravada em TXT/Markdown na pasta de saída. Transcrição e caminhos não passam pelo renderer.

## Pipeline atual — captura e documento completo

1. O worker visual amostra o vídeo localmente, compara quadros e salva JPEG com timestamps e manifesto JSON.
2. No modo Completo, a transcrição e a análise textual são produzidas primeiro; o worker de relatório lê os resultados da pasta local.
3. O DOCX inclui ata textual, transcrição original intercalada com capturas, versão limpa, estilos de títulos e campo de sumário nativo do Word.
4. As capturas não passam por OCR nem por modelo de visão. O relatório não afirma conteúdo que apareça apenas na tela.

## Componentes

- Áudio e vídeo: FFmpeg e ferramentas compatíveis, após revisar licença e distribuição.
- ASR local: faster-whisper 1.2.1 com CTranslate2 para CUDA NVIDIA quando disponível; fallback/alternativa whisper.cpp v1.9.6, compilado para Vulkan e CPU x64 genérica. Vulkan usa o driver do fabricante e pode expor NVIDIA, AMD ou Intel. Sem GPU compatível, o backend CPU continua disponível; modelos ficam fora do pacote e são baixados após confirmação. Ver inventário para licenças separadas de código, pesos e runtimes.
- LLM: runtime portable `llama.cpp` (sem instalação de Ollama) e modelo Gemma 4 E2B Q4, baixados somente após confirmação e validados por SHA-256. O pacote Windows Vulkan inclui backend GPU para drivers compatíveis, além de CPU. Limpeza e resumo executam no processo local, com contexto em blocos e outputs separados.
- API remota opcional: presets OpenAI, Anthropic, Gemini, DeepSeek, OpenRouter, Groq e OpenCode, mais endpoint customizado seguro; protocolo compatível selecionável, consentimento por tarefa, chave cifrada com Electron `safeStorage`, sem fallback remoto silencioso.
- DOCX: geração de estilos e campos Word; verificar paginação com Word/LibreOffice disponível.

## Diretório de dados do ScribaOWS

O nome apresentado ao usuário é **ScribaOWS**. Instalações novas usam `%APPDATA%\ScribaOWS` para modelos, runtime e configuração cifrada da API. Se já existir `%APPDATA%\Transcricao Local`, o processo principal mantém esse diretório como `userData` para não perder downloads e credenciais da instalação anterior. A pasta escolhida é externa ao repositório.

## Segurança

- Renderer sem Node.js direto; IPC validado.
- Sem upload de mídia. Sem chamadas de rede automáticas, exceto downloads de modelos confirmados e chamadas externas que o usuário habilite explicitamente.
- Conteúdo da UI servido por protocolo local com allowlist; nenhum servidor HTTP de rede é aberto.
- Segredos fora do repositório e preferencialmente no cofre de credenciais do sistema.
- Fila limita uso de VRAM; descarregar modelos entre fases se necessário.
- Downloads de runtime/pesos usam URLs e hashes fixos nesta fase, arquivos temporários `.part`, limite de bytes e validação de caminhos do ZIP antes de extrair. Os binários permanecem em `userData`, fora do Git.
- O servidor do LLM escuta em porta efêmera de `127.0.0.1`, recebe chave aleatória efêmera e é encerrado depois do job; a transcrição permanece no processo principal e não é passada ao renderer.
- O endpoint de health público do runtime local é usado apenas para detectar prontidão e não contém dados do usuário; requisições de geração usam a chave aleatória.
- Renderer envia a configuração da API por IPC validado; main cifra credencial/configuração com safeStorage e guarda bytes cifrados em `userData`. A chave descriptografada existe apenas em memória no main durante a chamada.
- Chamadas externas usam presets HTTPS ou endpoint customizado validado contra DNS privado/IP local; redirecionamentos são recusados e nenhum pedido é feito até o usuário escolher remoto e confirmar o job.

## Observação

Transcrição limpa, resumo e API remota ainda precisam de validação funcional com um modelo/conta configurados. Capturas e DOCX completo estão conectados: um worker PyAV/Pillow amostra pontos do vídeo, usa RapidOCR local nos JPEG e monta o DOCX com python-docx. O sumário usa um campo nativo do Word e deve ser atualizado ao abrir. O OCR extrai texto de imagens capturadas, mas não compreende diagramas; mudanças entre pontos de amostragem podem ser perdidas. Testes sintéticos verificam OCR, imagens intercaladas, campos Word, timestamps consolidados e sanitização XML. O CI executa verificações em Windows e auditoria de dependências.

## Hardware e limites medidos

O worker de fala sonda CUDA via CTranslate2 sem depender de `nvidia-smi` para decidir se tenta NVIDIA. O modo Vulkan incluído pode usar dispositivos AMD/Intel compatíveis com o driver instalado e recorre à CPU se não funcionar. A VRAM Vulkan não é medida nesta versão; recomendações para esses dispositivos usam RAM disponível, sem presumir capacidade da placa. Consulte `SECURITY.md` para reporte de vulnerabilidades e o checklist de distribuição para as validações de Windows/Store ainda manuais.

## Presets remotos de IA (atualização 2026-12-13)

A integração oferece OpenAI Chat Completions, Anthropic Messages, Google Gemini `generateContent`, DeepSeek, OpenRouter, Groq e OpenCode Console API. O preset OpenCode permite escolher Chat Completions, Anthropic Messages ou Gemini conforme a família de API do modelo. A URL customizada exige HTTPS, DNS público, porta padrão e recusa redirecionamentos; a resolução é validada e fixada à conexão para reduzir SSRF/DNS rebinding. A confirmação mostra o host de destino.
