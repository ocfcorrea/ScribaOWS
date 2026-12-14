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
| API remota recebe conteúdo sensível sem intenção | Nenhum fallback remoto; escolha explícita local/remoto e diálogo de consentimento por job; texto OCR só é enviado no modo Completo se a pessoa marcar a opção, desligada ao escolher API remota |
| Endpoint remoto pode apontar a serviço local ou rede privada | Presets HTTPS e endpoint customizado com validação DNS/IP público, conexão fixada ao IP validado, porta padrão e redirecionamentos recusados |
| Chave ou transcrição registrada em logs/renderer | Chave cifrada via safeStorage assíncrono, não retornada ao renderer; payload não logado, erros remotos expõem apenas status genérico |
| Outro processo local tenta chamar o LLM ativo | Servidor vinculado somente a `127.0.0.1`, porta aleatória efêmera, chave aleatória de curta duração para APIs de geração e desligamento ao final do job; health check não recebe dados |
| Runtime local herda credenciais do ambiente do aplicativo | Iniciar `llama-server` com conjunto mínimo de variáveis do Windows; não herdar variáveis arbitrárias como tokens de provedores |

## Regra de rede

A execução local não deve transmitir mídia, transcrição, capturas, telemetria ou diagnósticos. Downloads consentidos de runtime/modelo são exceções de distribuição, sem conteúdo da gravação. A API remota disponível fica opt-in por job e explica o envio do texto ao provedor selecionado. Transmite trechos da transcrição e prompts de tarefa; no modo Completo, texto OCR extraído dos slides só é incluído após marcação específica e confirmação. Imagens, nomes e caminhos não são enviados.

## Antes de distribuir

Fazer revisão de dependências, builds e empacotamento, armazenamento de segredos, fronteiras IPC, permissões de diretórios e comportamento de rede; documentar avisos de terceiros. Esta nota é uma lista inicial, não uma certificação de segurança.

### Endpoints personalizados (atualização 2026-12-13)

Além dos hosts de provedores conhecidos, a opção avançada permite endpoint escolhido pela pessoa, limitada a HTTPS na porta padrão e sem credenciais/query/fragmento na URL. O processo principal rejeita IP literal e nomes locais, resolve DNS e bloqueia a requisição se qualquer endereço resolvido não for público; conecta ao IP validado mantendo validação TLS do hostname. Redirecionamentos são recusados. A pessoa vê o host no consentimento antes do envio de texto. A URL e modelo são armazenados junto da chave cifrados com `safeStorage`; nenhuma chave aparece no renderer depois de salva.
