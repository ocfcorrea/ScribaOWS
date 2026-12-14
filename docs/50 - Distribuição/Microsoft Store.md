# Microsoft Store

O projeto pode gerar um pacote AppX, formato aceito pelo fluxo MSIX da Microsoft Store. **O pacote atual é um candidato sem assinatura, criado localmente; nenhuma submissão ou publicação foi feita.** A Microsoft assina gratuitamente o pacote aprovado nesse fluxo. Essa vantagem não se aplica ao instalador EXE distribuído diretamente ou submetido como EXE.

## Gerar um candidato

No PowerShell, na raiz do projeto:

```powershell
npm ci
.\scripts\setup-local.ps1
npm run dist:store
```

O arquivo `dist/ScribaOWS 0.1.0.appx` contém Electron e um worker Python para fala, OCR e Word. O worker usa o modo de arquivo único do PyInstaller, pois o AppX reserva nomes como `_rels`, presentes no modelo interno do `python-docx`. Quem instala não precisa de Node.js nem Python. Os modelos de fala e Gemma continuam fora do pacote e exigem confirmação antes de baixar. Sem CUDA empacotado, a transcrição funciona na CPU; há uma variante com `-IncludeNvidia`, maior, para avaliação separada.

## Identidade do pacote

Os valores fornecidos pelo responsável estão configurados em `package.json` e entram no pacote criado por `npm run dist:store`:

- **Package/Identity/Name:** `OCorrea.ScribaOWS`
- **Package/Identity/Publisher:** `CN=1CCF351D-DDBA-4442-A3DE-63AA34670B17`
- **Package/Properties/PublisherDisplayName:** `OCorrea`

Antes da submissão, confira esses valores no [Partner Center](https://learn.microsoft.com/en-us/windows/apps/publish/get-started). O script ainda aceita `-StoreIdentityName` e `-StorePublisher` juntos para uma alteração futura, sem exigir edição do código.

## Preparar a submissão

1. Crie `build/appx/` com artes do ScribaOWS nas dimensões exigidas: `StoreLogo.png` 50×50, `Square44x44Logo.png` 44×44, `Square150x150Logo.png` 150×150 e `Wide310x150Logo.png` 310×150. O `electron-builder` usa imagens genéricas quando esses arquivos não existem. Os ícones atuais do EXE e da interface já são os do produto.
2. Revise o [[Checklist de lançamento]] e o [[Inventário de licenças]]. Execute o Windows App Certification Kit e teste o pacote em uma instalação limpa, inclusive downloads, execução do worker, gravações sintéticas, cancelamento e DOCX. Confirme com a certificação da Store se o download opcional do runtime `llama.cpp` é aceito. O build local comprova a criação do AppX e os diagnósticos do worker; não comprova aprovação pela Store nem instalação de um pacote assinado.
3. Faça a submissão manual no Partner Center. Nenhum script deste repositório envia artefatos ou configura publicação automática.

Um AppX sem assinatura da Store não é instalável por usuários comuns como um aplicativo publicado. Evite distribuir esse candidato como versão final.

## Referências

- [Assinatura de pacotes MSIX na Store](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options)
- [Introdução à publicação na Microsoft Store](https://learn.microsoft.com/en-us/windows/apps/publish/get-started)
- [Configuração AppX e imagens no electron-builder](https://www.electron.build/v26/docs/appx/)
