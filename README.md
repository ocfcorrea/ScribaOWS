<div align="center">
  <img src="assets/robo-completo.png" alt="Mascote do ScribaOWS: um robô escriba" width="180">
  <h1>ScribaOWS</h1>
  <p><strong>De gravações a materiais de estudo, com fala, contexto visual e timestamps.</strong></p>
  <p>
    <a href="https://github.com/ocfcorrea/ScribaOWS/actions/workflows/ci.yml"><img src="https://github.com/ocfcorrea/ScribaOWS/actions/workflows/ci.yml/badge.svg?branch=main" alt="Validação contínua"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-MIT-087f8c.svg" alt="Licença MIT"></a>
    <img src="https://img.shields.io/badge/plataforma-Windows%20x64-087f8c.svg" alt="Windows x64">
    <img src="https://img.shields.io/badge/idioma-pt--BR-087f8c.svg" alt="Interface em português do Brasil">
    <img src="https://img.shields.io/badge/vers%C3%A3o%20do%20c%C3%B3digo-0.1.10-087f8c.svg" alt="Versão do código 0.1.10">
  </p>
  <p>
    <a href="#o-que-o-scribaows-faz">Recursos</a> ·
    <a href="#privacidade-e-ia">Privacidade</a> ·
    <a href="#comece-a-usar">Começar</a> ·
    <a href="#documenta%C3%A7%C3%A3o">Documentação</a> ·
    <a href="https://github.com/ocfcorrea/ScribaOWS/issues">Problemas e sugestões</a>
  </p>
</div>

---

## Transforme gravações em conhecimento consultável

O **ScribaOWS** é um aplicativo desktop para Windows que transforma gravações de aulas e reuniões em transcrições com timestamps, textos revisados, resumos, pautas, capturas de tela e documentos Word.

Escolha o resultado de que precisa. O reconhecimento de fala e a leitura de slides são feitos localmente. Para limpar ou resumir texto, o aplicativo pode usar um modelo local ou, se você optar e confirmar, uma API de IA remota.

> **Privacidade por padrão:** áudio e vídeo permanecem no computador. O ScribaOWS não envia gravações para o projeto nem as carrega em uma página web.

## O que o ScribaOWS faz

| Escolha | O que você recebe | IA de texto / internet |
| --- | --- | --- |
| **Transcrição** | TXT com timestamps; legendas SRT e VTT opcionais | Não precisa de IA de texto nem de chave. O reconhecimento de fala local usa modelos baixados no computador. |
| **Transcrição limpa** | Transcrição original e uma cópia revisada para facilitar a leitura | Precisa do Gemma local ou de uma API remota. |
| **Resumo e pautas** | Transcrição original e um Markdown com resumo, tópicos, perguntas e encaminhamentos | Precisa do Gemma local ou de uma API remota. |
| **Capturas da apresentação** | Imagens de quadros relevantes, timestamps, manifesto e texto reconhecido por OCR | Não precisa de serviço de IA remoto; o OCR é local. Requer um arquivo de vídeo. |
| **Completo** | Transcrição, versão limpa, resumo, capturas e documento DOCX com sumário do Word | Precisa do Gemma local ou de uma API remota para limpeza e resumo. |

O documento completo organiza a ata, intercala a transcrição com capturas da apresentação e inclui texto reconhecido nas telas. O sumário é um campo nativo do Word, atualizável para refletir a paginação do computador em que o documento for aberto.

### Feito para computadores diferentes

- **Sem GPU dedicada:** o processamento pode usar a CPU; modelos maiores podem levar mais tempo e exigir mais memória.
- **NVIDIA:** o modo automático usa CUDA quando os componentes necessários estão disponíveis.
- **NVIDIA, AMD e Intel compatíveis:** Vulkan pode acelerar o processamento quando o driver e o dispositivo oferecem suporte.
- **Fallback:** se o modo automático não conseguir concluir pela GPU, o ScribaOWS tenta continuar pela CPU.

A presença de uma GPU não garante aceleração. O aplicativo informa o dispositivo observado durante o processamento. A compatibilidade real depende do hardware, dos drivers e da memória disponível.

## Privacidade e escolha de IA

Consulte a [Política de Privacidade](PRIVACY.md) para ver quais dados são processados localmente e o que é transmitido quando você autoriza uma API remota.

### Processamento local

O ScribaOWS lê os arquivos diretamente do disco e grava os resultados na pasta escolhida. Modelos são baixados apenas após confirmação e permanecem nos dados locais do aplicativo. Não é necessário instalar Ollama: o Gemma local é gerenciado pelo próprio ScribaOWS.

### API remota opcional

Para revisão e resumo, você pode configurar OpenAI, Anthropic/Claude, Google Gemini, DeepSeek, OpenRouter, Groq, OpenCode ou outro endpoint HTTPS compatível. Antes de cada processamento remoto, o aplicativo pede confirmação e informa que **trechos de texto da transcrição** serão enviados ao provedor. No modo Completo, o texto OCR dos slides só é enviado se você habilitar essa opção.

Áudio, vídeo, imagens e caminhos locais não são enviados pela integração remota. O texto da gravação ainda pode conter nomes ou outros dados pessoais; revise-o antes de autorizar. O provedor pode cobrar pelo uso e aplicar suas próprias regras de retenção. Uma assinatura ChatGPT não inclui créditos da API OpenAI.

As chaves são protegidas pelo cofre do sistema operacional via `safeStorage`/DPAPI no Windows. O aplicativo não usa um arquivo `.env` como cofre de credenciais e não envia telemetria de uso.

## Comece a usar

### Aplicativo instalado

Uma instalação empacotada não exige que Node.js ou Python estejam instalados no computador. **Ainda não há uma release pública do instalador neste repositório**; até que uma release oficial seja publicada, os instaladores de desenvolvimento não devem ser tratados como downloads finais.

### Executar a partir do código-fonte

Requisitos para desenvolvimento: Windows x64, PowerShell, Node.js 24 ou superior, Python 3.12 ou superior e internet para instalar dependências e baixar modelos.

```powershell
npm ci
.\scripts\setup-local.ps1
npm start
```

Para preparar as dependências opcionais de CUDA/cuDNN NVIDIA no ambiente de desenvolvimento:

```powershell
.\scripts\setup-local.ps1 -EnableNvidia
```

O Gemma e os modelos de fala são opcionais e baixados sob confirmação. Os comandos para gerar instaladores, dependências de compilação, assinatura e preparação para a Microsoft Store estão no [guia de distribuição](<docs/50 - Distribuição/Instalador Windows.md>).

## Documentação

| Guia | Conteúdo |
| --- | --- |
| [Guia do usuário](<docs/10 - Produto/Guia do usuário.md>) | Instalação, fluxo passo a passo, modos de saída, IA, privacidade e solução de problemas. |
| [Visão geral da arquitetura](<docs/20 - Arquitetura/Visão inicial.md>) | Componentes, processamento de fala, análise local/remota e geração de DOCX. |
| [Ameaças e proteções](<docs/30 - Segurança/Ameaças e proteções.md>) | Fronteiras de confiança, riscos e controles de segurança. |
| [Relatar um erro](<docs/50 - Distribuição/Relatos de erro.md>) | Relato técnico revisado pela pessoa usuária, sem envio automático de mídia. |
| [Gerar instalador Windows](<docs/50 - Distribuição/Instalador Windows.md>) | Build, requisitos, CUDA opcional, validação e assinatura. |
| [Microsoft Store](<docs/50 - Distribuição/Microsoft Store.md>) | AppX, identidade do pacote e etapas manuais de submissão. |
| [Inventário de licenças](<docs/50 - Distribuição/Inventário de licenças.md>) | Licenças de dependências, ferramentas, runtimes e modelos. |
| [Checklist de lançamento](<docs/50 - Distribuição/Checklist de lançamento.md>) | Validações antes de distribuir uma versão. |
| [Índice completo das notas](<docs/00 - Início/Índice do projeto.md>) | Índice do cofre Obsidian, decisões técnicas e histórico do projeto. |

## Desenvolvimento

O projeto usa Electron e Node.js para a aplicação desktop, workers locais para reconhecimento de fala e documentos, e Python para processamento de mídia, OCR e DOCX. Os testes usam mídia sintética; não coloque gravações reais, transcrições, capturas, credenciais ou dados pessoais em exemplos, issues ou commits.

Para executar as verificações locais:

```powershell
node --test tests/*.test.js
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
node --check main.js
node --check preload.js
node --check src\renderer\renderer.js
```

O CI executa validações em Windows e auditoria de dependências. Consulte [`SECURITY.md`](SECURITY.md) para reporte privado de vulnerabilidades, quando o recurso estiver habilitado no GitHub. Para contribuir, veja as [decisões e regras do projeto](<docs/00 - Início/Índice do projeto.md>) e abra uma discussão ou pull request sem anexar dados reais.

## Limites importantes

- Transcrição, OCR e resumos automáticos podem errar. Revise nomes, números e decisões com a gravação original.
- OCR reconhece texto visível em capturas; não interpreta diagramas nem garante que mudanças entre amostras do vídeo sejam capturadas.
- A velocidade e os requisitos de memória variam conforme gravação, modelo, CPU, GPU e driver.
- O código do ScribaOWS está sob MIT; modelos, runtimes, ferramentas nativas e dependências mantêm suas próprias licenças. O inventário de licenças lista itens que precisam de revisão antes da distribuição.
- O código está em desenvolvimento ativo. Builds locais podem não ter assinatura digital e não equivalem a uma release certificada pela Microsoft Store.

## Licença

O código do ScribaOWS está disponível sob a licença [MIT](LICENSE). Essa licença não substitui os termos de uso de modelos, runtimes ou componentes de terceiros.

<div align="center">
  <sub>Feito para transformar gravações em material útil, mantendo o contexto e o controle dos arquivos com quem os criou.</sub>
</div>
