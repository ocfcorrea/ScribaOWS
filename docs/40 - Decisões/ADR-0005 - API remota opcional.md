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

## Atualização de escopo — 2026-12-13

A configuração agora inclui presets para OpenAI, Anthropic Messages, Gemini `generateContent`, DeepSeek, OpenRouter, Groq e OpenCode Console API, além de endpoint personalizado compatível com Chat Completions, Anthropic Messages ou Gemini. O OpenCode Console API usa `/inference/openai/v1/chat/completions` no preset; cada modelo pode exigir outra família de API e a pessoa deve consultar a documentação/lista de modelos do serviço.

O endpoint personalizado é validado no processo principal: somente HTTPS na porta padrão, sem IP literal, resolução DNS apenas pública e sem redirecionamentos. A URL aparece no diálogo de consentimento. Credenciais continuam cifradas por `safeStorage` e o consentimento por tarefa continua obrigatório. Configurações remotas v1 existentes são migradas localmente.

O preset OpenAI exige chave da API; assinatura ChatGPT Plus/Pro não inclui faturamento da API. Google recebe a chave em `x-goog-api-key`; Anthropic usa `x-api-key` e versão da API; APIs OpenAI compatíveis usam Bearer. Modelos, preços e cotas dependem da conta do provedor.
Nota OpenCode: a API de inferência documenta famílias OpenAI, Anthropic e Gemini por modelo; o acesso aos modelos gratuitos depende das regras do serviço e pode ser restrito ao próprio cliente OpenCode. O aplicativo não garante que todo modelo listado no serviço possa ser usado externamente.

## Atualização — texto OCR opcional

No modo Completo, o OCR de capturas é local. Ao escolher API remota, a opção de incluir texto OCR no resumo é desligada; a pessoa precisa marcá-la conscientemente. O diálogo de confirmação informa o envio da transcrição e, se selecionado, do texto OCR. Áudio, vídeo, imagens, nomes e caminhos continuam locais. O texto OCR usado na análise é limitado para reduzir custo e exposição.
