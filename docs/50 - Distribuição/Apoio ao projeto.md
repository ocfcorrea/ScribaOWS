# Apoio ao projeto

Após um processamento concluído, o ScribaOWS mostra uma janela com **Abrir pasta dos resultados** e **Fechar**. O texto do cafezinho é original e o apoio é opcional: nenhuma função depende de pagamento.

## Pix no instalador EXE

O responsável pode gerar no aplicativo do banco um QR Pix estático em PNG, sem valor obrigatório, e colocá-lo em `assets/donate-pix.png` antes de executar `npm run dist:win`. O arquivo fica fora do Git. Se estiver ausente, a janela de conclusão aparece sem o convite de apoio. O aplicativo valida o formato PNG e limita a imagem a 2 MB; não lê dados bancários nem recebe confirmação de pagamento.

Uma chave Pix aleatória reduz a exposição de CPF ou e-mail. Mesmo assim, confira no próprio banco quais dados do recebedor serão exibidos a quem escanear o QR. Quem paga deve confirmar destinatário e valor no aplicativo bancário.

## Pacote da Microsoft Store

O AppX não inclui o QR Pix direto. A [política 10.8.2 da Microsoft Store](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies#108-financial-transactions) exige uma API segura de pagamento para contribuições voluntárias. Um checkout de provedor compatível pode ser integrado posteriormente e deverá ser declarado no Partner Center. Não há recompensa digital associada ao apoio.

Nenhuma ação de apoio envia gravações, transcrições, imagens, nomes de arquivos ou dados de uso. O aplicativo não inclui telemetria de doações.
