# Transcrição Local

Aplicativo desktop local-first para transformar gravações de aulas e reuniões em transcrições, relatórios e documentos Word com capturas de tela sincronizadas.

## Princípios do projeto

- Vídeos e áudios permanecem no computador do usuário; não há upload para um servidor web.
- O usuário escolhe arquivos e pasta de saída pelo seletor nativo do sistema.
- Transcrição básica usa reconhecimento de fala local e não precisa de chave de API.
- Recursos de linguagem avançados podem usar um modelo local ou, se a pessoa optar, um provedor de IA configurado por ela.
- GPU NVIDIA é opcional; processamento em CPU deve continuar disponível.
- Dados temporários, modelos e resultados ficam fora do controle de versão.
- O sumário do `.docx` será um campo nativo do Word, com paginação atualizável.

## Modos planejados

1. **Transcrição:** texto reconhecido com timestamps, processado localmente.
2. **Transcrição limpa:** correção de hesitações e repetições, sem resumir o conteúdo; requer modelo de linguagem local ou API.
3. **Resumo e pautas:** síntese organizada, tópicos, perguntas e encaminhamentos; requer modelo de linguagem.
4. **Capturas da apresentação:** extração local de quadros relevantes; descrever o conteúdo visual com IA será opcional.
5. **Completo:** relatório, transcrição com timestamps, capturas intercaladas e `.docx` com sumário automático do Word.

## Desenvolvimento local

Requer Node.js. Instale as dependências e abra o protótipo:

```powershell
npm install
npm start
```

O protótipo atual abre a interface local e permite selecionar arquivos e uma pasta de saída. Ainda não executa transcrição nem grava resultados. Essas ações só serão habilitadas após a integração e validação dos motores locais.

## Estado do projeto

- Fase 1: documentação, estrutura Obsidian, regras de segurança e Git local.
- Fase 2: protótipo Electron da interface e seleção local de caminhos.
- Próxima fase: desenhar e integrar o motor local de reconhecimento de fala, incluindo fallback CPU e opção NVIDIA.

Consulte [[docs/00 - Início/Índice do projeto|o índice das notas]] para navegar pela documentação.

## Segurança e privacidade

Leia [AGENTS.md](AGENTS.md) antes de alterar o repositório. Ele contém regras obrigatórias para agentes de IA, incluindo a proibição de fazer `git push`.

Não coloque gravações, transcrições reais, chaves, tokens ou dados pessoais no Git. Consulte [`.gitignore`](.gitignore).

## Licença

Ainda não definida. Não redistribua o projeto até a licença ser escolhida e registrada.
