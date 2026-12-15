# ADR-0006 — Vulkan e fallback de CPU para fala

- Estado: aceita para ampliar a compatibilidade do modo Automático.
- Data: 2026-12-15

## Contexto

A configuração existente usava faster-whisper/CTranslate2 para CPU ou NVIDIA CUDA. Computadores sem NVIDIA, inclusive GPUs AMD/Intel e PCs sem GPU dedicada, não tinham uma rota uniforme para transcrição empacotada. O runtime Vulkan do Gemma já não era suficiente: o motor de fala precisa de seu próprio backend e precisa continuar funcionando na CPU.

## Decisão

- Manter faster-whisper/CTranslate2 quando CUDA NVIDIA estiver pronta.
- Incluir no instalador o whisper.cpp v1.9.6, fixado numa revisão oficial, compilado com Vulkan e CPU x64 genérica.
- Em Automático sem CUDA, usar whisper.cpp; o driver Vulkan pode disponibilizar GPU NVIDIA, AMD ou Intel. Se Vulkan não iniciar ou falhar durante a transcrição, repetir pela CPU.
- Em Somente processador, usar a rota CPU existente; não consultar CUDA nem exigir GPU. A opção explícita NVIDIA continua exigindo CUDA.
- Baixar os modelos GGML sob consentimento, para armazenamento local, validar tamanho e SHA-256 e não enviar gravações à rede.
- Remover temporários da conversão de áudio dentro de uma pasta identificada por UUID sob o diretório temporário do sistema. Encerrar também os subprocessos filhos quando a pessoa interromper.

## Consequências e limites

- Um driver Vulkan compatível pode acelerar NVIDIA, AMD ou Intel; o suporte depende de sistema operacional, driver, dispositivo exposto e memória disponível. GPU reconhecida pelo Windows não significa necessariamente que Vulkan irá usá-la.
- Sem dispositivo Vulkan utilizável, a CPU continua sendo a alternativa. Modelos grandes podem consumir muita RAM e levar várias vezes mais que a duração da gravação. A possibilidade de execução não implica desempenho garantido em qualquer computador.
- O build requer Visual Studio Build Tools C++, CMake, Ninja e Vulkan SDK; esses itens são ferramentas de desenvolvimento e não são requisitos do usuário final.
- Códigos, pesos de fala, loader Vulkan, CRT MSVC e dependências PyAV/FFmpeg têm licenças distintas. O inventário de licenças precisa ser revisado antes de distribuição pública.
- Suporte a modelos leves deve ser validado em computadores de teste representativos antes de anunciar homologação para todos os fabricantes.

## Referências

- [whisper.cpp — backend Vulkan](https://github.com/ggml-org/whisper.cpp)
- [CTranslate2 — suporte de hardware](https://opennmt.net/CTranslate2/hardware_support.html)
