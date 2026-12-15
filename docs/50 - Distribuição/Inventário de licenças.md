# Inventário preliminar de licenças

Este registro identifica componentes relevantes do instalador Windows. **Não equivale a uma auditoria jurídica concluída.** A licença MIT do ScribaOWS cobre somente o código próprio.

| Componente | Papel | Fonte de licença | Estado antes de publicar |
| --- | --- | --- | --- |
| RapidOCR e modelos PP-OCRv6/legado incluídos | OCR local em CPU | [Código e pesos Apache-2.0, com atribuições distintas](https://github.com/RapidAI/RapidOCR/blob/main/python/MODEL_LICENSES.md) | Incluir licença Apache-2.0 e avisos de modelo aplicáveis no instalador. |
| ONNX Runtime | Inferência do OCR | [MIT](https://github.com/microsoft/onnxruntime/blob/main/LICENSE) | Conferir aviso de copyright no pacote final. |
| PyAV e FFmpeg no wheel | Leitura de áudio e vídeo | [Fonte PyAV BSD-3-Clause](https://github.com/PyAV-Org/PyAV/blob/main/pyproject.toml); [relato sobre FFmpeg GPL em wheels PyPI](https://github.com/PyAV-Org/PyAV/issues/2270) | **Bloqueio de distribuição:** identificar a composição e as obrigações do binário empacotado; avaliar wheel/compilação alternativa se necessário. |
| Gemma 4 | Resumo local, download posterior | [Termos de uso Gemma](https://gemma.ai/resources/terms/) | O peso não é empacotado; mostrar termos e restrições no preparo local e revisar obrigações de distribuição. |
| Runtime llama.cpp | Servidor local, download posterior | [Repositório e licença](https://github.com/ggml-org/llama.cpp) | Conferir licença da versão exata baixada e dependências do ZIP Vulkan. |
| whisper.cpp v1.9.6 | Transcrição por Vulkan e CPU, incluído no instalador | [MIT; revisão fixada no build](https://github.com/ggml-org/whisper.cpp/tree/96ec4d9823e9d0211944172da35f9f29134af990) | A licença upstream é incluída como `LICENSE-whisper.cpp.txt`; verificar avisos transitivos do pacote final. |
| Modelos Whisper em formato GGML | Pesos de fala baixados sob confirmação | [Repositório de pesos ggerganov/whisper.cpp](https://huggingface.co/ggerganov/whisper.cpp) | Pesos não são código: conservar a licença e origem publicada pelo repositório/modelo escolhido e validar hashes fixados. |
| Loader Vulkan e runtime MSVC | Bibliotecas redistribuídas junto ao Whisper.cpp | [Vulkan Loader](https://github.com/KhronosGroup/Vulkan-Loader) e [termos do Visual C++ Redistributable](https://learn.microsoft.com/en-us/visualstudio/releases/2022/redistribution) | Confirmar e incluir os avisos/licenças exigidos pelas versões redistribuídas antes de uma release pública. |
| Electron, PyInstaller, CTranslate2, faster-whisper, python-docx, Pillow e dependências transitivas | Interface, build e processamento | Licenças dos pacotes fixados no projeto | Gerar SBOM/relatório de licenças e conferir avisos que acompanham binários. |

O pacote `rapidocr` traz modelos pequenos. O arquivo de licenças dos modelos distingue direitos dos autores do código e dos pesos; os arquivos de modelos são incluídos pelo build. Um link no README não substitui avisos que a licença exija dentro do instalador.

Conclua este inventário e os avisos antes da etapa final de assinatura do [[Checklist de lançamento]].
