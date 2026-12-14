# ScribaOWS

**Transforme gravações de aulas e reuniões em texto, pautas e documentos Word com capturas sincronizadas.**

Aplicativo desktop para Windows que lê arquivos diretamente do disco. O reconhecimento de fala roda no computador; para revisar e resumir o texto, você escolhe entre o Gemma local e uma API remota. Os arquivos de áudio e vídeo não são importados para uma página web nem enviados a um servidor do projeto.

Ao atualizar uma instalação anterior de **Transcrição Local**, o ScribaOWS continua usando a pasta de dados antiga, se ela existir, para manter modelos baixados e a configuração protegida da API. Em instalações novas, os dados ficam em `%APPDATA%\ScribaOWS`.

> **Estado:** protótipo funcional com instalador Windows gerável localmente. Nenhuma versão instalável foi publicada no GitHub.

## O que o aplicativo gera

| Modo | Arquivos gerados | Recursos necessários |
| --- | --- | --- |
| **Transcrição** | TXT por gravação, com timestamps `[HH:MM:SS]` | Whisper local; sem chave de API |
| **Transcrição limpa** | TXT original e TXT revisado para leitura | Whisper local e Gemma local **ou** API remota |
| **Resumo e pautas** | TXT original e Markdown com resumo, tópicos, perguntas e encaminhamentos | Whisper local e Gemma local **ou** API remota |
| **Capturas da apresentação** | Imagens JPEG e manifesto JSON com timestamps | Arquivo de vídeo e bibliotecas locais; sem Whisper ou chave de API |
| **Completo** | TXT original, TXT limpo, resumo Markdown, JPEG, JSON e DOCX | Whisper local, bibliotecas visuais e Gemma local **ou** API remota |

No modo **Completo**, o DOCX reúne a ata textual, a transcrição original intercalada com as capturas, uma versão limpa e um **sumário nativo do Word**. É possível processar várias gravações em sequência e somar seus horários no DOCX. Cada gravação também conserva seu TXT original separado.

## Comece pelo código-fonte

### Requisitos

- Windows com PowerShell, Node.js **24+**, npm e Python **3.12+** disponíveis no `PATH`.
- Espaço para dependências e modelos. O Gemma local é opcional e ocupa aproximadamente **3,35 GB**, além do runtime.
- Internet na instalação inicial e nos downloads de modelos. Uma API remota também exige internet durante o processamento.

Abra o **PowerShell na pasta do projeto** e execute:

```powershell
npm ci
.\scripts\setup-local.ps1
npm start
```

O script cria `.venv` e instala as bibliotecas Python fixadas em [`requirements.txt`](requirements.txt). Para habilitar as bibliotecas NVIDIA opcionais de CUDA/cuDNN, execute também:

```powershell
.\scripts\setup-local.ps1 -EnableNvidia
```

O aplicativo pergunta antes de baixar um modelo de fala ainda ausente. Para usar **Gemma local**, selecione essa opção na etapa **Recursos** e clique em **Preparar modelo local**; o download do runtime e dos pesos também exige confirmação. Não é necessário instalar Ollama. Se usar uma API remota, o Gemma não precisa ser baixado.

### Instalador Windows

Após `npm ci` e `.\scripts\setup-local.ps1`, execute `npm run dist:win` para criar `dist/ScribaOWS-Setup-0.1.0-x64.exe`. O instalador permite escolher a pasta e cria atalhos no Menu Iniciar e na área de trabalho. Ele inclui o worker Python empacotado; quem instala não precisa configurar Node.js ou Python. Os modelos de fala e Gemma continuam opcionais e são baixados sob confirmação na primeira utilização.

Para incluir CUDA/cuDNN no instalador, instale antes as bibliotecas com `.\scripts\setup-local.ps1 -EnableNvidia` e execute `.\scripts\build-windows.ps1 -IncludeNvidia`. Essa variante é bem maior. Consulte o [guia do instalador](<docs/50 - Distribuição/Instalador Windows.md>) antes de distribuir: o executável local não é assinado e as licenças dos binários empacotados exigem revisão.

### Fluxo na interface

1. **Gravações:** escolha um ou mais arquivos de áudio/vídeo e a pasta de saída, inclusive a raiz de uma unidade como `F:\`. A seleção usa o diálogo nativo do Windows; o aplicativo mantém os caminhos no processo principal.
2. **Resultado:** escolha um dos cinco modos da tabela acima.
3. **Recursos:** defina idioma e modelo de fala, CPU/GPU, Gemma local ou provedor remoto. A opção **Automático** recomenda um modelo de fala usando RAM livre e, quando houver CUDA, VRAM livre; é possível escolher outro modelo manualmente. O diagnóstico mostra também espaço livre no destino e na pasta de modelos. As estimativas de download e memória são aproximadas. A opção de linha do tempo consolidada vale para o DOCX completo.
4. **Revisar e iniciar:** confira os componentes necessários. A tela mostra uma linha de progresso com cores e limites por etapa, uma estimativa calculada a partir do avanço da etapa atual e o dispositivo usado quando ele pode ser identificado. Os limites percentuais representam partes planejadas do fluxo; a duração real depende do arquivo e do computador. Use **Interromper processo** para cancelar; arquivos já concluídos podem permanecer na pasta de saída.

Áudio e vídeo aceitos pelo seletor: `mp4`, `m4v`, `mov`, `mkv`, `avi`, `webm`, `mp3`, `wav`, `m4a`, `aac`, `flac`, `ogg`, `opus` e `wma`. A leitura efetiva depende dos codecs presentes no arquivo.

## Escolha da IA para texto

**Gemma local:** o aplicativo gerencia um runtime `llama.cpp` portátil e o modelo Gemma 4 E2B Q4. O processamento de texto permanece no computador. O modo automático tenta usar a GPU pelo backend Vulkan quando disponível e pode usar CPU/RAM; a velocidade varia conforme o hardware.

**API remota:** há configurações para OpenAI, Anthropic/Claude, Google Gemini, DeepSeek, OpenRouter, Groq, OpenCode Console API e um endpoint HTTPS compatível. Informe um ID de modelo habilitado na sua conta. O aplicativo pede confirmação **a cada processamento remoto** antes de enviar trechos da transcrição e instruções de revisão/resumo. Áudio, vídeo, capturas, nomes e caminhos dos arquivos permanecem locais. Preços, cotas e retenção de texto dependem do provedor escolhido; uma assinatura ChatGPT não fornece créditos da API OpenAI.

No OpenCode, clique em **Carregar modelos OpenCode** para consultar o catálogo público e preencher o ID e o formato da API ao escolher um modelo. Essa consulta só ocorre após o clique e não envia a chave nem gravações. Os [modelos gratuitos de chat não funcionam em aplicativos externos](https://opencode.ai/docs/console/api/inference/) e aparecem desabilitados; a lista mostra apenas famílias de API compatíveis com esta versão.

As chaves remotas são armazenadas cifradas pelo `safeStorage` do Electron, usando DPAPI no Windows. O valor não volta para a interface após ser salvo. O projeto não usa `.env` como cofre de chaves.

## Privacidade e limites

- Gravações e resultados permanecem nas pastas locais escolhidas. Modelos e runtime ficam nos dados locais do aplicativo; `.venv`, pesos, saídas e segredos são ignorados pelo Git.
- Ao preparar um repositório público, escolha uma pasta de saída fora do projeto e confira `git status` antes de publicar. Não adicione gravações, transcrições reais, capturas ou chaves ao Git.
- As únicas conexões previstas são downloads confirmados, a consulta de catálogo iniciada por clique e chamadas a uma API remota escolhida e autorizada para a tarefa. Não há fallback automático para a nuvem.
- **Capturas identificam mudanças visuais; não fazem OCR nem interpretam slides.** O vídeo é amostrado em até cerca de 120 pontos por gravação. Mudanças entre dois pontos podem não gerar imagem.
- Resumos e transcrições limpas são saídas automáticas e podem conter erros ou omissões. Confira trechos importantes com a gravação original. O resumo textual usa o áudio transcrito; informações visíveis apenas na tela não são descritas automaticamente.
- Os testes automatizados usam mídia sintética. A precisão em gravações reais e a disponibilidade de modelos em contas remotas precisam ser verificadas no ambiente de uso.
- O DOCX contém um campo de sumário do Word. Ao abrir o documento, atualize o sumário para que os números de página reflitam a paginação do seu computador.
- A API remota pode cobrar pelo uso. A configuração salva não garante que a chave tenha saldo ou acesso ao modelo selecionado.

## Solução de problemas

| Situação | O que verificar |
| --- | --- |
| Gemma está preparado, mas o processamento não inicia | Gemma revisa texto; a transcrição ainda precisa do Whisper. Execute `.\scripts\setup-local.ps1` e reinicie o aplicativo. |
| Capturas ou DOCX estão bloqueados | Execute novamente `.\scripts\setup-local.ps1` para instalar Pillow e python-docx; reinicie o aplicativo. |
| CUDA não aparece | Execute `.\scripts\setup-local.ps1 -EnableNvidia` e confira o driver NVIDIA. Você pode escolher CPU ou Automático. |
| Não consigo salvar a API do OpenCode | Escolha um modelo em **Carregar modelos OpenCode** ou informe seu ID manualmente; depois preencha a chave. O ID é um campo obrigatório separado da chave. |
| O DOCX mostra um aviso no lugar das páginas do sumário | Abra no Word e use **Atualizar Campo** no sumário. |

## Desenvolvimento e documentação

O código combina Electron/Node.js na interface e orquestração, `faster-whisper` para fala, PyAV/Pillow para capturas e `python-docx` para o Word. Há testes com vídeos **sintéticos**, sem gravações pessoais:

```powershell
node --test tests/opencode-catalog.test.js tests/cancel-job.test.js tests/hardware.test.js
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
node --check main.js
node --check src\renderer\renderer.js
```

As decisões técnicas, o modelo de segurança e o histórico estão no [índice das notas Obsidian](<docs/00 - Início/Índice do projeto.md>). Ao contribuir, não inclua gravações, resultados reais ou credenciais nos commits.

## Licença e distribuição

O código deste projeto está sob a [licença MIT](LICENSE). Ela não altera as licenças dos modelos, do runtime nem das dependências. Antes de distribuir um instalador, revise os avisos e as licenças desses componentes. Há um [relato sobre componentes FFmpeg sob GPL em wheels do PyAV](https://github.com/PyAV-Org/PyAV/issues/2270); a licença do código PyAV não determina sozinha a licença do binário distribuído.
