# ADR-0005 — APIs remotas opcionais

- **Estado:** Aceita para limpeza/resumo; habilitada somente após configuração e consentimento por job.
- **Data:** 2026-12-13.

## Contexto

Alguns computadores não têm memória suficiente para inferência local. Provedores de API oferecem níveis/cotas sem custo em alguns modelos, mas disponibilidade, limites, cobrança e práticas de retenção variam e podem mudar.

## Decisão

- Manter Gemma local como escolha padrão. Oferecer Groq e OpenRouter como endpoints HTTPS fixos para API compatível com chat completions; usuário seleciona o modelo ID disponível no provedor.
- Não aceitar endpoint customizado nesta fase, para evitar que a UI direcione o processo principal a serviços locais/privados ou abuse de uma URL como SSRF.
- Salvar provedor, model ID e chave cifrados juntos via API assíncrona `safeStorage`; exigir disponibilidade do cofre e nunca fazer downgrade para texto puro ou `.env`.
- Nunca retornar a chave ao renderer depois de salva. Descriptografar apenas no processo principal e manter a credencial em memória apenas durante uso.
- Antes de cada job remoto, informar provedor, modelo, número de gravações e que o texto transcrito será enviado. O áudio, vídeo, nome e caminho permanecem locais. Cancelar por padrão.
- Não iniciar chamadas externas durante transcrição simples, não chamar API sem a escolha remota e o aceite e não fazer fallback automático.

## Consequências e limites

- Modelos e cotas gratuitas não são garantidos pelo aplicativo; o usuário verifica disponibilidade, preço e políticas do provedor.
- O provedor recebe texto transcrito e pode tratá-lo conforme seus termos. Não usar para conteúdo sensível sem autorização adequada.
- No Windows, DPAPI protege contra outras contas do computador, mas não contra processos executados como o mesmo usuário.
- Não há catálogo automático de modelos; o usuário informa o identificador. Erros comuns são exibidos sem incluir chave ou corpo da transcrição.
