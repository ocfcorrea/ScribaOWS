# Visão de arquitetura inicial

## Direção proposta

Aplicativo desktop Electron local-first, com orquestração Node.js. A interface do Electron seleciona arquivos e opções por API nativa; um processo local controlado pelo aplicativo executa o pipeline e grava os resultados na pasta escolhida. A UI não recebe bytes da mídia nem caminhos absolutos: o processo principal mantém caminhos atrás de identificadores temporários.

## Protótipo atual

- Janela Electron com protocolo local `app://ui` e lista permitida de três recursos estáticos.
- Renderer sem acesso direto ao Node; `contextIsolation`, sandbox e Node integration desligada.
- Preload expõe apenas operações IPC específicas.
- Processo principal abre seletores nativos, valida a origem IPC e mantém caminhos de mídia/saída em memória.
- Renderer não possui conexão de rede; a CSP bloqueia conexões e conteúdo remoto.
- Mecanismo de transcrição ainda não está integrado; o botão de processamento permanece desabilitado.

## Pipeline conceitual

1. Validar caminhos, formatos, espaço disponível e dependências.
2. Extrair áudio e quadros com ferramenta local.
3. Transcrever com modelo ASR local, usando CUDA quando habilitado e disponível; permitir CPU como fallback.
4. Detectar mudanças de slide e eliminar capturas duplicadas usando análise local.
5. Se solicitado, enviar somente o texto ou quadros necessários ao modelo de linguagem escolhido; alternativa local deve ser oferecida.
6. Montar TXT/MD e, no modo completo, DOCX com capturas, timestamps, estilos de títulos e campo TOC nativo.
7. Salvar arquivos de trabalho e resultados conforme as opções de retenção; limpar somente temporários pertencentes ao job.

## Componentes a avaliar

- Áudio/vídeo: FFmpeg e ferramentas compatíveis, após revisar licença e distribuição.
- ASR local e GPU: Whisper/faster-whisper ou whisper.cpp; verificar compatibilidade CUDA no Windows e licença dos modelos.
- LLM: integração opcional com servidor local compatível (por exemplo, Ollama) e provedores por API em adaptadores separados.
- DOCX: geração de estilos e campos Word; verificar paginação com Word/LibreOffice disponível.

## Segurança de arquitetura

- Renderer sem Node.js direto; IPC estritamente validado.
- Sem upload de mídia. Sem chamadas de rede automáticas, exceto downloads de modelos e chamadas explicitamente habilitadas pelo usuário.
- Conteúdo da interface servido por protocolo local com allowlist; nenhum servidor HTTP de rede é aberto.
- Segredos fora do repositório e preferencialmente no cofre de credenciais do sistema.
- Fila com uso limitado de VRAM; descarregar modelos entre fases se necessário.

## Observação

A UI atual é um protótipo; não transcreve mídia. Dependências e decisões finais do pipeline ficam pendentes de protótipos e verificação de licenças.
