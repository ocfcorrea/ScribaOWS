# ADR-0004 — Runtime de linguagem local portable

- **Estado:** Aceita para protótipo; requer revisão antes da distribuição.
- **Data:** 2026-12-13.

## Contexto

Os modos de transcrição limpa e resumo precisam de um modelo de linguagem. O usuário quer evitar instalação separada do Ollama e não quer que gravações sejam enviadas sem consentimento. Há computadores sem GPU dedicada e com pouca VRAM.

## Decisão

- Gerenciar o `llama.cpp` como runtime portable no diretório local do aplicativo, sem instalador de Ollama.
- Usar o pacote Windows Vulkan para incluir aceleração compatível com GPU/drivers e backend CPU, com seleção automática de camadas/uso de hardware na futura integração.
- Oferecer Gemma 4 E2B Q4 como modelo local inicial. O download é opcional, após confirmação clara de tamanho, fonte e armazenamento.
- Fixar URL, tamanho e SHA-256 dos artefatos; validar antes de extração/carregamento. Manter runtime e pesos fora do Git.
- Considerar API remota somente como opção explícita, com aviso de transmissão do texto e chave protegida por `safeStorage`/DPAPI; não recorrer a ela automaticamente.

## Consequências e limites

- Não é necessária chave de API para uso local.
- O pacote do protótipo usa release pré-lançamento fixado do `llama.cpp`; a origem/licença e atualização devem ser revisadas antes de distribuição.
- Gemma E2B Q4 ocupa aproximadamente 3,35 GB em disco. O requisito de memória de execução também inclui contexto, buffers e cache KV.
- GPU de 2 GB não comporta o modelo inteiro em VRAM; uso parcial com RAM/CPU pode funcionar, mas será mais lento e depende da RAM total e do driver. Não há garantia universal de desempenho.
- A preparação e inferência local estão integradas aos modos de limpeza/resumo; ainda exigem validação ponta a ponta com o modelo instalado e revisão humana dos resultados.
