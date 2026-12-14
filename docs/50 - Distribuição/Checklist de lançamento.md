# Checklist de lançamento

Este checklist registra as verificações para distribuir um instalador a outras pessoas. O arquivo gerado em `dist/` é local e não deve ser publicado antes de concluir as etapas.

- [ ] Instalar em Windows limpo sem Node.js, Python ou GPU dedicada; testar transcrição com modelo Tiny/Base, OCR, DOCX, revisão e interrupção.
- [ ] Testar em Windows com NVIDIA usando a variante `-IncludeNvidia`; conferir uso efetivo de CUDA e fallback CPU.
- [ ] Conferir atalhos, desinstalação, espaço em disco, download interrompido e nomes/caminhos com caracteres especiais.
- [ ] Revisar fluxos de privacidade: processamento local sem telemetria; confirmação remota depois da revisão; OCR remoto só quando marcado.
- [ ] Resolver as obrigações de licença dos binários realmente empacotados, especialmente FFmpeg no wheel PyAV; incluir avisos e textos de licenças aplicáveis.
- [ ] Gerar candidato de instalador, verificar hash e executar análise antivírus de distribuição.
- [ ] **Por último: fazer o build de distribuição com assinatura configurada. Assinar o worker e o executável antes de empacotá-los no instalador; assinar o instalador gerado e verificar as três assinaturas.**
