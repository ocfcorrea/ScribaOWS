# Política de Privacidade do ScribaOWS

**Última atualização: 17 de dezembro de 2026**

O ScribaOWS é um aplicativo para Windows que transforma gravações em transcrições e materiais de estudo. O aplicativo foi desenvolvido para processar arquivos localmente e não envia gravações, capturas de tela, transcrições ou diagnósticos ao mantenedor do projeto.

## Dados processados no computador

Quando você usa o ScribaOWS, o aplicativo pode processar os arquivos de áudio e vídeo que selecionar, os textos reconhecidos por fala e OCR, as imagens de quadros capturados, os documentos gerados e as preferências escolhidas. Os arquivos de origem não são copiados para um servidor do projeto. Os resultados são gravados na pasta de saída escolhida por você.

Modelos e componentes opcionais podem ser baixados para o computador após confirmação na interface. Os downloads vêm das fontes indicadas pelo aplicativo, como GitHub e Hugging Face. Essas solicitações usam a conexão de internet do seu computador; não incluem o conteúdo das gravações.

As preferências do aplicativo e os modelos baixados ficam nos dados locais do ScribaOWS. Se você configurar uma API remota, a credencial e os dados da configuração são protegidos pelo cofre do sistema operacional por meio do Electron `safeStorage` e, no Windows, DPAPI. A chave não é exibida novamente na interface depois de salva.

## Uso opcional de provedores de IA remotos

Limpeza de transcrição e criação de resumos podem usar um provedor de IA remoto, mas isso exige que você escolha essa opção, configure o provedor e confirme o envio para cada processamento. Quando você confirma, o ScribaOWS transmite ao provedor os trechos de texto da transcrição e as instruções necessárias para a tarefa.

No modo **Completo**, o texto reconhecido por OCR nas capturas também só é enviado se você habilitar essa opção e confirmar o processamento. Áudio, vídeo, imagens, nomes de arquivos e caminhos locais não são enviados pela integração do ScribaOWS. O texto da transcrição ou do OCR pode conter nomes e outras informações pessoais mencionadas ou exibidas na gravação; revise o conteúdo antes de autorizar.

O provedor escolhido recebe o texto enviado e pode processá-lo ou retê-lo conforme os próprios termos, configurações da conta e política de privacidade. Consulte essas condições diretamente com o provedor. O uso pode gerar cobrança. O ScribaOWS não faz fallback automático para um serviço remoto.

O teste de conexão com o provedor, quando iniciado por você, envia somente uma mensagem curta de teste, sem gravações ou transcrições. A consulta opcional ao catálogo de modelos do OpenCode solicita dados públicos do catálogo e não envia a chave nem arquivos do usuário.

## Relatos de erro e telemetria

O ScribaOWS não inclui telemetria de uso nem envia relatórios de erro automaticamente. Se você escolher preparar um relato, o aplicativo monta um texto técnico local, tenta remover caminhos, nomes de arquivos e segredos conhecidos, copia o texto para a área de transferência e abre o formulário de Issues do GitHub. Você deve revisar o texto e decidir se deseja colá-lo e enviá-lo. As Issues do repositório são públicas.

## Armazenamento e exclusão

As gravações originais permanecem no local escolhido por você. Os resultados ficam na pasta de saída. Modelos, runtime local, preferências e configuração cifrada da API ficam nos dados do aplicativo; arquivos temporários de processamento são usados localmente e removidos pelo aplicativo ao final do trabalho, quando possível. Você pode excluir resultados e dados locais usando as ferramentas do Windows. Remover os dados do aplicativo também remove modelos baixados e a configuração remota salva.

## Segurança e limites

O ScribaOWS usa uma interface isolada e processamento local por padrão. Nenhuma proteção de software elimina todos os riscos; proteja o acesso à sua conta do Windows e às pastas onde guarda gravações e resultados. Quando você opta por usar um provedor externo, o tratamento do texto transmitido passa a depender também desse provedor.

## Alterações nesta política

Esta política pode ser atualizada quando os recursos ou fluxos de dados do ScribaOWS mudarem. A versão vigente fica disponível neste endereço público do projeto.
