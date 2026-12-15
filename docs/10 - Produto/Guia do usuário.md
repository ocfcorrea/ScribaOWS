# Guia do usuário

Este guia explica o que o ScribaOWS produz, como preparar uma gravação e como escolher entre processamento local e API remota. Para conhecer a arquitetura, os controles de segurança ou a geração de instaladores, consulte os documentos relacionados no final.

## 1. O que você precisa

O ScribaOWS é um aplicativo desktop para Windows x64. Em um instalador empacotado, Node.js e Python não precisam estar instalados separadamente. O repositório ainda não oferece uma release pública do instalador; o uso pelo código-fonte requer Node.js 24+, Python 3.12+, PowerShell e conexão à internet para preparar o ambiente.

Reconhecimento de fala, captura de quadros, OCR e montagem de DOCX podem ser executados localmente. Modelos de fala e o Gemma local não vêm incluídos no instalador: são baixados na primeira utilização, após autorização, e ocupam espaço em disco. Uma API remota requer internet, uma chave válida e pode ter cobrança.

## 2. Preparar uma gravação

1. Abra o ScribaOWS.
2. Na etapa **Gravações**, selecione um ou mais arquivos de áudio ou vídeo. A ordem selecionada define a ordem de processamento.
3. Escolha uma pasta de destino ou mantenha o padrão. Sem uma pasta escolhida, os resultados são salvos em `Documentos\ScribaOWS`.
4. Avance por **Resultado**, **Recursos** e **Revisar e iniciar**. A linha do tempo superior permite voltar a uma etapa.

O aplicativo passa caminhos locais ao worker; não carrega o conteúdo da mídia na interface web interna. A leitura do arquivo depende dos codecs disponíveis no próprio arquivo.

### Formatos aceitos pelo seletor

`mp4`, `m4v`, `mov`, `mkv`, `avi`, `webm`, `mp3`, `wav`, `m4a`, `aac`, `flac`, `ogg`, `opus` e `wma`.

## 3. Escolher o resultado

| Resultado | Arquivos produzidos | Quando escolher |
| --- | --- | --- |
| **Transcrição** | TXT por gravação com marcas `[HH:MM:SS]`; SRT e VTT opcionais | Quando você quer localizar o que foi dito ou gerar legendas. Não requer chave de IA de texto. |
| **Transcrição limpa** | TXT original e TXT revisado para leitura | Quando você quer corrigir hesitações e organizar a leitura mantendo o conteúdo. |
| **Resumo e pautas** | TXT original e Markdown com síntese, tópicos, perguntas e encaminhamentos | Quando você quer uma visão temática da gravação. |
| **Capturas da apresentação** | Pasta com imagens JPEG, arquivo JSON de referência e Markdown com texto reconhecido por OCR | Quando você precisa guardar slides ou quadros relevantes de uma gravação de vídeo. Não transcreve o áudio. |
| **Completo** | Saídas de texto, capturas, OCR e DOCX com sumário nativo do Word | Quando você precisa de um pacote de estudo ou uma ata revisável em Word. |

Os nomes dos arquivos incluem a gravação de origem, data e hora de criação. Os resultados de várias gravações são produzidos em sequência; no modo Completo, a opção de linha do tempo pode concatenar os timestamps entre arquivos.

### Conteúdo do DOCX completo

O documento inclui resumo executivo, ata, transcrição com capturas e timestamps, transcrição limpa e referências ao texto reconhecido nos slides. O OCR identifica texto visível; ele não descreve imagens ou interpreta diagramas. Capturas são amostras do vídeo, portanto uma tela que apareça entre pontos amostrados pode não ser registrada.

O sumário é um campo do Word, não texto fixo. Ao abrir no Microsoft Word, use **Atualizar campo** ou **Atualizar índice inteiro** para atualizar títulos e números de página. Em outros leitores, a atualização do campo pode não estar disponível.

## 4. Configurar recursos

### Idioma

Selecione o idioma principal ou deixe **Detectar automaticamente**. Um idioma definido pode melhorar o resultado quando a gravação é claramente falada em uma única língua. A lista atual inclui português, inglês, espanhol e francês.

### Qualidade da transcrição

| Opção da interface | Perfil técnico | Uso sugerido |
| --- | --- | --- |
| **Automático** | Escolha estimada conforme os recursos disponíveis | Ponto de partida recomendado. |
| **Mínimo** | `tiny` | Equipamentos modestos ou primeira verificação. |
| **Leve** | `base` | Menor consumo e resposta rápida. |
| **Equilibrado** | `small` | Compromisso entre tempo e qualidade. |
| **Detalhado** | `medium` | Mais detalhe com maior uso de memória e tempo. |
| **Avançado** | `large-v3-turbo` | Boa qualidade e maior demanda de recursos. |
| **Máximo** | `large-v3` | Maior demanda; escolha se o computador tiver memória e tempo suficientes. |

Modelos maiores podem ser lentos ou falhar em computadores com pouca RAM/VRAM. Em caso de falta de memória ou falha no modelo maior, tente uma opção menor. A estimativa de memória, tempo e tamanho de download é aproximada.

### GPU ou processador

- **Automático** tenta usar NVIDIA CUDA quando disponível; sem CUDA, tenta Vulkan em GPUs com driver compatível e recorre à CPU em caso de falha.
- **Placa NVIDIA** força o caminho CUDA. Ele depende de runtime e driver compatíveis; a presença física de uma GPU não garante que CUDA esteja pronta.
- **Somente processador** força CPU. É a opção compatível com computadores sem GPU dedicada, mas pode demorar mais.

GPUs AMD e Intel podem funcionar pelo Vulkan, conforme driver, dispositivo e memória disponíveis. O app mostra o dispositivo observado durante o processamento. O uso efetivo pode divergir do que o sistema operacional detecta antes de iniciar.

### Legendas e revisão

Marque **Criar legendas para o vídeo** para gerar arquivos SRT e VTT. No modo Completo, **Revisar a transcrição antes do resumo ou Word** vem habilitado. A revisão pausa o processamento para você corrigir o texto reconhecido; os timestamps ficam preservados e o TXT original continua disponível. Em uma API remota, a confirmação de envio ocorre depois da revisão.

## 5. Escolher IA para limpeza e resumo

### Gemma no computador

O aplicativo gerencia o runtime local e o modelo Gemma, sem exigir uma instalação separada do Ollama. Na primeira utilização, o ScribaOWS informa que o download é necessário e pede autorização. O texto é processado no computador; desempenho depende de CPU, RAM, GPU e driver. Em computadores sem GPU compatível, o uso de CPU é possível, mas pode ser demorado.

### Serviço de IA na internet

Os presets disponíveis incluem OpenAI, Anthropic/Claude, Google Gemini, DeepSeek, OpenRouter, Groq e OpenCode Console API, além de endpoint HTTPS compatível. O usuário informa o identificador do modelo, credencial e formato de API exigidos pelo provedor.

Antes de cada tarefa remota, o app pede autorização. Se autorizado, trechos da transcrição e instruções de revisão/resumo são enviados ao provedor. No modo Completo, o texto obtido por OCR só é incluído quando a opção correspondente estiver habilitada. Mídia, imagens e caminhos de arquivo não são enviados pela integração.

O provedor pode cobrar e aplicar suas próprias condições de processamento e retenção. Verifique se o modelo está habilitado na sua conta e se há saldo/cota. A assinatura de um chat web, como ChatGPT Plus/Pro, não equivale a créditos de API.

As chaves salvas são cifradas pelo Electron `safeStorage` e pelo DPAPI do Windows. Não compartilhe a chave em uma Issue, captura de tela, commit ou arquivo de configuração.

## 6. Acompanhar e concluir um processamento

Na revisão final, o app lista os pré-requisitos e explica como corrigir os itens pendentes. Durante a execução, a linha do tempo mostra etapa, avanço e, quando detectável, dispositivo de processamento. O progresso é uma estimativa baseada nas etapas do fluxo; duração real varia com arquivo, modelo e hardware.

Use **Interromper processo** para cancelar. Resultados de arquivos concluídos antes do cancelamento podem permanecer na pasta de destino. Ao terminar, escolha abrir a pasta de resultados ou fechar a janela de conclusão.

## 7. Privacidade e tratamento dos dados

- A gravação é lida no computador a partir do local selecionado. O app não importa o vídeo ou áudio para uma página web.
- Downloads de modelos são feitos a partir de fontes configuradas pelo projeto e exigem autorização quando iniciados pelo fluxo do app.
- Não há envio automático de gravações, transcrições ou capturas ao GitHub, ao autor ou a um serviço de telemetria.
- Um relato de erro é preparado localmente; você revisa o texto, abre o GitHub e escolhe se publica. Issues do repositório são públicas.
- Uma API remota recebe somente texto autorizado, não a mídia. Esse texto pode revelar informações pessoais ditas na gravação; revise antes de confirmar.
- Guarde arquivos de origem e resultados em pastas com permissões adequadas. Apague modelos ou resultados pelo Windows quando não precisar mais deles.

Consulte [[../30 - Segurança/Ameaças e proteções|Ameaças e proteções]] e [[../40 - Decisões/ADR-0001 - Processamento local|a decisão de processamento local]] para detalhes técnicos.

## 8. Solução de problemas

| Sintoma | O que tentar |
| --- | --- |
| A transcrição não começa ou falha | Confira espaço livre e integridade do arquivo. Reinicie o app e tente **Automático** ou **Somente processador**. Se escolheu **Máximo**, tente **Avançado** ou **Detalhado**. Anote o código de erro exibido. |
| A GPU foi detectada, mas aparece CPU | Detecção da placa não significa que o mecanismo conseguiu usá-la. Confira driver, escolha **Automático** e observe o dispositivo durante o processo. Evite forçar **Placa NVIDIA** se CUDA não estiver pronta. |
| O processamento em CPU está demorando | Modelos maiores e gravações longas exigem mais tempo. Reduza a qualidade/modelo ou mantenha o computador ligado até concluir. |
| A tela do vídeo não aparece nas capturas | Capturas são amostras. Verifique se a entrada contém vídeo e se a apresentação estava visível durante a gravação. Nem toda mudança de tela será necessariamente capturada. |
| O texto OCR da apresentação está errado | Compare o Markdown e o DOCX com as imagens JPEG. OCR pode confundir caracteres e não interpreta diagramas. |
| O sumário do Word mostra páginas incorretas | No Word, clique no sumário e escolha **Atualizar campo** → **Atualizar índice inteiro**. |
| A API não salva ou a análise remota falha | Confira provedor, formato de API, ID exato do modelo, chave, acesso e cota. Não cole a chave em issue ou relatório. |
| A instalação abre um alerta de segurança | Builds locais não assinados podem exibir alertas do Windows. Baixe instaladores somente de uma release oficial quando publicada e confira a origem antes de executar. |

Ao relatar um problema, inclua a versão do app, o código e a etapa da falha, o Windows e o dispositivo indicado. **Não anexe gravações, transcrições, capturas, nomes/caminhos privados ou chaves.** Veja [[../50 - Distribuição/Relatos de erro|como preparar um relato revisável]].

## 9. Documentação relacionada

- [[../00 - Início/Índice do projeto|Índice completo do projeto]]
- [[../20 - Arquitetura/Visão inicial|Visão de arquitetura]]
- [[../30 - Segurança/Ameaças e proteções|Ameaças e proteções]]
- [[../50 - Distribuição/Instalador Windows|Instalador Windows]]
- [[../50 - Distribuição/Microsoft Store|Microsoft Store]]
- [[../50 - Distribuição/Inventário de licenças|Inventário de licenças]]
- [[../50 - Distribuição/Checklist de lançamento|Checklist de lançamento]]
