const files = new Map();
const chooseFiles = document.querySelector('#choose-files');
const chooseOutput = document.querySelector('#choose-output');
const fileList = document.querySelector('#file-list');
const fileCount = document.querySelector('#file-count');
const outputName = document.querySelector('#output-name');
const startButton = document.querySelector('#start-process');
const progressPanel = document.querySelector('#progress-panel');
const progressBar = document.querySelector('#progress-bar');
const progressStages = document.querySelector('#progress-stages');
const cancelButton = document.querySelector('#cancel-process');
const remoteModelPanel = document.querySelector('#remote-model-panel');
const transcriptReviewPanel = document.querySelector('#transcript-review-panel');
const transcriptReviewLines = document.querySelector('#transcript-review-lines');
const completionDialog = document.querySelector('#completion-dialog');
const donationPanel = document.querySelector('#donation-panel');
const donationQr = document.querySelector('#donation-qr');
const completionError = document.querySelector('#completion-error');
const modeOptions = [...document.querySelectorAll('.mode-option')];
let outputSelected = false;
let isRunning = false;
let cancelRequested = false;
let capabilities = { transcriptionReady: false, cudaAvailable: false };
let remoteAiConfig = { configured: false };
let remoteSavedFingerprint = null;
let activeJobOptions = null;
let jobStartedAt = 0;
let fileStartedAt = 0;
let analysisStartedAt = 0;
let progressPhase = 'idle';
let speechPercent = 0;
let analysisCompleted = 0;
let analysisTotal = 0;
let visualStartedAt = 0;
let visualPercent = 0;
let jobErrorMessage = null;
let currentWizardStep = 1;
let timelineStages = [];
let currentReviewPage = null;
let reviewBusy = false;
const wizardPages = [...document.querySelectorAll('.wizard-page')];
const wizardTimeline = [...document.querySelectorAll('.timeline-step')];
const wizardFeedback = document.querySelector('#wizard-feedback');
const nextStepButton = document.querySelector('#wizard-next');
const backStepButton = document.querySelector('#wizard-back');
const helpPopover = document.querySelector('#help-popover');
let openHelpButton = null;
let preferencesReady = false;

async function showCompletionDialog() {
  const status = await window.localApp.getCompletionStatus().catch(() => ({ donationQrAvailable: false }));
  donationPanel.hidden = !status.donationQrAvailable;
  if (status.donationQrAvailable) donationQr.src = './donate-pix.jpg';
  else donationQr.removeAttribute('src');
  completionError.hidden = true;
  completionError.textContent = '';
  completionDialog.showModal();
}

donationQr.addEventListener('error', () => { donationPanel.hidden = true; });
document.querySelector('#close-completion').addEventListener('click', () => completionDialog.close());
document.querySelector('#open-completed-output').addEventListener('click', async () => {
  const button = document.querySelector('#open-completed-output');
  button.disabled = true;
  try {
    await window.localApp.openCompletedOutput();
    completionDialog.close();
  } catch (error) {
    completionError.textContent = readableIpcError(error, 'Não foi possível abrir a pasta de saída.');
    completionError.hidden = false;
  } finally { button.disabled = false; }
});

const errorReportDialog = document.querySelector('#error-report-dialog');
const errorReportButton = document.querySelector('#error-report-button');
const errorReportText = document.querySelector('#error-report-text');
const errorReportStatus = document.querySelector('#error-report-status');
function redactErrorDetails(value) {
  return String(value || 'Falha sem mensagem detalhada.')
    .replace(/\b[A-Za-z]:\\[^:\r\n]+(?::\d+(?::\d+)?\b|["'\r\n]|$)/g, '[caminho local removido]')
    .replace(/\\\\[^\r\n]+?(?::\d+(?::\d+)?\b|["'\r\n]|$)/g, '[caminho de rede removido]')
    .replace(/\b[^\s"']+\.(?:mkv|mp4|mov|avi|webm|mp3|wav|m4a|aac|flac|ogg|srt|vtt|txt|docx)\b/gi, '[nome de arquivo removido]')
    .replace(/(?:sk-(?:or-v1-|ant-)?[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|hf_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{20,}|Bearer\s+\S+|(?:api[_-]?key|token|secret)\s*[:=]\s*\S+)/gi, '[segredo removido]')
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[e-mail removido]')
    .slice(0, 800);
}

errorReportButton.addEventListener('click', async () => {
  const context = await window.localApp.getErrorReportContext();
  const report = [
    '## Relato técnico do ScribaOWS',
    `- Versão: ${context.appVersion}`,
    `- Sistema: ${context.platform} ${context.osVersion} (${context.architecture})`,
    `- Resultado selecionado: ${document.querySelector('input[name="mode"]:checked')?.value || 'não identificado'}`,
    `- Processamento de fala: ${document.querySelector('#device').value}`,
    `- Modelo de fala selecionado: ${document.querySelector('#model').value}`,
    `- GPU identificada: ${redactErrorDetails(capabilities.gpuName || 'não identificada')}`,
    `- Dispositivo de fala indicado: ${redactErrorDetails(document.querySelector('#speech-device-flag').textContent)}`,
    `- Etapa da falha: ${progressPhase || 'não identificada'}`,
    `- Mensagem: ${redactErrorDetails(jobErrorMessage || document.querySelector('#progress-message').textContent)}`,
    '',
    '## O que eu estava fazendo?',
    '[Descreva os passos, sem anexar gravações ou transcrições.]',
  ].join('\n');
  errorReportText.value = report;
  errorReportStatus.textContent = '';
  errorReportDialog.showModal();
});

document.querySelector('#cancel-error-report').addEventListener('click', () => errorReportDialog.close());
document.querySelector('#copy-open-error-report').addEventListener('click', async () => {
  const button = document.querySelector('#copy-open-error-report');
  button.disabled = true;
  try {
    await window.localApp.copyErrorReport(errorReportText.value);
    await window.localApp.openErrorReportForm();
    errorReportStatus.textContent = 'Relato copiado. No formulário do GitHub, revise e cole no campo “Detalhes técnicos”; só então envie.';
    errorReportDialog.close();
  } catch (error) {
    errorReportStatus.textContent = readableIpcError(error, 'Não foi possível abrir o formulário. Você ainda pode copiar o texto manualmente.');
  } finally { button.disabled = false; }
});

for (const [index, host] of [...document.querySelectorAll('[data-help]')].entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'help-button';
  button.textContent = '?';
  const fieldName = host.querySelector('strong, span')?.textContent.trim().replace(/\s+/g, ' ') || 'opção';
  button.setAttribute('aria-label', `Ajuda sobre ${fieldName.slice(0, 50)}`);
  button.setAttribute('aria-controls', 'help-popover');
  button.setAttribute('aria-expanded', 'false');
  button.dataset.helpIndex = String(index);
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const wasOpen = openHelpButton === button;
    if (openHelpButton) openHelpButton.setAttribute('aria-expanded', 'false');
    helpPopover.hidden = true;
    openHelpButton = null;
    if (wasOpen) return;
    helpPopover.textContent = host.dataset.help;
    helpPopover.hidden = false;
    const rect = button.getBoundingClientRect();
    helpPopover.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - helpPopover.offsetWidth - 12))}px`;
    helpPopover.style.top = `${Math.min(rect.bottom + 7, window.innerHeight - helpPopover.offsetHeight - 12)}px`;
    button.setAttribute('aria-expanded', 'true');
    openHelpButton = button;
  });
  host.append(button);
}
function closeHelp() {
  if (openHelpButton) openHelpButton.setAttribute('aria-expanded', 'false');
  openHelpButton = null;
  helpPopover.hidden = true;
}
document.addEventListener('click', (event) => { if (!helpPopover.contains(event.target)) closeHelp(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeHelp(); });
window.addEventListener('scroll', closeHelp, true);

const speechModelNames = { tiny: 'mínimo', base: 'leve', small: 'equilibrado', medium: 'detalhado', 'large-v3-turbo': 'avançado', 'large-v3': 'máximo' };

function currentJobMode() {
  return activeJobOptions?.mode || selectedMode();
}

function reviewActive(mode = currentJobMode()) {
  const selected = activeJobOptions ? activeJobOptions.reviewTranscript : document.querySelector('#review-transcript').checked;
  return mode === 'complete' && selected;
}

function configureProgressTimeline(mode) {
  const speech = { label: 'Transcrição', color: '#016D6F' };
  const review = { label: 'Revisão', color: '#3B7778' };
  const analysis = { label: 'Análise de IA', color: '#4E9798' };
  const visual = { label: 'Capturas e Word', color: '#97C3C4' };
  const wantsReview = reviewActive(mode);
  const stages = mode === 'complete'
    ? [{ ...speech, start: 0, end: wantsReview ? 50 : 55 }, ...(wantsReview ? [{ ...review, start: 50, end: 55 }] : []), { ...visual, label: 'Capturas e OCR', start: 55, end: 75 }, { ...analysis, start: 75, end: 95 }, { label: 'Word', color: '#3B7778', start: 95, end: 100 }]
    : mode === 'clean' || mode === 'summary'
      ? [{ ...speech, start: 0, end: wantsReview ? 65 : 70 }, ...(wantsReview ? [{ ...review, start: 65, end: 70 }] : []), { ...analysis, start: 70, end: 100 }]
      : mode === 'screenshots'
        ? [{ label: 'Capturas', color: '#016D6F', start: 0, end: 100 }]
        : mode === 'download'
          ? [{ label: 'Preparação do modelo', color: '#016D6F', start: 0, end: 100 }]
          : wantsReview ? [{ ...speech, start: 0, end: 90 }, { ...review, start: 90, end: 100 }] : [{ ...speech, start: 0, end: 100 }];
  timelineStages = stages.map((stage) => {
    const label = document.createElement('div');
    label.className = 'progress-stage';
    label.style.flex = '1 1 0';
    const title = document.createElement('span');
    title.textContent = stage.label;
    const range = document.createElement('span');
    range.className = 'progress-stage-range';
    range.textContent = `${stage.start}–${stage.end}%`;
    label.append(title, range);
    const segment = document.createElement('div');
    segment.className = 'progress-segment';
    segment.style.width = `${stage.end - stage.start}%`;
    const fill = document.createElement('div');
    fill.className = 'progress-fill';
    fill.style.background = stage.color;
    segment.append(fill);
    return { ...stage, labelNode: label, fillNode: fill, segmentNode: segment };
  });
  progressStages.replaceChildren(...timelineStages.map((stage) => stage.labelNode));
  progressBar.replaceChildren(...timelineStages.map((stage) => stage.segmentNode));
  setOverallProgress(0);
}

function setOverallProgress(percent) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  progressBar.setAttribute('aria-valuenow', String(value));
  document.querySelector('#progress-percent').textContent = `${value}% concluído`;
  for (const stage of timelineStages) {
    const local = Math.max(0, Math.min(100, (value - stage.start) / (stage.end - stage.start) * 100));
    stage.fillNode.style.width = `${local}%`;
    stage.labelNode.classList.toggle('complete', value >= stage.end);
    stage.labelNode.classList.toggle('active', value >= stage.start && value < stage.end);
  }
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return `${size.toFixed(size < 10 ? 1 : 0)} ${units[unit]}`;
}

function updateHardwareAdvice() {
  const hardware = capabilities.hardware;
  const diagnostics = document.querySelector('#hardware-diagnostics');
  const advice = document.querySelector('#model-advice');
  if (!hardware) {
    diagnostics.textContent = 'Verificando memória e espaço livre…';
    return;
  }
  const measured = (bytes) => Number.isFinite(bytes) && bytes >= 0 ? formatSize(bytes) : 'não medido';
  diagnostics.textContent = `RAM livre: ${measured(hardware.ramFreeBytes)} de ${measured(hardware.ramTotalBytes)} · VRAM NVIDIA livre: ${measured(hardware.vramFreeBytes)} · espaço para modelos: ${measured(hardware.modelDiskFreeBytes)} · destino: ${measured(hardware.outputDiskFreeBytes)}.`;
  const device = document.querySelector('#device').value;
  const choice = document.querySelector('#model').value;
  const recommended = device === 'cpu' ? capabilities.recommendations?.cpu : capabilities.recommendations?.auto;
  const selected = choice === 'auto' ? recommended : choice;
  const downloadSize = hardware.modelDownloadBytes?.[selected];
  const notes = [`Qualidade ${choice === 'auto' ? `recomendada: ${speechModelNames[selected] || 'calculando'}` : `escolhida: ${speechModelNames[selected] || selected}`}.`];
  if (downloadSize) notes.push(`Tamanho aproximado para baixar: ${formatSize(downloadSize)}.`);
  if (downloadSize && hardware.modelDiskFreeBytes !== null && hardware.modelDiskFreeBytes < downloadSize + 1024 ** 3) notes.push('Pouco espaço para baixar este modelo; confira o disco antes de iniciar.');
  if (['medium', 'large-v3', 'large-v3-turbo'].includes(selected) && hardware.ramFreeBytes < 4 * 1024 ** 3 && (device === 'cpu' || !capabilities.cudaAvailable)) notes.push('Pouca RAM livre para este modelo na CPU; escolha Automático ou um modelo menor.');
  if (selectedLlmBackend() === 'local' && ['clean', 'summary', 'complete'].includes(selectedMode()) && hardware.ramFreeBytes < 5 * 1024 ** 3) notes.push('Gemma local pode ficar lento ou falhar com pouca RAM livre; uma API remota é opcional.');
  advice.textContent = notes.join(' ');
}

function formatTime(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total % 3600 / 60);
  const secs = total % 60;
  return hours ? `${hours}h ${minutes}min` : minutes ? `${minutes}min ${secs}s` : `${secs}s`;
}

function updateTiming() {
  if (!jobStartedAt || !isRunning) return;
  const elapsed = (Date.now() - jobStartedAt) / 1000;
  let estimate = 'calculando após o primeiro progresso';
  if (progressPhase === 'loading') estimate = 'aguardando o Gemma iniciar';
  if (progressPhase === 'review') estimate = 'aguardando sua revisão';
  if (progressPhase === 'document') estimate = 'montando o documento Word';
  if (progressPhase === 'speech' && speechPercent >= 100) estimate = 'aguardando a próxima etapa';
  if (progressPhase === 'speech' && fileStartedAt && speechPercent > 0 && speechPercent < 100) {
    const fileElapsed = (Date.now() - fileStartedAt) / 1000;
    estimate = `~${formatTime(fileElapsed * (100 - speechPercent) / speechPercent)} nesta gravação`;
  } else if (progressPhase === 'analysis' && analysisStartedAt && analysisCompleted > 0 && analysisCompleted < analysisTotal) {
    const analysisElapsed = (Date.now() - analysisStartedAt) / 1000;
    estimate = `~${formatTime(analysisElapsed * (analysisTotal - analysisCompleted) / analysisCompleted)} na análise`;
  } else if (progressPhase === 'analysis' && analysisCompleted >= analysisTotal && analysisTotal > 0) {
    estimate = 'finalizando arquivos';
  } else if (progressPhase === 'visual' && visualStartedAt && visualPercent > 0 && visualPercent < 100) {
    const visualElapsed = (Date.now() - visualStartedAt) / 1000;
    estimate = `~${formatTime(visualElapsed * (100 - visualPercent) / visualPercent)} na extração de imagens`;
  }
  document.querySelector('#progress-eta').textContent = `Decorrido: ${formatTime(elapsed)} · Nesta etapa: ${estimate}. Estimativa medida pelo avanço real; pode variar.`;
}
setInterval(updateTiming, 1000);

function selectedMode() {
  return document.querySelector('input[name="mode"]:checked')?.value || 'transcript';
}

function selectedLlmBackend() {
  return document.querySelector('input[name="llm-backend"]:checked')?.value || 'local';
}

function updateLlmBackendPanels() {
  const needsLanguage = ['clean', 'summary', 'complete'].includes(selectedMode());
  const needsSpeech = selectedMode() !== 'screenshots';
  const remote = selectedLlmBackend() === 'remote';
  document.querySelector('.llm-backend-select').hidden = !needsLanguage;
  remoteModelPanel.hidden = !needsLanguage || !remote;
  document.querySelector('.llm-hardware-note').hidden = !needsLanguage;
  document.querySelector('.gpu-note').hidden = !needsSpeech;
  for (const selector of ['#device', '#model', '#language']) {
    const control = document.querySelector(selector);
    control.disabled = !needsSpeech;
    control.closest('.field').classList.toggle('setting-disabled-control', !needsSpeech);
  }
  const languageDevice = document.querySelector('#llm-device');
  languageDevice.disabled = !needsLanguage || remote;
  languageDevice.closest('.field').classList.toggle('setting-disabled-control', languageDevice.disabled);
  const timeline = document.querySelector('#join-timeline');
  timeline.disabled = selectedMode() !== 'complete';
  timeline.closest('.check-field').classList.toggle('setting-disabled', timeline.disabled);
  const subtitles = document.querySelector('#export-subtitles');
  subtitles.disabled = !needsSpeech;
  subtitles.closest('.check-field').classList.toggle('setting-disabled', !needsSpeech);
  const review = document.querySelector('#review-transcript');
  const reviewField = document.querySelector('#review-transcript-field');
  const needsWord = selectedMode() === 'complete';
  reviewField.hidden = !needsWord;
  review.disabled = !needsWord;
  reviewField.classList.toggle('setting-disabled', !needsWord);
  document.querySelector('#visual-analysis-field').hidden = selectedMode() !== 'complete';
  document.querySelector('#visual-analysis-note').textContent = remote
    ? 'Se marcar, o texto dos slides também será enviado à empresa escolhida após sua confirmação. As imagens ficam no computador.'
    : 'O aplicativo lê o texto das imagens e usa esse conteúdo no resumo. Confira as palavras reconhecidas nas capturas.';
  updateAction();
}

function updateAction() {
  const mode = selectedMode();
  const llmMode = ['clean', 'summary', 'complete'].includes(mode);
  const needsSpeech = mode !== 'screenshots';
  const needsVisual = ['screenshots', 'complete'].includes(mode);
  updateHardwareAdvice();
  const selectedLlmReady = selectedLlmBackend() === 'remote' ? remoteAiConfig.configured && !remoteConfigIsDirty() : true;
  const gpuUnavailable = needsSpeech && document.querySelector('#device').value === 'cuda' && !capabilities.cudaAvailable;
  const hasVideo = [...files.values()].some((file) => /\.(mp4|m4v|mov|mkv|avi|webm)$/i.test(file.name));
  const supportedMode = ['transcript', 'clean', 'summary', 'screenshots', 'complete'].includes(mode);
  const checks = [
    { label: `${files.size} gravação${files.size === 1 ? '' : 'ões'} selecionada${files.size === 1 ? '' : 's'}`, ok: files.size > 0 },
    { label: outputSelected ? 'Pasta de saída pronta' : 'Escolha a pasta de saída', ok: outputSelected },
    { label: !needsSpeech ? 'Capturas não precisam do mecanismo de fala' : capabilities.verificationDelayed ? 'Mecanismo de fala será conferido durante o processamento' : capabilities.transcriptionReady ? 'Mecanismo de reconhecimento de fala pronto' : 'Mecanismo local de fala não está pronto', ok: !needsSpeech || Boolean(capabilities.transcriptionReady) },
    { label: !needsVisual ? 'Componentes de imagens e Word não necessários' : capabilities.visualReady ? 'Componentes de imagens e Word prontos' : 'Instale os componentes de imagens e Word', ok: !needsVisual || Boolean(capabilities.visualReady) },
    { label: mode !== 'screenshots' || hasVideo ? 'Tipo de arquivo adequado' : 'Selecione pelo menos um arquivo de vídeo', ok: mode !== 'screenshots' || hasVideo },
    { label: !llmMode ? 'Este resultado não precisa de IA para texto' : selectedLlmBackend() === 'remote' ? (remoteAiConfig.configured && !remoteConfigIsDirty() ? `Serviço de IA configurado: ${remoteAiConfig.providerName}` : 'Salve novamente as alterações da API') : (capabilities.localLlm?.ready ? 'IA local pronta' : 'IA local será conferida ao iniciar; você autoriza qualquer transferência'), ok: !llmMode || Boolean(selectedLlmReady) },
    { label: !needsSpeech ? 'Dispositivo de fala não necessário' : document.querySelector('#device').value !== 'cuda' ? 'Dispositivo de fala disponível' : 'CUDA NVIDIA disponível', ok: !gpuUnavailable },
    { label: supportedMode ? 'Tipo de resultado disponível' : 'Este tipo de resultado ainda está em desenvolvimento', ok: supportedMode },
  ];
  const canStart = checks.every((item) => item.ok) && !isRunning;
  startButton.disabled = !canStart;
  document.querySelector('#readiness-list').replaceChildren(...checks.map((item) => {
    const row = document.createElement('li');
    row.className = item.ok ? 'ready-item ready' : 'ready-item missing';
    const mark = document.createElement('span');
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = item.ok ? '✓' : '•';
    const text = document.createElement('span');
    text.textContent = item.label;
    row.append(mark, text);
    return row;
  }));
  const help = document.querySelector('#blocker-help');
  const blockers = checks.filter((item) => !item.ok);
  help.hidden = blockers.length === 0;
  const guidance = [];
  if (!files.size) guidance.push({ message: 'Adicione pelo menos um áudio ou vídeo.', step: 1, action: 'Abrir Gravações' });
  if (!outputSelected) guidance.push({ message: 'Escolha a pasta de destino dos arquivos gerados.', step: 1, action: 'Escolher destino' });
  if (needsSpeech && !capabilities.transcriptionReady) guidance.push({ message: capabilities.speechMessage || 'O mecanismo local de fala ainda não está disponível.', step: 3, action: 'Ver Recursos' });
  if (needsVisual && !capabilities.visualReady) guidance.push({ message: capabilities.packaged ? 'Os componentes de imagens e Word do instalador não iniciaram. Reinstale o ScribaOWS.' : 'Para capturas e DOCX, execute .\\scripts\\setup-local.ps1 no PowerShell e reinicie o aplicativo.', step: 3, action: 'Ver Recursos' });
  if (mode === 'screenshots' && !hasVideo) guidance.push({ message: 'O modo Capturas precisa de uma gravação com vídeo.', step: 1, action: 'Escolher vídeo' });
  if (llmMode && !selectedLlmReady && selectedLlmBackend() === 'remote') guidance.push({ message: 'O modo escolhido precisa de uma API. Em Recursos, configure provedor, modelo e chave; o envio de texto pede confirmação antes de cada tarefa.', step: 3, action: 'Configurar API' });
  if (gpuUnavailable) guidance.push({ message: 'CUDA não está disponível. Em Recursos, escolha Automático ou CPU, ou instale os componentes NVIDIA.', step: 3, action: 'Ajustar dispositivo' });
  if (!supportedMode) guidance.push({ message: 'Escolha um tipo de resultado válido.', step: 2, action: 'Escolher resultado' });
  help.replaceChildren(...guidance.map((item) => {
    const row = document.createElement('div');
    row.className = 'blocker-row';
    const message = document.createElement('p');
    message.textContent = item.message;
    const jump = document.createElement('button');
    jump.type = 'button';
    jump.className = 'button button-small';
    jump.textContent = item.action;
    jump.addEventListener('click', () => showWizardStep(item.step));
    row.append(message, jump);
    return row;
  }));
  const engineStatus = document.querySelector('#speech-engine-status');
  const engineHelp = document.querySelector('#speech-engine-help');
  engineStatus.classList.toggle('engine-ready', !needsSpeech || Boolean(capabilities.transcriptionReady));
  engineStatus.classList.toggle('engine-missing', needsSpeech && !capabilities.transcriptionReady);
  engineStatus.textContent = !needsSpeech ? 'Reconhecimento de fala: não necessário para capturas' : capabilities.verificationDelayed ? 'Reconhecimento de fala: carregamento lento; tentativa disponível' : capabilities.transcriptionReady ? 'Reconhecimento de fala: pronto' : 'Reconhecimento de fala: não carregou';
  engineHelp.textContent = !needsSpeech
    ? 'As imagens são extraídas localmente do vídeo, sem transcrição e sem modelo de linguagem.'
    : `${capabilities.speechMessage || 'Verificando o mecanismo local de fala.'} ${capabilities.whisperVulkanReady ? 'No modo Automático, NVIDIA usa CUDA quando disponível; outras GPUs compatíveis podem usar Vulkan, com CPU como alternativa.' : 'Este ambiente ainda não tem o componente Vulkan preparado; o modo Automático usa NVIDIA ou CPU.'}`;
  const visualStatus = document.querySelector('#visual-engine-status');
  visualStatus.hidden = !needsVisual;
  visualStatus.classList.toggle('engine-ready', Boolean(capabilities.visualReady));
  visualStatus.classList.toggle('engine-missing', !capabilities.visualReady);
  visualStatus.textContent = capabilities.visualReady ? 'Extração de imagens e Word: pronto' : capabilities.packaged ? 'Extração de imagens e Word: componente do instalador não carregou' : 'Extração de imagens e Word: instale com .\\scripts\\setup-local.ps1';
  document.querySelector('#review-summary').textContent = `Resultado: ${mode === 'clean' ? 'Transcrição limpa' : mode === 'summary' ? 'Resumo e pautas' : mode === 'complete' ? 'Completo' : mode === 'screenshots' ? 'Capturas da apresentação' : 'Transcrição'} · ${files.size} arquivo(s) · destino: ${outputSelected ? outputName.textContent : 'não escolhido'}.`;
  const gpu = capabilities.gpuName || 'GPU NVIDIA não identificada';
  const speechPlan = !needsSpeech ? 'não necessária' : document.querySelector('#device').value === 'cpu' ? 'CPU' : document.querySelector('#device').value === 'cuda' ? `NVIDIA CUDA: ${gpu}` : capabilities.cudaAvailable ? `NVIDIA CUDA: ${gpu}, com CPU se necessário` : capabilities.whisperVulkanReady ? 'Vulkan automático (GPU compatível ou CPU)' : 'CPU';
  const languagePlan = !llmMode ? 'não necessária' : selectedLlmBackend() === 'remote' ? `API remota: ${remoteAiConfig.providerName || 'a configurar'}` : document.querySelector('#llm-device').value === 'cpu' ? 'CPU' : `Vulkan automático: ${capabilities.gpuName || 'GPU se detectada'}, ou CPU`;
  const visualTransfer = mode === 'complete' && selectedLlmBackend() === 'remote' && document.querySelector('#include-visual-text').checked
    ? ' Texto OCR dos slides também será enviado à API após confirmação; as imagens permanecerão locais.'
    : '';
  document.querySelector('#review-hardware').textContent = `Dispositivos planejados — Fala: ${speechPlan}. IA: ${languagePlan}. O uso efetivo aparece durante o processo.${visualTransfer}`;
  const activePage = currentWizardStep === 4;
  startButton.hidden = !activePage;
  nextStepButton.hidden = activePage;
  backStepButton.disabled = currentWizardStep === 1 || isRunning;
  nextStepButton.disabled = isRunning;
  for (const button of wizardTimeline) button.disabled = isRunning;
  nextStepButton.innerHTML = currentWizardStep === 3 ? 'Revisar <span aria-hidden="true">→</span>' : 'Próximo <span aria-hidden="true">→</span>';
}

function showWizardStep(step) {
  closeHelp();
  currentWizardStep = Math.max(1, Math.min(4, step));
  for (const page of wizardPages) page.hidden = Number(page.dataset.wizardStep) !== currentWizardStep;
  for (const button of wizardTimeline) {
    const number = Number(button.dataset.goStep);
    button.classList.toggle('active', number === currentWizardStep);
    button.classList.toggle('visited', number < currentWizardStep);
    if (number === currentWizardStep) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  }
  const prompts = {
    1: 'Selecione as gravações e a pasta onde deseja salvar o resultado.',
    2: 'Escolha o tipo de material que deseja gerar.',
    3: 'Escolha a qualidade, o idioma e onde a IA deve trabalhar. O aplicativo pedirá autorização para baixar modelos.',
    4: 'Revise os requisitos. Se algo impedir o início, esta tela informa como corrigir.',
  };
  wizardFeedback.textContent = prompts[currentWizardStep];
  updateAction();
  document.querySelector('.wizard-timeline').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

wizardTimeline.forEach((button) => button.addEventListener('click', () => showWizardStep(Number(button.dataset.goStep))));
backStepButton.addEventListener('click', () => showWizardStep(currentWizardStep - 1));
nextStepButton.addEventListener('click', () => {
  if (currentWizardStep === 1 && !files.size) {
    wizardFeedback.textContent = 'Primeiro escolha ao menos um áudio ou vídeo.';
    chooseFiles.focus();
    return;
  }
  if (currentWizardStep === 1 && !outputSelected) {
    wizardFeedback.textContent = 'Agora escolha a pasta de saída para os resultados.';
    chooseOutput.focus();
    return;
  }
  showWizardStep(currentWizardStep + 1);
});

function reorderFiles(ids) {
  const reordered = new Map();
  for (const id of ids) if (files.has(id)) reordered.set(id, files.get(id));
  for (const [id, file] of files) if (!reordered.has(id)) reordered.set(id, file);
  files.clear();
  for (const pair of reordered) files.set(...pair);
}

function renderFiles() {
  fileList.replaceChildren();
  const entries = [...files.entries()];
  entries.forEach(([id, file], index) => {
    const row = document.createElement('li');
    row.className = 'file-item';
    const number = document.createElement('span');
    number.className = 'file-number';
    number.textContent = String(index + 1).padStart(2, '0');
    const name = document.createElement('span');
    name.className = 'file-name';
    name.textContent = file.name;
    const size = document.createElement('span');
    size.className = 'file-size';
    size.textContent = formatSize(file.size);
    const controls = document.createElement('span');
    controls.className = 'file-controls';
    const moveUp = document.createElement('button');
    moveUp.type = 'button';
    moveUp.className = 'icon-button';
    moveUp.setAttribute('aria-label', `Mover ${file.name} para cima`);
    moveUp.textContent = '↑';
    moveUp.disabled = index === 0 || isRunning;
    moveUp.addEventListener('click', () => {
      const ids = entries.map(([key]) => key);
      [ids[index - 1], ids[index]] = [ids[index], ids[index - 1]];
      reorderFiles(ids);
      renderFiles();
    });
    const moveDown = document.createElement('button');
    moveDown.type = 'button';
    moveDown.className = 'icon-button';
    moveDown.setAttribute('aria-label', `Mover ${file.name} para baixo`);
    moveDown.textContent = '↓';
    moveDown.disabled = index === entries.length - 1 || isRunning;
    moveDown.addEventListener('click', () => {
      const ids = entries.map(([key]) => key);
      [ids[index], ids[index + 1]] = [ids[index + 1], ids[index]];
      reorderFiles(ids);
      renderFiles();
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'icon-button remove-file';
    remove.setAttribute('aria-label', `Remover ${file.name}`);
    remove.textContent = '×';
    remove.disabled = isRunning;
    remove.addEventListener('click', async () => {
      await window.localApp.forgetMedia(id);
      files.delete(id);
      renderFiles();
      updateAction();
    });
    controls.append(moveUp, moveDown, remove);
    row.append(number, name, size, controls);
    fileList.append(row);
  });
  const count = files.size;
  fileCount.textContent = count === 0 ? 'Nenhum arquivo selecionado' : `${count} arquivo${count === 1 ? '' : 's'} selecionado${count === 1 ? '' : 's'}`;
}

chooseFiles.addEventListener('click', async () => {
  chooseFiles.disabled = true;
  try {
    const selected = await window.localApp.selectMedia();
    for (const file of selected) files.set(file.id, file);
    renderFiles();
    updateLlmBackendPanels();
  } catch {
    wizardFeedback.textContent = 'Não foi possível abrir o seletor. Tente novamente; nenhum arquivo foi enviado.';
  } finally {
    chooseFiles.disabled = false;
    updateAction();
  }
});

chooseOutput.addEventListener('click', async () => {
  chooseOutput.disabled = true;
  try {
    const name = await window.localApp.selectOutput();
    if (name) {
      outputName.textContent = name;
      outputSelected = true;
      capabilities.hardware = await window.localApp.getDiagnostics().catch(() => capabilities.hardware);
    }
    updateAction();
  } catch {
    outputName.textContent = 'Não foi possível acessar a pasta';
  } finally {
    chooseOutput.disabled = false;
    updateAction();
  }
});

for (const option of modeOptions) {
  option.addEventListener('change', () => {
    for (const item of modeOptions) item.classList.toggle('selected', item.querySelector('input').checked);
    updateLlmBackendPanels();
  });
}

for (const option of document.querySelectorAll('input[name="llm-backend"]')) option.addEventListener('change', () => {
  document.querySelector('#include-visual-text').checked = selectedLlmBackend() === 'local';
  updateLlmBackendPanels();
});

function updateRemoteProviderFields() {
  const provider = document.querySelector('#remote-provider').value;
  const custom = provider === 'custom';
  document.querySelector('#remote-endpoint-field').hidden = !custom;
  document.querySelector('#remote-protocol-field').hidden = !custom && provider !== 'opencode';
  document.querySelector('#opencode-model-catalog').hidden = provider !== 'opencode';
}

function remoteFormFingerprint() {
  return JSON.stringify([
    document.querySelector('#remote-provider').value,
    document.querySelector('#remote-protocol').value,
    document.querySelector('#remote-endpoint').value.trim(),
    document.querySelector('#remote-model').value.trim(),
  ]);
}

function remoteConfigIsDirty() {
  return Boolean(document.querySelector('#remote-api-key').value) || (remoteSavedFingerprint !== null && remoteFormFingerprint() !== remoteSavedFingerprint);
}

function updateRemoteTestButton() {
  document.querySelector('#test-remote-ai').disabled = !remoteAiConfig.configured || remoteConfigIsDirty();
}
document.querySelector('#remote-provider').addEventListener('change', () => {
  document.querySelector('#remote-model').value = '';
  document.querySelector('#remote-ai-status').textContent = 'Escolha um modelo e informe a chave do provedor selecionado.';
  updateRemoteProviderFields();
  updateRemoteTestButton();
  updateAction();
});
for (const selector of ['#remote-protocol', '#remote-endpoint', '#remote-model', '#remote-api-key']) {
  document.querySelector(selector).addEventListener('input', () => { updateRemoteTestButton(); updateAction(); });
  document.querySelector(selector).addEventListener('change', () => { updateRemoteTestButton(); updateAction(); });
}

function readableIpcError(error, fallback) {
  return (error?.message || fallback).replace(/^Error invoking remote method '[^']+': Error: /, '');
}

document.querySelector('#load-opencode-models').addEventListener('click', async () => {
  const button = document.querySelector('#load-opencode-models');
  const list = document.querySelector('#opencode-model-list');
  const status = document.querySelector('#opencode-model-status');
  button.disabled = true;
  status.textContent = 'Consultando o catálogo público do OpenCode…';
  try {
    const models = await window.localApp.listOpenCodeModels();
    const current = document.querySelector('#remote-model').value.trim();
    list.replaceChildren(new Option('Selecione um modelo compatível', ''));
    for (const model of models) {
      const protocolName = model.protocol === 'anthropic' ? 'Messages' : model.protocol === 'gemini' ? 'Gemini' : 'Chat Completions';
      const option = new Option(`${model.name} (${model.id}) — ${model.externalAvailable ? protocolName : 'grátis: indisponível fora do OpenCode'}`, model.id);
      option.disabled = !model.externalAvailable;
      option.dataset.protocol = model.protocol;
      list.add(option);
    }
    list.disabled = models.every((model) => !model.externalAvailable);
    if ([...list.options].some((option) => option.value === current && !option.disabled)) list.value = current;
    status.textContent = `${models.filter((model) => model.externalAvailable).length} modelos compatíveis disponíveis para seleção. A lista não confirma saldo ou permissão da sua chave; consulte a conta OpenCode antes de processar.`;
  } catch (error) {
    status.textContent = readableIpcError(error, 'Não foi possível carregar os modelos.');
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#opencode-model-list').addEventListener('change', (event) => {
  const option = event.target.selectedOptions[0];
  if (!option?.value) return;
  document.querySelector('#remote-model').value = option.value;
  document.querySelector('#remote-protocol').value = option.dataset.protocol;
  document.querySelector('#remote-ai-status').textContent = `Modelo ${option.value} selecionado. Informe a chave e salve a configuração.`;
});

document.querySelector('#save-remote-ai').addEventListener('click', async () => {
  const saveButton = document.querySelector('#save-remote-ai');
  const status = document.querySelector('#remote-ai-status');
  const apiKeyInput = document.querySelector('#remote-api-key');
  const modelInput = document.querySelector('#remote-model');
  const model = modelInput.value.trim();
  if (!model) {
    status.textContent = 'Escolha um modelo na lista do OpenCode ou informe o identificador do modelo antes de salvar.';
    modelInput.focus();
    return;
  }
  if (!/^[A-Za-z0-9._:/-]{1,160}$/.test(model)) {
    status.textContent = 'O identificador do modelo contém caracteres não permitidos.';
    modelInput.focus();
    return;
  }
  if (!apiKeyInput.value.trim()) {
    status.textContent = 'Informe a chave de API antes de salvar.';
    apiKeyInput.focus();
    return;
  }
  saveButton.disabled = true;
  try {
    const config = await window.localApp.saveRemoteAiConfig({
      provider: document.querySelector('#remote-provider').value,
      model,
      apiKey: apiKeyInput.value,
      endpoint: document.querySelector('#remote-endpoint').value.trim(),
      protocol: document.querySelector('#remote-protocol').value,
    });
    apiKeyInput.value = '';
    remoteAiConfig = config;
    remoteSavedFingerprint = remoteFormFingerprint();
    status.textContent = `Configurado: ${config.providerName}, modelo ${config.model}. A chave foi protegida pelo sistema.`;
    document.querySelector('#delete-remote-ai').hidden = false;
    updateRemoteTestButton();
    updateAction();
  } catch (error) {
    status.textContent = readableIpcError(error, 'Não foi possível proteger a configuração.');
  } finally {
    saveButton.disabled = false;
  }
});

document.querySelector('#test-remote-ai').addEventListener('click', async () => {
  if (!window.confirm('O teste enviará apenas uma mensagem curta ao provedor salvo, sem gravações ou transcrições. O provedor pode cobrar esse uso. Deseja continuar?')) return;
  const button = document.querySelector('#test-remote-ai');
  const status = document.querySelector('#remote-ai-status');
  button.disabled = true;
  status.textContent = 'Testando a conexão com o provedor…';
  try {
    await window.localApp.testRemoteAiConfig();
    status.textContent = `Conexão confirmada com ${remoteAiConfig.providerName}. Nenhuma mídia ou transcrição foi enviada.`;
  } catch (error) {
    status.textContent = readableIpcError(error, 'Não foi possível confirmar a conexão. Confira modelo, chave, rede e cota.');
  } finally { updateRemoteTestButton(); }
});

document.querySelector('#delete-remote-ai').addEventListener('click', async () => {
  const status = document.querySelector('#remote-ai-status');
  const deleteButton = document.querySelector('#delete-remote-ai');
  deleteButton.disabled = true;
  try {
    remoteAiConfig = await window.localApp.deleteRemoteAiConfig();
    remoteSavedFingerprint = null;
    status.textContent = 'Configuração remota removida.';
    deleteButton.hidden = true;
    updateAction();
    updateRemoteTestButton();
  } catch (error) {
    status.textContent = error.message || 'Não foi possível remover a configuração.';
  } finally {
    deleteButton.disabled = false;
  }
});

document.querySelector('#device').addEventListener('change', updateAction);
document.querySelector('#model').addEventListener('change', updateAction);
document.querySelector('#include-visual-text').addEventListener('change', updateAction);
document.querySelector('#llm-device').addEventListener('change', updateAction);
document.querySelector('#recheck-engines').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  button.textContent = 'Verificando…';
  try {
    const refreshed = await window.localApp.recheckComponents();
    capabilities = { ...capabilities, ...refreshed };
    updateAction();
  } catch {
    document.querySelector('#speech-engine-help').textContent = 'Não foi possível verificar agora. Você ainda pode iniciar e conferir o mecanismo durante o processamento.';
  } finally {
    button.disabled = false;
    button.textContent = 'Verificar componentes novamente';
  }
});

async function loadReviewPage(number) {
  const page = await window.localApp.getReviewPage(number);
  currentReviewPage = page;
  transcriptReviewLines.replaceChildren(...page.items.map((item) => {
    const row = document.createElement('label');
    row.className = 'transcript-review-row';
    const stamp = document.createElement('span');
    stamp.textContent = item.timestamp;
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 10000;
    input.value = item.text;
    input.dataset.index = item.index;
    input.setAttribute('aria-label', `Texto em ${item.timestamp}`);
    row.append(stamp, input);
    return row;
  }));
  document.querySelector('#transcript-review-page').textContent = `Página ${page.page + 1} de ${page.pageCount} · ${page.total} segmentos`;
  document.querySelector('#review-previous').disabled = page.page === 0;
  document.querySelector('#review-next').disabled = page.page + 1 >= page.pageCount;
}

async function saveCurrentReviewPage() {
  if (!currentReviewPage) return;
  const edits = [...transcriptReviewLines.querySelectorAll('input')].map((input) => ({ index: Number(input.dataset.index), text: input.value }));
  await window.localApp.saveReviewPage(currentReviewPage.page, edits);
}

async function reviewAction(callback) {
  if (reviewBusy || !currentReviewPage) return;
  reviewBusy = true;
  try {
    await saveCurrentReviewPage();
    await callback();
    document.querySelector('#transcript-review-status').textContent = 'Correções desta página salvas localmente.';
  } catch (error) {
    transcriptReviewPanel.hidden = false;
    document.querySelector('#transcript-review-status').textContent = readableIpcError(error, 'Não foi possível salvar a revisão.');
  } finally { reviewBusy = false; }
}

document.querySelector('#review-previous').addEventListener('click', () => reviewAction(() => loadReviewPage(currentReviewPage.page - 1)));
document.querySelector('#review-next').addEventListener('click', () => reviewAction(() => loadReviewPage(currentReviewPage.page + 1)));
document.querySelector('#review-finish').addEventListener('click', () => reviewAction(async () => {
  transcriptReviewPanel.hidden = true;
  await window.localApp.finishReview();
  currentReviewPage = null;
}));

function speechShare() {
  const review = reviewActive();
  return currentJobMode() === 'transcript' ? review ? 90 : 100 : currentJobMode() === 'complete' ? review ? 50 : 55 : review ? 65 : 70;
}

window.localApp.onTranscriptionProgress((event) => {
  progressPanel.hidden = false;
  const message = document.querySelector('#progress-message');
  if (event.type === 'status') message.textContent = event.message;
  if (event.type === 'canceling') message.textContent = event.message;
  if (event.type === 'canceled') { progressPhase = 'canceled'; message.textContent = event.message; }
  if (event.type === 'canceled') { transcriptReviewPanel.hidden = true; currentReviewPage = null; }
  if (event.type === 'review-start') {
    progressPhase = 'review';
    message.textContent = `Aguardando revisão da gravação ${event.index} de ${event.count}.`;
    document.querySelector('#transcript-review-status').textContent = `Gravação ${event.index} de ${event.count}. Revise os ${event.total} segmentos e clique em Salvar correções e continuar.`;
    transcriptReviewPanel.hidden = false;
    loadReviewPage(0).catch((error) => { document.querySelector('#transcript-review-status').textContent = readableIpcError(error, 'Não foi possível abrir a revisão.'); });
    transcriptReviewPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  if (event.type === 'review-progress') {
    const reviewEnd = currentJobMode() === 'transcript' ? 100 : currentJobMode() === 'complete' ? 55 : 70;
    setOverallProgress(speechShare() + (reviewEnd - speechShare()) * event.completed / Math.max(1, event.total));
    message.textContent = `Revisão da gravação ${event.completed} de ${event.total} concluída.`;
  }
  if (event.device === 'cuda' || event.device === 'cpu' || event.device === 'vulkan') {
    document.querySelector('#speech-device-flag').textContent = event.device === 'cuda' ? `Fala: GPU ${event.gpuName || capabilities.gpuName || 'NVIDIA'} (CUDA)` : event.device === 'vulkan' ? `Fala: GPU ${event.gpuName || 'Vulkan'}` : 'Fala: CPU';
  }
  if (event.type === 'device-info' && event.phase === 'speech') {
    document.querySelector('#speech-device-flag').textContent = event.device === 'vulkan' ? `Fala: GPU ${event.gpuName || 'Vulkan'}` : event.device === 'cpu' ? 'Fala: CPU' : 'Fala: dispositivo não confirmado';
  }
  if (event.type === 'model-download') {
    message.textContent = `${event.message || 'Baixando modelo local de fala…'} ${event.percent}%`;
    setOverallProgress(Math.min(8, event.percent * 0.08));
  }
  if (event.type === 'file-start') {
    progressPhase = 'speech';
    fileStartedAt = Date.now();
    speechPercent = 0;
    message.textContent = `Transcrevendo gravação ${event.index} de ${event.count}…`;
    setOverallProgress((event.index - 1) / event.count * speechShare());
  }
  if (event.type === 'progress') {
    speechPercent = event.percent;
    message.textContent = `Transcrevendo gravação ${event.index} de ${event.count}… ${event.percent}%`;
    setOverallProgress(((event.index - 1) + event.percent / 100) / event.count * speechShare());
  }
  if (event.type === 'speech-complete') {
    setOverallProgress(speechShare());
    message.textContent = reviewActive() ? 'Transcrição concluída. Aguardando sua revisão.' : currentJobMode() === 'complete' ? 'Transcrição concluída. Procurando texto nos slides.' : 'Transcrição concluída. Preparando a análise.';
  }
  if (event.type === 'analysis-loading') {
    progressPhase = 'loading';
    message.textContent = event.message;
  }
  if (event.type === 'analysis-start') {
    progressPhase = 'analysis';
    analysisStartedAt = Date.now();
    analysisTotal = event.total;
    analysisCompleted = 0;
    if (selectedLlmBackend() === 'remote') document.querySelector('#language-device-flag').textContent = `IA: remota (${remoteAiConfig.providerName})`;
  }
  if (event.type === 'analysis-progress') {
    analysisCompleted = event.completed;
    analysisTotal = event.total;
    setOverallProgress((currentJobMode() === 'complete' ? 75 : 70) + (currentJobMode() === 'complete' ? 20 : 30) * event.completed / Math.max(1, event.total));
    message.textContent = `Análise: etapa ${event.completed} de ${event.total} concluída.`;
  }
  if (event.type === 'visual-start') {
    progressPhase = 'visual';
    visualStartedAt = Date.now();
    visualPercent = 0;
    setOverallProgress(currentJobMode() === 'complete' ? 55 : 0);
    message.textContent = 'Extraindo capturas e lendo texto dos slides localmente…';
  }
  if (event.type === 'visual-progress') {
    progressPhase = 'visual';
    if (!visualStartedAt) visualStartedAt = Date.now();
    visualPercent = Math.min(100, Math.round(((event.index - 1) + event.seconds / Math.max(event.duration, 0.1)) / event.count * 100));
    setOverallProgress((currentJobMode() === 'complete' ? 55 : 0) + visualPercent * (currentJobMode() === 'complete' ? 0.2 : 1));
    message.textContent = `Capturando imagens da gravação ${event.index} de ${event.count}… ${visualPercent}%`;
  }
  if (event.type === 'capture-complete') message.textContent = `Imagens da gravação ${event.index} de ${event.count} salvas. Total: ${event.captures}.`;
  if (event.type === 'document-start') {
    progressPhase = 'document';
    setOverallProgress(95);
    message.textContent = 'Montando o documento Word com capturas e texto da tela…';
  }
  if (event.type === 'device-info' && event.phase === 'language') {
    document.querySelector('#language-device-flag').textContent = event.device === 'gpu' ? `Gemma: GPU ${event.gpuName || 'Vulkan'} (${event.offloadedLayers} camadas)` : event.device === 'cpu' ? 'Gemma: CPU' : 'Gemma: uso de GPU não confirmado';
  }
  if (event.type === 'complete') {
    progressPhase = 'done';
    cancelButton.hidden = true;
    message.textContent = event.message || `${event.count} transcrição${event.count === 1 ? '' : 'ões'} concluída${event.count === 1 ? '' : 's'}. Confira a pasta de saída.`;
    setOverallProgress(100);
  }
  if (event.type === 'error') { progressPhase = 'failed'; jobErrorMessage = event.message; message.textContent = event.message; errorReportButton.hidden = false; }
  updateTiming();
});

cancelButton.addEventListener('click', async () => {
  if (!isRunning || cancelRequested) return;
  cancelRequested = true;
  cancelButton.disabled = true;
  cancelButton.textContent = 'Interrompendo…';
  document.querySelector('#progress-message').textContent = 'Interrompendo o processamento…';
  try {
    let accepted = false;
    for (let attempt = 0; attempt < 10 && isRunning && !accepted; attempt += 1) {
      accepted = Boolean((await window.localApp.cancelTranscription()).accepted);
      if (!accepted) await new Promise((resolve) => setTimeout(resolve, 150));
    }
    if (!accepted && isRunning) throw new Error('Ainda não foi possível interromper. Tente novamente.');
  } catch (error) {
    cancelRequested = false;
    cancelButton.disabled = false;
    cancelButton.textContent = 'Interromper processo';
    document.querySelector('#progress-message').textContent = error.message || 'Não foi possível interromper. Tente novamente.';
  }
});

window.localApp.onLanguageModelProgress((event) => {
  progressPanel.hidden = false;
  const message = document.querySelector('#progress-message');
  if (event.type === 'status') {
    if (progressPhase !== 'download') configureProgressTimeline('download');
    progressPhase = 'download';
    message.textContent = event.message;
  }
  if (event.type === 'download') {
    message.textContent = `Baixando ${event.label}: ${event.percent}%`;
    setOverallProgress(event.label === 'runtime' ? event.percent * 0.01 : 1 + event.percent * 0.99);
  }
  if (event.type === 'complete') {
    message.textContent = event.message;
    capabilities.localLlm = { ready: true };
    configureProgressTimeline(currentJobMode());
    progressPhase = 'speech';
  }
  if (event.type === 'error') message.textContent = event.message;
});

startButton.addEventListener('click', async () => {
  if (startButton.disabled) return;
  activeJobOptions = {
    ids: [...files.keys()],
    mode: selectedMode(),
    llmBackend: selectedLlmBackend(),
    device: document.querySelector('#device').value,
    model: document.querySelector('#model').value,
    language: document.querySelector('#language').value,
    llmDevice: document.querySelector('#llm-device').value,
    joinTimeline: document.querySelector('#join-timeline').checked,
    includeVisualText: document.querySelector('#include-visual-text').checked,
    exportSubtitles: document.querySelector('#export-subtitles').checked,
    reviewTranscript: selectedMode() === 'complete' && document.querySelector('#review-transcript').checked,
  };
  configureProgressTimeline(activeJobOptions.mode);
  cancelRequested = false;
  isRunning = true;
  jobStartedAt = Date.now();
  progressPhase = currentJobMode() === 'screenshots' ? 'visual' : 'speech';
  fileStartedAt = 0;
  analysisStartedAt = 0;
  speechPercent = 0;
  analysisCompleted = 0;
  analysisTotal = 0;
  visualStartedAt = currentJobMode() === 'screenshots' ? Date.now() : 0;
  visualPercent = 0;
  jobErrorMessage = null;
  errorReportButton.hidden = true;
  startButton.disabled = true;
  chooseFiles.disabled = true;
  chooseOutput.disabled = true;
  cancelButton.hidden = false;
  cancelButton.disabled = false;
  cancelButton.textContent = 'Interromper processo';
  startButton.textContent = 'Processando…';
  wizardFeedback.textContent = currentJobMode() === 'clean' ? 'Transcrevendo e limpando…' : currentJobMode() === 'summary' ? 'Transcrevendo e preparando pautas…' : currentJobMode() === 'screenshots' ? 'Extraindo capturas…' : currentJobMode() === 'complete' ? 'Preparando relatório completo…' : 'Transcrição em andamento…';
  progressPanel.hidden = false;
  document.querySelector('#progress-message').textContent = currentJobMode() === 'screenshots' ? 'Abrindo vídeo para extrair imagens…' : 'Preparando o modelo de fala…';
  setOverallProgress(0);
  document.querySelector('#speech-device-flag').textContent = currentJobMode() === 'screenshots' ? 'Capturas: CPU' : 'Fala: detectando dispositivo…';
  document.querySelector('#language-device-flag').textContent = ['transcript', 'screenshots'].includes(currentJobMode()) ? 'IA: não necessária' : activeJobOptions.llmBackend === 'remote' ? 'IA: remota, aguardando' : 'Gemma: aguardando';
  updateTiming();
  renderFiles();
  updateAction();
  let completedSuccessfully = false;
  try {
    const result = await window.localApp.startTranscription(activeJobOptions);
    completedSuccessfully = result?.completed === true;
    if (result?.canceled) {
      progressPhase = 'canceled';
      document.querySelector('#progress-message').textContent = result.message || (result.interrupted
        ? 'Processamento interrompido. Arquivos já concluídos podem permanecer na pasta de saída.'
        : 'Operação cancelada antes do processamento.');
    }
  } catch (error) {
    progressPhase = cancelRequested ? 'canceled' : 'failed';
    jobErrorMessage = jobErrorMessage || error.message || 'Falha sem mensagem detalhada.';
    errorReportButton.hidden = progressPhase !== 'failed';
    document.querySelector('#progress-message').textContent = cancelRequested
      ? 'Processamento interrompido. Arquivos já concluídos podem permanecer na pasta de saída.'
      : jobErrorMessage || (error.message || 'O processamento falhou.').replace(/^Error invoking remote method '[^']+': Error: /, '');
  } finally {
    isRunning = false;
    transcriptReviewPanel.hidden = true;
    currentReviewPage = null;
    cancelRequested = false;
    cancelButton.hidden = true;
    if (progressPhase === 'done') document.querySelector('#progress-eta').textContent = `Tempo total: ${formatTime((Date.now() - jobStartedAt) / 1000)}.`;
    if (progressPhase === 'failed') document.querySelector('#progress-eta').textContent = `Interrompido após ${formatTime((Date.now() - jobStartedAt) / 1000)}.`;
    if (progressPhase === 'canceled') document.querySelector('#progress-eta').textContent = 'Processamento cancelado.';
    chooseFiles.disabled = false;
    chooseOutput.disabled = false;
    startButton.innerHTML = 'Iniciar processamento <span aria-hidden="true">→</span>';
    if (completedSuccessfully) {
      try { await showCompletionDialog(); }
      catch (error) {
        document.querySelector('#progress-message').textContent = `Processamento concluído. ${readableIpcError(error, 'Não foi possível abrir a pasta de saída.')}`;
      }
    }
    activeJobOptions = null;
    renderFiles();
    updateAction();
  }
});

window.localApp.getCapabilities().then((state) => {
  capabilities = state;
  outputSelected = Boolean(state.outputAvailable);
  outputName.textContent = state.outputLabel || 'Pasta Documentos indisponível; escolha outro destino';
  remoteAiConfig = state.remoteAi || { configured: false };
  if (remoteAiConfig.configured) {
    document.querySelector('#remote-provider').value = remoteAiConfig.provider;
    document.querySelector('#remote-model').value = remoteAiConfig.model;
    if (remoteAiConfig.endpoint) document.querySelector('#remote-endpoint').value = remoteAiConfig.endpoint;
    if (remoteAiConfig.protocol) document.querySelector('#remote-protocol').value = remoteAiConfig.protocol;
    updateRemoteProviderFields();
    remoteSavedFingerprint = remoteFormFingerprint();
    document.querySelector('#remote-ai-status').textContent = `Configurado: ${remoteAiConfig.providerName}, modelo ${remoteAiConfig.model}. A chave está protegida pelo sistema.`;
    document.querySelector('#delete-remote-ai').hidden = false;
    updateRemoteTestButton();
  }
  if (!state.transcriptionReady) {
    document.querySelector('#ai-note').innerHTML = '<span class="info-icon" aria-hidden="true">i</span><span>O reconhecimento de fala roda localmente e não exige chave. Instale o mecanismo com o comando indicado abaixo. O envio remoto de texto OCR dos slides exige a opção específica no modo Completo e confirmação.</span>';
  }
  updateAction();
}).catch(() => updateAction());

window.localApp.getPreferences().then((preferences) => {
  const setValue = (selector, value) => {
    const control = document.querySelector(selector);
    if (control && [...control.options].some((option) => option.value === value)) control.value = value;
  };
  const setRadio = (name, value) => {
    const control = document.querySelector(`input[name="${name}"][value="${value}"]`);
    if (control) control.checked = true;
  };
  setRadio('mode', preferences.mode);
  setRadio('llm-backend', preferences.llmBackend);
  setValue('#device', preferences.device);
  setValue('#model', preferences.model);
  setValue('#language', preferences.language);
  setValue('#llm-device', preferences.llmDevice);
  for (const [key, selector] of Object.entries({ joinTimeline: '#join-timeline', exportSubtitles: '#export-subtitles', includeVisualText: '#include-visual-text', reviewTranscript: '#review-transcript' })) {
    if (typeof preferences[key] === 'boolean') document.querySelector(selector).checked = preferences[key];
  }
  preferencesReady = true;
  for (const item of modeOptions) item.classList.toggle('selected', item.querySelector('input').checked);
  updateLlmBackendPanels();
  updateAction();
}).catch(() => { preferencesReady = true; });

document.addEventListener('change', (event) => {
  if (!preferencesReady || !event.target.matches('input[name="mode"], input[name="llm-backend"], #device, #model, #language, #llm-device, #join-timeline, #export-subtitles, #include-visual-text, #review-transcript')) return;
  const value = {
    mode: selectedMode(),
    llmBackend: selectedLlmBackend(),
    device: document.querySelector('#device').value,
    model: document.querySelector('#model').value,
    language: document.querySelector('#language').value,
    llmDevice: document.querySelector('#llm-device').value,
    joinTimeline: document.querySelector('#join-timeline').checked,
    exportSubtitles: document.querySelector('#export-subtitles').checked,
    includeVisualText: document.querySelector('#include-visual-text').checked,
    reviewTranscript: document.querySelector('#review-transcript').checked,
  };
  window.localApp.savePreferences(value).catch(() => {});
});

window.localApp.getDefaultOutput().then((state) => {
  outputSelected = Boolean(state.available);
  outputName.textContent = state.label || 'Pasta Documentos indisponível; escolha outro destino';
  updateAction();
}).catch(() => {
  outputName.textContent = 'Escolha uma pasta para os resultados';
  updateAction();
});

updateLlmBackendPanels();
