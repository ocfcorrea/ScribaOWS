# ScribaOWS

**Transforme gravações de aulas e reuniões em texto, pautas e documentos Word com capturas sincronizadas.**

Aplicativo desktop para Windows que lê arquivos diretamente do disco. O reconhecimento de fala roda no computador; para revisar e resumir o texto, você escolhe entre o Gemma local e uma API remota. Os arquivos de áudio e vídeo não são importados para uma página web nem enviados a um servidor do projeto.

Ao atualizar uma instalação anterior de **Transcrição Local**, o ScribaOWS continua usando a pasta de dados antiga, se ela existir, para manter modelos baixados e a configuração protegida da API. Em instalações novas, os dados ficam em `%APPDATA%\ScribaOWS`.

> **Estado:** protótipo funcional. O repositório é público; ainda não há release pública do instalador no GitHub nem publicação na Microsoft Store.

## O que o aplicativo gera

| Modo | Arquivos gerados | Recursos necessários |
| --- | --- | --- |
| **Transcrição** | TXT por gravação, com timestamps `[HH:MM:SS]`; SRT/VTT opcionais | Whisper local; sem chave de API |
| **Transcrição limpa** | TXT original e TXT revisado para leitura | Whisper local e Gemma local **ou** API remota |
| **Resumo e pautas** | TXT original e Markdown com resumo, tópicos, perguntas e encaminhamentos | Whisper local e Gemma local **ou** API remota |
| **Capturas da apresentação** | Imagens JPEG, texto OCR em Markdown e manifesto JSON com timestamps | Arquivo de vídeo e bibliotecas locais; sem Whisper ou chave de API |
| **Completo** | TXT original, TXT limpo, resumo Markdown, JPEG, OCR Markdown, JSON e DOCX; SRT/VTT opcionais | Whisper local, bibliotecas visuais e Gemma local **ou** API remota |

No modo **Completo**, o DOCX reúne a ata textual, a transcrição intercalada com as capturas e o texto OCR da tela, uma versão limpa e um **sumário nativo do Word**. Se a revisão opcional foi usada, a transcrição intercalada contém o texto corrigido, e o TXT original continua separado. É possível processar várias gravações em sequência e somar seus horários no DOCX. O OCR é local e funciona na CPU; o texto lido pode conter erros e deve ser conferido na imagem.

## Comece pelo código-fonte

### Requisitos

- Windows x64 com PowerShell, Node.js **24+**, npm e Python **3.12+** disponíveis no `PATH` para executar pelo código-fonte. O instalador inclui esses componentes e não exige instalações separadas.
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

O aplicativo pergunta antes de baixar um modelo de fala ainda ausente. Ao iniciar um resultado que usa **Gemma local**, ele confere o runtime e o modelo e pede autorização antes de baixar o que faltar. Não é necessário instalar Ollama. Se usar uma API remota, o Gemma não precisa ser baixado.

### Instalador Windows

Após `npm ci` e `.\scripts\setup-local.ps1`, execute `npm run dist:win` para criar o instalador Windows. O build também compila e inclui o Whisper.cpp com Vulkan e CPU; quem instala não precisa de Node.js, Python, CMake ou SDKs de desenvolvimento. Os modelos de fala e Gemma continuam opcionais e são baixados sob confirmação na primeira utilização.

No modo Automático, o mecanismo tenta NVIDIA CUDA quando pronta; sem ela, usa Vulkan em GPUs NVIDIA, AMD ou Intel compatíveis. Se o driver ou GPU não permitir aceleração, a transcrição continua pela CPU, que pode ser mais lenta. A seleção explícita **Placa NVIDIA** exige CUDA; **Somente processador** força CPU. Para incluir CUDA/cuDNN no instalador, instale antes as bibliotecas com `.\scripts\setup-local.ps1 -EnableNvidia` e execute `.\scripts\build-windows.ps1 -IncludeNvidia`. Essa variante é bem maior. Consulte o [guia do instalador](<docs/50 - Distribuição/Instalador Windows.md>) antes de distribuir: o executável local não é assinado e as licenças dos binários empacotados exigem revisão.

### Pacote para a Microsoft Store

Execute `npm run dist:store` para gerar um arquivo AppX em `dist/`. Os três valores de identidade informados pelo responsável — `Name`, `Publisher` e `PublisherDisplayName` — já estão configurados no build. O AppX gerado ainda é um **candidato de teste sem assinatura**. A Microsoft assina gratuitamente o pacote MSIX/AppX aprovado na Store; o instalador EXE distribuído fora dela continua exigindo assinatura própria. Consulte o [guia da Microsoft Store](<docs/50 - Distribuição/Microsoft Store.md>) para as etapas e pendências de publicação.

### Apoio opcional

Após concluir um processamento, o aplicativo oferece abrir a pasta dos resultados. No instalador EXE, também pode exibir um QR Pix de apoio se o responsável colocar uma imagem bancária em `assets/donate-pix.jpg` antes do build; esse arquivo é ignorado pelo Git. O pacote AppX não inclui convite de doação nem QR Pix; a integração exigiria uma API de pagamento aceita pela Microsoft Store. Veja o [guia de apoio](<docs/50 - Distribuição/Apoio ao projeto.md>) para configuração e limites.

### Relatar um erro

Quando o processamento falha, a pessoa pode preparar um relato técnico e abrir o formulário de Issues do GitHub no navegador. O ScribaOWS não envia nada automaticamente: o usuário revisa o texto, cola no formulário e decide se envia. O relatório omite mídia, transcrições, nomes e caminhos locais. Isso funciona também na versão da Microsoft Store; exige internet e uma conta GitHub para publicar a Issue. Consulte o [guia de relatos](<docs/50 - Distribuição/Relatos de erro.md>).

### Fluxo na interface

1. **Gravações:** escolha um ou mais arquivos de áudio/vídeo. Se não alterar o destino, o aplicativo cria `ScribaOWS` dentro da pasta Documentos do Windows e salva os resultados ali. Você também pode escolher outra pasta, inclusive a raiz de uma unidade como `F:\`. A seleção usa o diálogo nativo do Windows; o aplicativo mantém os caminhos no processo principal.
2. **Resultado:** escolha um dos cinco modos da tabela acima.
3. **Recursos:** defina idioma, qualidade da transcrição, processamento por GPU ou CPU e IA local ou remota. Os nomes das opções de fala mostram o efeito esperado em velocidade, memória e qualidade. Clique em `?` ao lado de cada opção para uma explicação curta. **Automático** recomenda o modelo de fala conforme RAM e, se disponível, VRAM; é possível escolher outro manualmente. O diagnóstico mostra espaço livre no destino e na pasta de modelos. As estimativas de download e memória são aproximadas. No modo Completo, a revisão da transcrição já vem marcada para você conferir nomes e palavras antes de gerar o DOCX. Marque **Criar legendas para o vídeo** se precisar de SRT e VTT. A opção de linha do tempo consolidada vale para o DOCX completo.
4. **Revisar e iniciar:** confira os componentes necessários. A tela mostra uma linha de progresso com cores e limites por etapa, uma estimativa calculada a partir do avanço da etapa atual e o dispositivo usado quando ele pode ser identificado. Os limites percentuais representam partes planejadas do fluxo; a duração real depende do arquivo e do computador. Use **Interromper processo** para cancelar; arquivos já concluídos podem permanecer na pasta de saída. Ao concluir, uma janela oferece **Abrir pasta dos resultados** ou **Fechar**. No EXE, ela também pode mostrar um QR Pix opcional se o responsável configurar uma imagem local antes do build; o AppX da Store não inclui esse QR.

No modo **Completo**, com **Revisar a transcrição** marcado, o processo pausa depois do reconhecimento. A interface mostra até 60 segmentos por página, permitindo corrigir somente o texto; os timestamps ficam fixos. A gravação não é carregada na interface. O TXT original permanece intacto; se houver correções, uma cópia `_corrigida.txt` alimenta o DOCX. Quando SRT/VTT estiverem habilitados, também serão criadas versões corrigidas das legendas. No modo remoto, a confirmação de envio aparece **depois** da revisão.

Áudio e vídeo aceitos pelo seletor: `mp4`, `m4v`, `mov`, `mkv`, `avi`, `webm`, `mp3`, `wav`, `m4a`, `aac`, `flac`, `ogg`, `opus` e `wma`. A leitura efetiva depende dos codecs presentes no arquivo.

## Escolha da IA para texto

**Gemma local:** o aplicativo gerencia um runtime `llama.cpp` portátil e o modelo Gemma 4 E2B Q4. O processamento de texto permanece no computador. O modo automático tenta usar a GPU pelo backend Vulkan quando disponível e pode usar CPU/RAM; a velocidade varia conforme o hardware.

**API remota:** há configurações para OpenAI, Anthropic/Claude, Google Gemini, DeepSeek, OpenRouter, Groq, OpenCode Console API e um endpoint HTTPS compatível. Informe um ID de modelo habilitado na sua conta. O aplicativo pede confirmação **a cada processamento remoto** antes de enviar trechos da transcrição e instruções de revisão/resumo. No modo Completo, o texto OCR dos slides só é enviado se a pessoa marcar a opção específica; ao mudar para API remota, ela fica desligada por padrão. Áudio, vídeo, capturas e nomes/caminhos dos arquivos permanecem locais; o texto enviado pode conter nomes de pessoas e outros dados pessoais mencionados na gravação ou nos slides. Revise o conteúdo antes de confirmar. Preços, cotas e retenção de texto dependem do provedor escolhido; uma assinatura ChatGPT não fornece créditos da API OpenAI.

No OpenCode, clique em **Carregar modelos OpenCode** para consultar o catálogo público e preencher o ID e o formato da API ao escolher um modelo. Essa consulta só ocorre após o clique e não envia a chave nem gravações. Os [modelos gratuitos de chat não funcionam em aplicativos externos](https://opencode.ai/docs/console/api/inference/) e aparecem desabilitados; a lista mostra apenas famílias de API compatíveis com esta versão.

As chaves remotas são armazenadas cifradas pelo `safeStorage` do Electron, usando DPAPI no Windows. O valor não volta para a interface após ser salvo. O projeto não usa `.env` como cofre de chaves.

## Privacidade e limites

- Gravações permanecem onde estão; resultados vão para `Documentos/ScribaOWS` ou para a pasta escolhida. Modelos e runtime ficam nos dados locais do aplicativo; `.venv`, pesos, saídas e segredos são ignorados pelo Git.
- Ao preparar um repositório público, escolha uma pasta de saída fora do projeto e confira `git status` antes de publicar. Não adicione gravações, transcrições reais, capturas ou chaves ao Git.
- As únicas conexões previstas são downloads confirmados, a consulta de catálogo iniciada por clique e chamadas a uma API remota escolhida e autorizada para a tarefa. Não há fallback automático para a nuvem.
- **Capturas identificam mudanças visuais e fazem OCR local**, mas não entendem diagramas ou imagens sem texto. O vídeo é amostrado em até cerca de 120 pontos por gravação; mudanças entre dois pontos podem não gerar imagem. O texto OCR aparece no Markdown, manifesto e DOCX. Quando incluído na análise, até 20 mil caracteres por gravação são usados para limitar custo e tempo; o texto completo continua nas saídas locais.
- Resumos e transcrições limpas são saídas automáticas e podem conter erros ou omissões. Confira trechos importantes com a gravação original. No modo Completo, o resumo pode combinar transcrição e texto OCR, distinguindo fala de tela. A limpeza usa apenas o áudio transcrito.
- Os testes automatizados usam mídia sintética. A precisão em gravações reais e a disponibilidade de modelos em contas remotas precisam ser verificadas no ambiente de uso.
- O DOCX contém um campo de sumário do Word. Ao abrir o documento, atualize o sumário para que os números de página reflitam a paginação do seu computador.
- A API remota pode cobrar pelo uso. A configuração salva não garante que a chave tenha saldo ou acesso ao modelo selecionado.

## Solução de problemas

| Situação | O que verificar |
| --- | --- |
| O mecanismo de fala não inicia no aplicativo instalado | Escolha **Automático** ou **Somente processador**. O instalador já inclui o mecanismo; se ele não carregar, reinicie ou reinstale o ScribaOWS e informe o código exibido na tela. No ambiente de desenvolvimento, execute `.\scripts\setup-local.ps1`. |
| Capturas ou DOCX estão bloqueados | No aplicativo instalado, reinicie ou reinstale o ScribaOWS. No ambiente de desenvolvimento, execute `.\scripts\setup-local.ps1` e reinicie. |
| CUDA não aparece | Execute `.\scripts\setup-local.ps1 -EnableNvidia` e confira o driver NVIDIA. Você pode escolher CPU ou Automático. |
| O computador não tem GPU dedicada | Selecione Automático ou Somente processador. A transcrição continua pela CPU; modelos maiores exigem mais memória e podem demorar bastante. |
| Não consigo salvar a API do OpenCode | Escolha um modelo em **Carregar modelos OpenCode** ou informe seu ID manualmente; depois preencha a chave. O ID é um campo obrigatório separado da chave. |
| O DOCX mostra um aviso no lugar das páginas do sumário | Abra no Word e use **Atualizar Campo** no sumário. |

## Desenvolvimento e documentação

O código combina Electron/Node.js na interface e orquestração, `faster-whisper` com sondagem CUDA NVIDIA e `whisper.cpp` com Vulkan/CPU para fala, PyAV/Pillow para capturas e `python-docx` para o Word. A sondagem CUDA não depende de `nvidia-smi` estar no PATH. AMD e Intel podem usar Vulkan quando o driver e o componente estiverem disponíveis; caso contrário, o processamento segue pela CPU. A VRAM Vulkan ainda não é medida para recomendar modelos. Há testes com vídeos **sintéticos**, sem gravações pessoais:

```powershell
node --test tests/*.test.js
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
node --check main.js
node --check src\renderer\renderer.js
```

O CI roda em Windows, verifica sintaxe, executa testes e audita dependências npm/Python. O Dependabot acompanha atualizações semanais. Consulte [SECURITY.md](SECURITY.md) para reportar vulnerabilidades em privado quando esse recurso estiver habilitado no GitHub.

Depois de gerar os instaladores, é possível criar SBOMs CycloneDX e hashes SHA-256 locais com `powershell -ExecutionPolicy Bypass -File .\scripts\generate-sbom.ps1`. O script requer `pip-audit` no ambiente Python e grava os arquivos apenas em `.build\sbom`.

As decisões técnicas, o modelo de segurança e o histórico estão no [índice das notas Obsidian](<docs/00 - Início/Índice do projeto.md>). Ao contribuir, não inclua gravações, resultados reais ou credenciais nos commits.

## Licença e distribuição

O código deste projeto está sob a [licença MIT](LICENSE). Ela não altera as licenças dos modelos, do runtime nem das dependências. Antes de distribuir um instalador, revise os avisos e as licenças desses componentes. Há um [relato sobre componentes FFmpeg sob GPL em wheels do PyAV](https://github.com/PyAV-Org/PyAV/issues/2270); a licença do código PyAV não determina sozinha a licença do binário distribuído.

Antes de publicar, siga o [checklist de lançamento](<docs/50 - Distribuição/Checklist de lançamento.md>). Na rota da Store, a Microsoft assina o pacote aprovado; para distribuição direta do EXE, a assinatura própria permanece como última etapa, após testes e revisão das licenças.
