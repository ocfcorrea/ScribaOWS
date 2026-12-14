# Instalador Windows

O instalador x64 usa NSIS por meio de `electron-builder`. Ele instala o Electron e um worker Python empacotado pelo PyInstaller, sem exigir Node.js ou Python no computador de destino. A tela de instalação permite escolher a pasta e cria atalhos no Menu Iniciar e na área de trabalho.

## Gerar o instalador

No PowerShell, na raiz do projeto:

```powershell
npm ci
.\scripts\setup-local.ps1
npm run dist:win
```

O arquivo `ScribaOWS-Setup-...exe` será criado em `dist/`. Os arquivos intermediários ficam em `.build/`; ambas as pastas são ignoradas pelo Git. O processo de build instala o PyInstaller fixado em `requirements-build.txt` na `.venv`, empacota o worker e verifica as funções de reconhecimento de fala e relatório antes de montar o instalador. Não lê gravações pessoais.

Para incluir as bibliotecas CUDA/cuDNN da NVIDIA no instalador, execute antes `.\scripts\setup-local.ps1 -EnableNvidia` e gere com:

```powershell
.\scripts\build-windows.ps1 -IncludeNvidia
```

Essa opção aumenta bastante o tamanho do instalador. Mesmo sem ela, o aplicativo permite CPU e o Gemma local pode usar Vulkan após download do runtime e do modelo. Os modelos Whisper e Gemma **não** fazem parte do instalador; são baixados somente após confirmação no aplicativo. Os modelos pequenos de OCR do RapidOCR são empacotados para que a leitura dos slides rode localmente em CPU. Verifique drivers e licenças dos componentes distribuídos antes de publicar o executável.

Sem uma escolha manual de destino, o aplicativo cria `ScribaOWS` na pasta Documentos do usuário. A verificação do worker pode demorar em máquinas lentas; se exceder o prazo, o processamento ainda pode ser iniciado e tentará carregar o mecanismo completo. O pacote não pede Python ou scripts de desenvolvimento no computador de destino.

## Verificações antes de distribuir

- Instale em um Windows de teste e confira a abertura pelo atalho da área de trabalho.
- Confira transcrição, capturas e DOCX com mídia sintética ou autorizada.
- Teste o modo CUDA em uma máquina NVIDIA quando usar `-IncludeNvidia`.
- Revise as licenças dos binários empacotados, sobretudo FFmpeg/PyAV e CUDA/cuDNN. A licença MIT do código não altera essas licenças.
- Siga o [[Checklist de lançamento]]: a assinatura digital do executável, worker e instalador é a **última etapa**, após os testes e a revisão de licenças. O instalador gerado localmente ainda não é assinado.
