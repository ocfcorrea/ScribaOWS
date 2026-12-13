# Visão de arquitetura inicial

## Direção

Aplicativo desktop Electron local-first, com orquestração Node.js. A interface seleciona arquivos e opções por API nativa; um processo Python local executa o reconhecimento de fala e grava resultados na pasta escolhida. A UI não recebe bytes da mídia nem caminhos absolutos: o processo principal mantém caminhos atrás de identificadores temporários.

## Protótipo atual

- Janela Electron com protocolo local `app://ui` e lista permitida de três recursos estáticos.
- Renderer sem acesso direto ao Node; `contextIsolation`, sandbox e Node integration desligada.
- Preload expõe apenas operações IPC específicas.
- Processo principal abre seletores nativos, valida a origem IPC e mantém caminhos de mídia/saída em memória.
- Renderer não possui conexão de rede; a CSP bloqueia conexões e conteúdo remoto.
- Motor local faster-whisper, modo de transcrição e TXT com timestamps estão implementados. O uso exige instalar o ambiente pelo script local.
- Modelos baixam apenas após confirmação e ficam em diretório de dados do aplicativo; não se enviam mídias.
- Sumário, limpeza por LLM, captura de slides e DOCX ainda não estão integrados.

## Pipeline atual de transcrição

1. Selecionar uma ou mais gravações pelo diálogo nativo.
2. Confirmar o modelo local na primeira utilização; pesos são armazenados no computador.
3. Escolher modelo, idioma e dispositivo (automático, NVIDIA CUDA ou CPU).
4. Node inicia o worker Python com argumentos separados, sem shell.
5. O worker processa arquivos sequencialmente, emite progresso sem texto transcrito e cria um TXT independente por entrada.
6. O modo automático tenta CUDA e recorre a CPU se o acelerador falhar.

## Pipeline planejado

1. Extrair áudio e quadros com ferramenta local.
2. Detectar mudanças de slide e eliminar capturas duplicadas por análise local.
3. Se solicitado, enviar somente texto ou quadros ao modelo de linguagem/visão que o usuário selecionar; alternativa local deve ser oferecida.
4. Montar resumo e relatório completos.
5. Gerar DOCX com capturas, timestamps, estilos de títulos e campo TOC nativo.
6. Salvar arquivos de trabalho/resultados conforme opção de retenção e limpar apenas temporários pertencentes ao job.

## Componentes

- Áudio e vídeo: FFmpeg e ferramentas compatíveis, após revisar licença e distribuição.
- ASR local: faster-whisper 1.2.1, via Python. O perfil NVIDIA usa CTranslate2, CUDA 12 e cuDNN 9; verificar a compatibilidade do runtime em cada instalação Windows.
- LLM: runtime portable `llama.cpp` (sem instalação de Ollama) e modelo Gemma 4 E2B Q4, baixados somente após confirmação e validados por SHA-256. O pacote Windows Vulkan inclui backend GPU para drivers compatíveis, além de CPU. Limpeza e resumo executam no processo local, com contexto em blocos e outputs separados.
- API remota futura: adaptador opcional para provedores compatíveis; consentimento explícito antes de transmitir transcrição, token criptografado com Electron `safeStorage`, sem fallback remoto silencioso.
- DOCX: geração de estilos e campos Word; verificar paginação com Word/LibreOffice disponível.

## Segurança

- Renderer sem Node.js direto; IPC validado.
- Sem upload de mídia. Sem chamadas de rede automáticas, exceto downloads de modelos confirmados e chamadas externas que o usuário habilite explicitamente.
- Conteúdo da UI servido por protocolo local com allowlist; nenhum servidor HTTP de rede é aberto.
- Segredos fora do repositório e preferencialmente no cofre de credenciais do sistema.
- Fila limita uso de VRAM; descarregar modelos entre fases se necessário.
- Downloads de runtime/pesos usam URLs e hashes fixos nesta fase, arquivos temporários `.part`, limite de bytes e validação de caminhos do ZIP antes de extrair. Os binários permanecem em `userData`, fora do Git.
- O servidor do LLM escuta em porta efêmera de `127.0.0.1`, recebe chave aleatória efêmera e é encerrado depois do job; a transcrição permanece no processo principal e não é passada ao renderer.
- O endpoint de health público do runtime local é usado apenas para detectar prontidão e não contém dados do usuário; requisições de geração usam a chave aleatória.

## Observação

A transcrição está implementada, mas ainda não foi executada contra uma gravação de referência nesta fase. Outras saídas continuam pendentes.
