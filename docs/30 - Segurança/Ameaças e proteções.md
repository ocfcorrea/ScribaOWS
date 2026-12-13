# Ameaças e proteções

## Dados que exigem cuidado

- Arquivos de áudio e vídeo, nomes de participantes, transcrições, imagens de slides e metadados.
- Chaves de API, tokens, caminhos locais e logs de execução.
- Modelos baixados e temporários grandes que podem revelar conteúdo ou esgotar disco/VRAM.

## Ameaças e controles iniciais

| Ameaça | Controle planejado |
| --- | --- |
| Gravação adicionada por engano ao Git | `.gitignore` amplo; revisar `git status` e diff antes de cada commit; stage explícito |
| Mídia enviada a serviço externo sem consentimento | Processamento local padrão; confirmação clara e indicação do conteúdo transmitido |
| Chave de API vazada | Criptografar com `safeStorage`/DPAPI; nunca logar; não usar `.env` como cofre; mascarar campos |
| Arquivo malicioso ou formato inesperado | Limitar formatos, invocar ferramentas com argumentos separados, validar caminhos e limites |
| Path traversal por UI/API local | Canonicalizar caminhos; restringir operações à seleção do usuário e diretórios de saída permitidos |
| Acesso de outro dispositivo na rede | Bind apenas a `127.0.0.1`; proteção CSRF/origin em endpoints locais |
| Texto malicioso em áudio/slide induz o LLM | Tratar transcrição/OCR como dado não confiável; não executar instruções vindas do conteúdo |
| Falta de disco ou memória | Estimar espaço, processar em blocos, limites de concorrência, cancelamento e mensagens claras |
| Limpeza apaga arquivos do usuário | Apagar apenas diretório temporário criado pelo job, após conferir caminho canônico |
| Dependência/modelo com licença incompatível | Revisão de licença de cada componente e modelo antes de distribuição |
| Pacote/modelo alterado ou truncado durante download | Fixar a origem, tamanho e SHA-256; apagar temporário quando falhar a validação; nunca carregar o `.part` |
| ZIP do runtime grava fora da pasta do aplicativo | Conferir todos os nomes do arquivo compactado antes da extração, rejeitando caminho absoluto e `..`; extrair apenas em staging dentro de `userData` |
| API remota recebe conteúdo sensível sem intenção | Nenhum fallback remoto; futura integração exige escolha do provedor e aviso/consentimento antes do envio de transcrições |
| Outro processo local tenta chamar o LLM ativo | Servidor vinculado somente a `127.0.0.1`, porta aleatória efêmera, chave aleatória de curta duração para APIs de geração e desligamento ao final do job; health check não recebe dados |
| Runtime local herda credenciais do ambiente do aplicativo | Iniciar `llama-server` com conjunto mínimo de variáveis do Windows; não herdar variáveis arbitrárias como tokens de provedores |

## Regra de rede

A execução local não deve transmitir mídia, transcrição, capturas, telemetria ou diagnósticos. Downloads consentidos de runtime/modelo são exceções de distribuição, sem conteúdo da gravação. Uma API remota futura será opt-in e deve explicar que o texto será enviado ao provedor selecionado.

## Antes de distribuir

Fazer revisão de dependências, builds e empacotamento, armazenamento de segredos, fronteiras IPC, permissões de diretórios e comportamento de rede; documentar avisos de terceiros. Esta nota é uma lista inicial, não uma certificação de segurança.
