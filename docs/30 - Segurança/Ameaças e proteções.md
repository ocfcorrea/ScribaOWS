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

## Regra de rede

A execução local não deve transmitir mídia, transcrição, capturas, telemetria ou diagnósticos. Exceções devem ser explícitas, configuráveis, explicadas na interface e limitadas ao necessário.

## Antes de distribuir

Fazer revisão de dependências, builds e empacotamento, armazenamento de segredos, fronteiras IPC, permissões de diretórios e comportamento de rede; documentar avisos de terceiros. Esta nota é uma lista inicial, não uma certificação de segurança.
