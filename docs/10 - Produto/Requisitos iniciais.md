# Requisitos iniciais

## Objetivo

Gerar materiais de estudo a partir de gravações locais, mantendo timestamps e contexto visual, sem enviar os vídeos/áudios para um servidor.

## Seleção e processamento

- Selecionar um ou mais arquivos locais pelo seletor nativo do sistema.
- Definir a ordem das gravações e a pasta de saída.
- Processar a mídia por caminho em etapas, sem copiar o arquivo inteiro para a memória do navegador.
- Mostrar progresso, etapa atual, duração estimada quando disponível, erros compreensíveis, cancelamento e retomada segura.
- Permitir configurar pasta de trabalho temporária; deixar claro quando espaço em disco será usado.
- Oferecer CPU, NVIDIA CUDA, Vulkan para GPUs compatíveis NVIDIA/AMD/Intel e modo automático com fallback pela CPU.

## Modos de saída

| Modo | Resultado | Requisito de IA/rede |
| --- | --- | --- |
| Transcrição | Texto reconhecido com timestamps | Modelo local de reconhecimento de fala; sem chave/API |
| Transcrição limpa | Texto revisado para leitura, preservando o sentido | Modelo de linguagem local ou API opcional |
| Resumo e pautas | Síntese temática, perguntas/respostas e próximos passos | Modelo de linguagem local ou API opcional |
| Capturas | Quadros relevantes salvos como imagens | Extração de vídeo local; IA visual opcional para descrição |
| Completo | Relatório, transcrição, capturas intercaladas e DOCX com sumário nativo do Word | ASR local; modelo de linguagem/visão local ou API conforme opções selecionadas |

**Texto da interface:** o reconhecimento de fala usa um modelo de IA local. Isso não exige chave, não envia mídia e pode funcionar sem internet após os modelos necessários estarem instalados. Recursos de síntese e descrição visual precisam de modelo de linguagem/visão; a pessoa escolhe modelo local ou provedor externo.

**Alternativa remota:** aceitar OpenAI, Anthropic/Claude, Google Gemini, DeepSeek, OpenRouter, Groq, OpenCode e endpoint compatível para limpeza/resumo em computadores sem recursos locais suficientes, com identificador de modelo informado pelo usuário. Exigir seleção e consentimento por tarefa; a transcrição em texto será enviada ao provedor, enquanto mídia e caminhos permanecem locais. Não habilitar fallback remoto automático. Guardar chaves com Electron `safeStorage`; nunca em `.env`. Não presumir que modelos/cotas são gratuitos; a pessoa deve verificar o provedor.

## Fidelidade e rastreabilidade

- Preservar timestamps por gravação e timestamps da linha do tempo consolidada.
- Ao combinar arquivos, permitir manter intervalos originais ou concatenar os trechos em sequência.
- Sinalizar incerteza e áudio/imagem ilegíveis; nunca preencher lacunas inventando conteúdo.
- Distinguir transcrição automática de revisão humana.
- Incluir capturas junto ao trecho relacionado e marcar o horário exato de cada uma.
- Sumário do DOCX deve usar campos nativos do Word, com links e números de página atualizáveis.

## Formatos planejados

Transcrição em TXT/MD/SRT/VTT e documento final DOCX. A lista final depende da implementação e das ferramentas disponíveis.

## Em aberto

- Nome e identidade visual do aplicativo.
- Plataformas alvo além do Windows.
- Modelo local padrão para transcrição e resumo.
- Política de retenção e configuração dos arquivos temporários.
- Pacote de distribuição e revisão das licenças de modelos e bibliotecas nativas. O código do projeto usa MIT.

### Provedores remotos (atualização 2026-12-13)

Presets disponíveis: OpenAI, Anthropic/Claude, Google Gemini, DeepSeek, OpenRouter, Groq e OpenCode Console API; permitir também endpoint HTTPS compatível para ampliar opções. A UI informa que a chave da API OpenAI e seu faturamento são separados da assinatura ChatGPT. Exibir modelo/host e pedir consentimento em cada processamento remoto; apenas texto transcrito segue ao provedor. A chave fica no cofre do SO via `safeStorage`.
