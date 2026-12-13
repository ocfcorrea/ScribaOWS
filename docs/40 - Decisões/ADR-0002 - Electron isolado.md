# ADR-0002 — Aplicativo desktop com renderer isolado

- Estado: Aceita para o protótipo.
- Data: 2026-12-13

## Contexto

A interface precisa permitir seleção de caminhos locais sem transferir vídeos/áudios ao navegador nem a um servidor. O usuário quer uma página simples, mas o produto deve manter os arquivos no computador.

## Decisão

Usar Electron como interface desktop com APIs nativas de diálogo no processo principal. Manter a UI no renderer sandboxed, sem Node.js direto; expor apenas operações IPC limitadas via preload. Não abrir um servidor HTTP.

## Controles presentes no protótipo

- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`.
- CSP sem conexões de rede; carregamento local via esquema `app://ui`.
- Allowlist de recursos estáticos no handler do protocolo.
- Verificação de origem do renderer nos handlers IPC.
- Caminhos absolutos retidos no processo principal; renderer recebe nome, tamanho e ID temporário.
- Janelas externas e pedidos de permissão são negados.

## Consequências

- Tamanho de instalação e consumo de memória do Electron são maiores que uma página web simples.
- Se o produto for distribuído, será necessário empacotar e assinar corretamente o aplicativo e as dependências.
- O modelo de processamento e instalador continuam pendentes.

## Referência

As recomendações de segurança do Electron incluem isolamento de contexto, sandbox, CSP restritiva, validação de IPC e limitar navegação: https://www.electronjs.org/docs/latest/tutorial/security/.
