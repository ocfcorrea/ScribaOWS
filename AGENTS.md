# Regras de IA e desenvolvimento seguro

Estas regras se aplicam a qualquer agente de IA que leia ou altere este repositório.

## Git e publicação

- **Nunca execute `git push`**, não configure publicação automática e não crie workflows que publiquem código ou artefatos.
- Não adicione remotos nem publique branches, releases, pacotes, imagens ou documentos.
- Faça commits locais por fase, como solicitado pelo responsável. Antes de cada commit, examine `git status` e `git diff --staged`.
- Adicione arquivos explicitamente; não use `git add .` nem `git add -A` sem antes revisar cada arquivo não rastreado.
- Não reescreva histórico já compartilhado. Mantenha os commits locais simples e auditáveis; a publicação é feita pelo responsável do projeto.

## Dados e privacidade

- Trate vídeos, áudios, transcrições, capturas, nomes, caminhos de arquivos e chaves como dados potencialmente sensíveis.
- Nunca copie conteúdo de gravações ou dados pessoais para exemplos, testes, logs, issues, documentação, prompts externos ou commits.
- O aplicativo deve processar arquivos localmente por padrão. Não envie mídia para rede, telemetria, analytics ou serviços externos.
- Só envie texto/imagens a um provedor externo quando o usuário escolher explicitamente essa opção; informe na interface que conteúdo será transmitido e qual conteúdo.
- Não exponha arquivos por servidor de rede. Serviços locais devem escutar apenas em loopback (`127.0.0.1`/`localhost`) e validar cada caminho recebido.
- Use diretórios temporários locais configuráveis, restrinja acesso quando possível e remova apenas os temporários criados pelo próprio trabalho após confirmar o caminho.

## Segredos

- Nunca peça que a pessoa cole uma chave em issue, chat, terminal registrado ou arquivo versionado.
- Não salve tokens em código, README, logs, arquivos de exemplo reais ou histórico Git.
- Para tokens numa futura integração de IA, prefira `safeStorage` assíncrono do Electron/DPAPI no Windows e mantenha o valor descriptografado apenas em memória durante a chamada. Verifique `safeStorage.isAsyncEncryptionAvailable()` e use `encryptStringAsync()`/`decryptStringAsync()` antes de persistir. Não crie `.env` para guardar segredos.
- Não imprima variáveis de ambiente ou arquivos de configuração que possam conter segredos.

## Dependências e modelos

- Antes de adicionar uma dependência, verifique manutenção, licença, origem, necessidade e riscos de instalação.
- Registre avisos de licença de código, pesos de modelos e ferramentas nativas separadamente; licença MIT do aplicativo não cobre automaticamente os modelos ou dependências.
- Prefira componentes gratuitos e de código aberto. Não introduza serviços pagos obrigatórios.
- Fixe versões e valide integridade/origem dos downloads quando houver suporte.

## Alterações e comandos

- Faça alterações pequenas e reversíveis. Não sobrescreva arquivos existentes sem inspecioná-los.
- Nunca execute comandos destrutivos em caminhos derivados sem resolver e conferir o destino.
- Não processe as gravações pessoais presentes em máquinas de desenvolvimento como parte de testes automáticos.
- Não adicione mídia real ou saídas de execução ao repositório.
- Explique riscos de segurança relevantes antes de mudar o comportamento de privacidade.
