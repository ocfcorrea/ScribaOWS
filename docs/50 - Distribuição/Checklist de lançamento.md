# Checklist de lançamento

Este checklist registra as verificações para distribuir o instalador EXE ou submeter um pacote à Microsoft Store. Os arquivos gerados em `dist/` são locais e ainda não são versões publicadas.

- [ ] Instalar em Windows limpo sem Node.js, Python ou GPU dedicada; testar transcrição com modelos leves, OCR, DOCX, revisão e interrupção.
- [ ] Testar em Windows com NVIDIA usando a variante `-IncludeNvidia`; conferir uso efetivo de CUDA e fallback CPU.
- [ ] Testar Vulkan em AMD e Intel com drivers compatíveis; confirmar fallback pela CPU quando Vulkan falhar.
- [ ] Conferir atalhos, desinstalação, espaço em disco, download interrompido e nomes/caminhos com caracteres especiais.
- [ ] Revisar fluxos de privacidade: processamento local sem telemetria; confirmação remota depois da revisão; OCR remoto só quando marcado.
- [ ] Resolver as obrigações de licença dos binários realmente empacotados, especialmente FFmpeg no wheel PyAV; incluir avisos e textos de licenças aplicáveis.
- [ ] Gerar SBOM e hashes SHA-256 do candidato local e conferir todos os componentes nativos/modelos incluídos antes de distribuição.
- [ ] Gerar candidato de instalador, verificar hash e executar análise antivírus de distribuição.
- [x] **Microsoft Store:** conferir no Partner Center a identidade e o editor configurados e substituir os ícones AppX genéricos pelos do ScribaOWS.
- [ ] **Microsoft Store:** executar o Windows App Certification Kit no pacote atualizado e conferir o ícone após a instalação.
- [ ] **Microsoft Store:** validar em instalação de teste o worker Python de arquivo único e confirmar a aceitação do download opcional do runtime `llama.cpp` pelas políticas de certificação.
- [ ] **Microsoft Store, por último:** submeter manualmente o AppX/MSIX para certificação e assinatura gratuita pela Microsoft.
- [ ] **EXE fora da Store, por último:** fazer o build com assinatura configurada, assinar o worker e o executável antes de empacotá-los, assinar o instalador e verificar as três assinaturas.
