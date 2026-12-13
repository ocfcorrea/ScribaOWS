# ADR-0003 — faster-whisper como primeiro motor local

- Estado: Aceita para a primeira integração; reavaliar após validar desempenho/qualidade.
- Data: 2026-12-13

## Contexto

Precisamos de transcrição offline com timestamps, execução local em Windows, opção CPU e aceleração NVIDIA. A pessoa quer processar arquivos longos sem transferir mídia.

## Decisão

Usar faster-whisper 1.2.1 via worker Python chamado pelo processo Electron. O worker processa as gravações sequencialmente, mantém timestamps por arquivo e grava um TXT independente para cada gravação. A configuração `Automático` tenta CUDA e pode recorrer à CPU; CUDA explícito exige componentes locais compatíveis.

## Primeiro uso

Os pesos ainda não ficam empacotados no repositório. Na primeira transcrição de cada modelo, o app pede confirmação antes de baixá-los do Hugging Face para o diretório de dados local do aplicativo. O conteúdo dos arquivos selecionados não é enviado.

## Consequências

- A instalação de desenvolvimento precisa de Python e dependências fixadas em `requirements.txt` ou `requirements-gpu.txt`.
- GPU no Windows precisa de CUDA 12/cuDNN 9 e runtime/driver compatíveis; o driver, por si só, não garante que a biblioteca esteja instalada.
- A configuração GPU é opcional; CPU permanece alternativa.
- A licença do código-fonte do faster-whisper e a licença/condições dos pesos devem ser documentadas separadamente antes da distribuição.
- Qualidade, consumo de VRAM e fallback precisam ser validados em arquivos de teste não sensíveis antes de habilitar outros formatos de saída.

## Referência técnica

O README do faster-whisper descreve os requisitos de GPU como cuBLAS CUDA 12 e cuDNN 9 e publica resultados de benchmark em NVIDIA RTX 3070 Ti 8 GB: https://github.com/SYSTRAN/faster-whisper.
