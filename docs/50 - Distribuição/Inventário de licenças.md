# Inventário preliminar de licenças

Este registro identifica componentes relevantes do instalador Windows. **Não equivale a uma auditoria jurídica concluída.** A licença MIT do ScribaOWS cobre somente o código próprio.

| Componente | Papel | Fonte de licença | Estado antes de publicar |
| --- | --- | --- | --- |
| RapidOCR e modelos PP-OCRv6/legado incluídos | OCR local em CPU | [Código e pesos Apache-2.0, com atribuições distintas](https://github.com/RapidAI/RapidOCR/blob/main/python/MODEL_LICENSES.md) | Incluir licença Apache-2.0 e avisos de modelo aplicáveis no instalador. |
| ONNX Runtime | Inferência do OCR | [MIT](https://github.com/microsoft/onnxruntime/blob/main/LICENSE) | Conferir aviso de copyright no pacote final. |
| PyAV e FFmpeg no wheel | Leitura de áudio e vídeo | [Fonte PyAV BSD-3-Clause](https://github.com/PyAV-Org/PyAV/blob/main/pyproject.toml); [relato sobre FFmpeg GPL em wheels PyPI](https://github.com/PyAV-Org/PyAV/issues/2270) | **Bloqueio de distribuição:** identificar a composição e as obrigações do binário empacotado; avaliar wheel/compilação alternativa se necessário. |
| Gemma 4 | Resumo local, download posterior | [Termos de uso Gemma](https://gemma.ai/resources/terms/) | O peso não é empacotado; mostrar termos e restrições no preparo local e revisar obrigações de distribuição. |
| Runtime llama.cpp | Servidor local, download posterior | [Repositório e licença](https://github.com/ggml-org/llama.cpp) | Conferir licença da versão exata baixada e dependências do ZIP Vulkan. |
| Electron, PyInstaller, CTranslate2, faster-whisper, python-docx, Pillow e dependências transitivas | Interface, build e processamento | Licenças dos pacotes fixados no projeto | Gerar SBOM/relatório de licenças e conferir avisos que acompanham binários. |

O pacote `rapidocr` traz modelos pequenos. O arquivo de licenças dos modelos distingue direitos dos autores do código e dos pesos; os arquivos de modelos são incluídos pelo build. Um link no README não substitui avisos que a licença exija dentro do instalador.

Conclua este inventário e os avisos antes da etapa final de assinatura do [[Checklist de lançamento]].
