const files = new Map();
const chooseFiles = document.querySelector('#choose-files');
const chooseOutput = document.querySelector('#choose-output');
const fileList = document.querySelector('#file-list');
const fileCount = document.querySelector('#file-count');
const outputName = document.querySelector('#output-name');
const startButton = document.querySelector('#start-process');
const progressPanel = document.querySelector('#progress-panel');
const installLlmButton = document.querySelector('#install-llm');
const localModelPanel = document.querySelector('.llm-setup');
const remoteModelPanel = document.querySelector('#remote-model-panel');
const modeOptions = [...document.querySelectorAll('.mode-option')];
let outputSelected = false;
let isRunning = false;
let capabilities = { transcriptionReady: false, cudaAvailable: false };
let llmInstalling = false;
let llmReady = false;
let remoteAiConfig = { configured: false };
let jobStartedAt = 0;
let fileStartedAt = 0;
let analysisStartedAt = 0;
let progressPhase = 'idle';
let speechPercent = 0;
let analysisCompleted = 0;
let analysisTotal = 0;
let jobErrorMessage = null;
let currentWizardStep = 1;
const wizardPages = [...document.querySelectorAll('.wizard-page')];
const wizardTimeline = [...document.querySelectorAll('.timeline-step')];
const wizardFeedback = document.querySelector('#wizard-feedback');
const nextStepButton = document.querySelector('#wizard-next');
const backStepButton = document.querySelector('#wizard-back');

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return `${size.toFixed(size < 10 ? 1 : 0)} ${units[unit]}`;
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
  if (progressPhase === 'speech' && speechPercent >= 100) estimate = 'aguardando a próxima etapa';
  if (progressPhase === 'speech' && fileStartedAt && speechPercent > 0 && speechPercent < 100) {
    const fileElapsed = (Date.now() - fileStartedAt) / 1000;
    estimate = `~${formatTime(fileElapsed * (100 - speechPercent) / speechPercent)} nesta gravação`;
  } else if (progressPhase === 'analysis' && analysisStartedAt && analysisCompleted > 0 && analysisCompleted < analysisTotal) {
    const analysisElapsed = (Date.now() - analysisStartedAt) / 1000;
    estimate = `~${formatTime(analysisElapsed * (analysisTotal - analysisCompleted) / analysisCompleted)} na análise`;
  } else if (progressPhase === 'analysis' && analysisCompleted >= analysisTotal && analysisTotal > 0) {
    estimate = 'finalizando arquivos';
  }
  document.querySelector('#progress-eta').textContent = `Decorrido: ${formatTime(elapsed)} · Restante: ${estimate}. Estimativa medida pelo avanço real; pode variar.`;
}
setInterval(updateTiming, 1000);

function selectedMode() {
  return document.querySelector('input[name="mode"]:checked')?.value || 'transcript';
}

function selectedLlmBackend() {
  return document.querySelector('input[name="llm-backend"]:checked')?.value || 'local';
}

function updateLlmBackendPanels() {
  const remote = selectedLlmBackend() === 'remote';
  localModelPanel.hidden = remote;
  remoteModelPanel.hidden = !remote;
  updateAction();
}

function updateAction() {
  const mode = selectedMode();
  const llmMode = mode === 'clean' || mode === 'summary';
  const selectedLlmReady = selectedLlmBackend() === 'remote' ? remoteAiConfig.configured : capabilities.localLlm?.ready;
  const gpuUnavailable = document.querySelector('#device').value === 'cuda' && !capabilities.cudaAvailable;
  const supportedMode = ['transcript', 'clean', 'summary'].includes(mode);
  const checks = [
    { label: `${files.size} gravação${files.size === 1 ? '' : 'ões'} selecionada${files.size === 1 ? '' : 's'}`, ok: files.size > 0 },
    { label: outputSelected ? 'Pasta de saída escolhida' : 'Escolha a pasta de saída', ok: outputSelected },
    { label: capabilities.transcriptionReady ? 'Mecanismo de reconhecimento de fala pronto' : 'Mecanismo local de fala não está pronto', ok: Boolean(capabilities.transcriptionReady) },
    { label: !llmMode ? 'O resultado escolhido não precisa do Gemma nem de API' : selectedLlmBackend() === 'remote' ? (remoteAiConfig.configured ? `API remota configurada: ${remoteAiConfig.providerName}` : 'Configure uma API remota') : (capabilities.localLlm?.ready ? 'Gemma local e runtime instalados' : 'Instale o Gemma e o runtime local'), ok: !llmMode || Boolean(selectedLlmReady) },
    { label: document.querySelector('#device').value !== 'cuda' ? 'Dispositivo de fala disponível' : 'CUDA NVIDIA disponível', ok: !gpuUnavailable },
    { label: supportedMode ? 'Tipo de resultado disponível' : 'Este tipo de resultado ainda está em desenvolvimento', ok: supportedMode },
    { label: llmInstalling ? 'Aguarde o fim da preparação do modelo' : 'Nenhum download de modelo em andamento', ok: !llmInstalling },
  ];
  const canStart = checks.every((item) => item.ok) && !isRunning && !llmInstalling;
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
  if (!capabilities.transcriptionReady) guidance.push({ message: 'O Gemma só limpa ou resume texto; para transcrever o áudio também é necessário o Whisper. Execute .\\scripts\\setup-local.ps1 no PowerShell e reinicie o aplicativo. Para configurar NVIDIA, use .\\scripts\\setup-local.ps1 -EnableNvidia.', step: 3, action: 'Ver Recursos' });
  if (llmMode && !selectedLlmReady && selectedLlmBackend() === 'local') guidance.push({ message: 'O modo escolhido precisa do Gemma e do runtime local. Em Recursos, prepare o modelo; se acabou de baixá-lo e o estado não atualizou, reinicie o aplicativo.', step: 3, action: 'Abrir Recursos' });
  if (llmMode && !selectedLlmReady && selectedLlmBackend() === 'remote') guidance.push({ message: 'O modo escolhido precisa de uma API. Em Recursos, configure provedor, modelo e chave; o envio de texto pede confirmação antes de cada tarefa.', step: 3, action: 'Configurar API' });
  if (gpuUnavailable) guidance.push({ message: 'CUDA não está disponível. Em Recursos, escolha Automático ou CPU, ou instale os componentes NVIDIA.', step: 3, action: 'Ajustar dispositivo' });
  if (!supportedMode) guidance.push({ message: 'Este modo ainda não está conectado. Escolha Transcrição, Transcrição limpa ou Resumo e pautas.', step: 2, action: 'Escolher resultado' });
  if (llmInstalling) guidance.push({ message: 'Aguarde o download e a preparação do modelo terminarem.', step: 3, action: 'Ver progresso' });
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
  engineStatus.classList.toggle('engine-ready', Boolean(capabilities.transcriptionReady));
  engineStatus.classList.toggle('engine-missing', !capabilities.transcriptionReady);
  engineStatus.textContent = capabilities.transcriptionReady ? 'Reconhecimento de fala: pronto' : 'Reconhecimento de fala: ainda não instalado ou não detectado';
  engineHelp.textContent = capabilities.transcriptionReady
    ? 'O motor Whisper está pronto. A transcrição de áudio/vídeo é local e usa o mecanismo indicado abaixo.'
    : 'O Gemma já carregado é independente do Whisper. Para iniciar qualquer processamento, instale o mecanismo de fala com .\\scripts\\setup-local.ps1 e reinicie o aplicativo. Para NVIDIA, use .\\scripts\\setup-local.ps1 -EnableNvidia.';
  document.querySelector('#review-summary').textContent = `Resultado: ${mode === 'clean' ? 'Transcrição limpa' : mode === 'summary' ? 'Resumo e pautas' : mode === 'complete' ? 'Completo' : mode === 'screenshots' ? 'Capturas da apresentação' : 'Transcrição'} · ${files.size} arquivo(s) · destino: ${outputSelected ? outputName.textContent : 'não escolhido'}.`;
  const gpu = capabilities.gpuName || 'GPU NVIDIA não identificada';
  const speechPlan = document.querySelector('#device').value === 'cpu' ? 'CPU' : document.querySelector('#device').value === 'cuda' ? `NVIDIA CUDA: ${gpu}` : capabilities.cudaAvailable ? `GPU ${gpu}, com CPU se necessário` : 'CPU';
  const languagePlan = !llmMode ? 'não necessária' : selectedLlmBackend() === 'remote' ? `API remota: ${remoteAiConfig.providerName || 'a configurar'}` : document.querySelector('#llm-device').value === 'cpu' ? 'CPU' : `Vulkan automático: ${capabilities.gpuName || 'GPU se detectada'}, ou CPU`;
  document.querySelector('#review-hardware').textContent = `Dispositivos planejados — Fala: ${speechPlan}. IA: ${languagePlan}. O uso efetivo aparece durante o processo.`;
  const activePage = currentWizardStep === 4;
  startButton.hidden = !activePage;
  nextStepButton.hidden = activePage;
  backStepButton.disabled = currentWizardStep === 1 || isRunning;
  nextStepButton.disabled = isRunning;
  for (const button of wizardTimeline) button.disabled = isRunning;
  nextStepButton.innerHTML = currentWizardStep === 3 ? 'Revisar <span aria-hidden="true">→</span>' : 'Próximo <span aria-hidden="true">→</span>';
}

function showWizardStep(step) {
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
    3: 'Confira o mecanismo de fala e prepare o Gemma ou a API, se necessário.',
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
    updateAction();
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
    updateAction();
  });
}

for (const option of document.querySelectorAll('input[name="llm-backend"]')) option.addEventListener('change', updateLlmBackendPanels);

function updateRemoteProviderFields() {
  const provider = document.querySelector('#remote-provider').value;
  const custom = provider === 'custom';
  document.querySelector('#remote-endpoint-field').hidden = !custom;
  document.querySelector('#remote-protocol-field').hidden = !custom && provider !== 'opencode';
}
document.querySelector('#remote-provider').addEventListener('change', updateRemoteProviderFields);

document.querySelector('#save-remote-ai').addEventListener('click', async () => {
  const saveButton = document.querySelector('#save-remote-ai');
  const status = document.querySelector('#remote-ai-status');
  const apiKeyInput = document.querySelector('#remote-api-key');
  saveButton.disabled = true;
  try {
    const config = await window.localApp.saveRemoteAiConfig({
      provider: document.querySelector('#remote-provider').value,
      model: document.querySelector('#remote-model').value.trim(),
      apiKey: apiKeyInput.value,
      endpoint: document.querySelector('#remote-endpoint').value.trim(),
      protocol: document.querySelector('#remote-protocol').value,
    });
    apiKeyInput.value = '';
    remoteAiConfig = config;
    status.textContent = `Configurado: ${config.providerName}, modelo ${config.model}. A chave foi protegida pelo sistema.`;
    document.querySelector('#delete-remote-ai').hidden = false;
    updateAction();
  } catch (error) {
    status.textContent = error.message || 'Não foi possível proteger a configuração.';
  } finally {
    saveButton.disabled = false;
  }
});

document.querySelector('#delete-remote-ai').addEventListener('click', async () => {
  const status = document.querySelector('#remote-ai-status');
  const deleteButton = document.querySelector('#delete-remote-ai');
  deleteButton.disabled = true;
  try {
    remoteAiConfig = await window.localApp.deleteRemoteAiConfig();
    status.textContent = 'Configuração remota removida.';
    deleteButton.hidden = true;
    updateAction();
  } catch (error) {
    status.textContent = error.message || 'Não foi possível remover a configuração.';
  } finally {
    deleteButton.disabled = false;
  }
});

document.querySelector('#join-timeline').disabled = true;
document.querySelector('#device').addEventListener('change', updateAction);
document.querySelector('#llm-device').addEventListener('change', updateAction);

window.localApp.onTranscriptionProgress((event) => {
  progressPanel.hidden = false;
  const message = document.querySelector('#progress-message');
  const bar = document.querySelector('#progress-bar');
  if (event.type === 'status') message.textContent = event.message;
  if (event.device === 'cuda' || event.device === 'cpu') {
    document.querySelector('#speech-device-flag').textContent = event.device === 'cuda' ? `Fala: GPU ${event.gpuName || capabilities.gpuName || 'NVIDIA'}` : 'Fala: CPU';
  }
  if (event.type === 'file-start') {
    progressPhase = 'speech';
    fileStartedAt = Date.now();
    speechPercent = 0;
    message.textContent = `Transcrevendo gravação ${event.index} de ${event.count}…`;
    bar.value = Math.round((event.index - 1) / event.count * (selectedMode() === 'transcript' ? 100 : 70));
  }
  if (event.type === 'progress') {
    speechPercent = event.percent;
    message.textContent = `Transcrevendo gravação ${event.index} de ${event.count}… ${event.percent}%`;
    bar.value = Math.round(((event.index - 1) + event.percent / 100) / event.count * (selectedMode() === 'transcript' ? 100 : 70));
  }
  if (event.type === 'speech-complete') {
    bar.value = 70;
    message.textContent = 'Transcrição concluída. Preparando a análise.';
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
    bar.value = 70 + Math.round(30 * event.completed / Math.max(1, event.total));
    message.textContent = `Análise: etapa ${event.completed} de ${event.total} concluída.`;
  }
  if (event.type === 'device-info' && event.phase === 'language') {
    document.querySelector('#language-device-flag').textContent = event.device === 'gpu' ? `Gemma: GPU ${event.gpuName || 'Vulkan'} (${event.offloadedLayers} camadas)` : event.device === 'cpu' ? 'Gemma: CPU' : 'Gemma: uso de GPU não confirmado';
  }
  if (event.type === 'complete') {
    progressPhase = 'done';
    message.textContent = event.message || `${event.count} transcrição${event.count === 1 ? '' : 'ões'} concluída${event.count === 1 ? '' : 's'}. Confira a pasta de saída.`;
    bar.value = 100;
  }
  if (event.type === 'error') { progressPhase = 'failed'; jobErrorMessage = event.message; message.textContent = event.message; }
  updateTiming();
});

function showLanguageModelState(state) {
  const status = document.querySelector('#llm-status');
  llmReady = Boolean(state?.ready);
  if (state?.ready) {
    status.textContent = 'Gemma 4 e runtime local verificado estão instalados. Nenhuma chave de API é necessária.';
    installLlmButton.textContent = 'Verificar novamente';
    installLlmButton.disabled = false;
  } else if (state?.modelInstalled) {
    status.textContent = 'Modelo encontrado; runtime local ainda precisa ser preparado.';
    installLlmButton.textContent = 'Preparar runtime local';
    installLlmButton.disabled = false;
  } else if (state?.runtimeInstalled) {
    status.textContent = 'Runtime local encontrado; o modelo Gemma ainda precisa ser baixado.';
    installLlmButton.textContent = 'Baixar modelo Gemma';
    installLlmButton.disabled = false;
  } else {
    installLlmButton.textContent = 'Preparar Gemma local';
    installLlmButton.disabled = false;
  }
}

window.localApp.onLanguageModelProgress((event) => {
  progressPanel.hidden = false;
  const message = document.querySelector('#progress-message');
  const bar = document.querySelector('#progress-bar');
  if (event.type === 'status') message.textContent = event.message;
  if (event.type === 'download') {
    message.textContent = `Baixando ${event.label}: ${event.percent}%`;
    bar.value = event.percent;
  }
  if (event.type === 'complete') {
    message.textContent = event.message;
    bar.value = 100;
  }
  if (event.type === 'error') message.textContent = event.message;
});

installLlmButton.addEventListener('click', async () => {
  if (llmInstalling) return;
  llmInstalling = true;
  installLlmButton.disabled = true;
  if (llmReady) {
    installLlmButton.textContent = 'Verificando…';
    document.querySelector('#llm-status').textContent = 'Conferindo novamente se o modelo e o runtime continuam disponíveis neste computador.';
  } else {
    installLlmButton.textContent = 'Preparando…';
    document.querySelector('#llm-status').textContent = 'Aguardando confirmação e preparando download local.';
  }
  try {
    const state = llmReady
      ? await window.localApp.getCapabilities().then((result) => { capabilities = result; return result.localLlm; })
      : await window.localApp.installLocalLanguageModel();
    if (state?.canceled) {
      document.querySelector('#llm-status').textContent = 'Download cancelado; nada foi baixado.';
      return;
    }
    capabilities.localLlm = state;
    showLanguageModelState(state);
    if (state?.ready) wizardFeedback.textContent = 'Gemma e runtime local verificados. Se o início ainda estiver bloqueado, veja o item em vermelho na etapa Revisar e iniciar.';
  } catch (error) {
    document.querySelector('#llm-status').textContent = error.message || 'Não foi possível preparar o modelo local.';
    installLlmButton.textContent = llmReady ? 'Verificar novamente' : 'Tentar novamente';
  } finally {
    llmInstalling = false;
    installLlmButton.disabled = false;
    updateAction();
  }
});

startButton.addEventListener('click', async () => {
  if (startButton.disabled) return;
  isRunning = true;
  jobStartedAt = Date.now();
  progressPhase = 'speech';
  fileStartedAt = 0;
  analysisStartedAt = 0;
  speechPercent = 0;
  analysisCompleted = 0;
  analysisTotal = 0;
  jobErrorMessage = null;
  startButton.disabled = true;
  chooseFiles.disabled = true;
  chooseOutput.disabled = true;
  installLlmButton.disabled = true;
  startButton.textContent = 'Processando…';
  wizardFeedback.textContent = selectedMode() === 'clean' ? 'Transcrevendo e limpando…' : selectedMode() === 'summary' ? 'Transcrevendo e preparando pautas…' : 'Transcrição em andamento…';
  progressPanel.hidden = false;
  document.querySelector('#progress-message').textContent = 'Preparando o modelo local…';
  document.querySelector('#progress-bar').value = 0;
  document.querySelector('#speech-device-flag').textContent = 'Fala: detectando dispositivo…';
  document.querySelector('#language-device-flag').textContent = selectedMode() === 'transcript' ? 'IA: não necessária' : selectedLlmBackend() === 'remote' ? 'IA: remota, aguardando' : 'Gemma: aguardando';
  updateTiming();
  renderFiles();
  updateAction();
  try {
    const result = await window.localApp.startTranscription({
      ids: [...files.keys()],
      mode: selectedMode(),
      llmBackend: selectedLlmBackend(),
      device: document.querySelector('#device').value,
      model: document.querySelector('#model').value,
      language: document.querySelector('#language').value,
      llmDevice: document.querySelector('#llm-device').value,
    });
    if (result?.canceled) {
      progressPhase = 'canceled';
      document.querySelector('#progress-message').textContent = 'Operação cancelada. Nenhum texto foi enviado ao provedor remoto.';
    }
  } catch (error) {
    progressPhase = 'failed';
    document.querySelector('#progress-message').textContent = jobErrorMessage || (error.message || 'O processamento foi interrompido.').replace(/^Error invoking remote method '[^']+': Error: /, '');
  } finally {
    isRunning = false;
    if (progressPhase === 'done') document.querySelector('#progress-eta').textContent = `Tempo total: ${formatTime((Date.now() - jobStartedAt) / 1000)}.`;
    if (progressPhase === 'failed') document.querySelector('#progress-eta').textContent = `Interrompido após ${formatTime((Date.now() - jobStartedAt) / 1000)}.`;
    if (progressPhase === 'canceled') document.querySelector('#progress-eta').textContent = 'Processamento cancelado.';
    chooseFiles.disabled = false;
    chooseOutput.disabled = false;
    installLlmButton.disabled = false;
    startButton.innerHTML = 'Iniciar processamento <span aria-hidden="true">→</span>';
    renderFiles();
    updateAction();
  }
});

window.localApp.getCapabilities().then((state) => {
  capabilities = state;
  remoteAiConfig = state.remoteAi || { configured: false };
  if (remoteAiConfig.configured) {
    document.querySelector('#remote-provider').value = remoteAiConfig.provider;
    document.querySelector('#remote-model').value = remoteAiConfig.model;
    if (remoteAiConfig.endpoint) document.querySelector('#remote-endpoint').value = remoteAiConfig.endpoint;
    if (remoteAiConfig.protocol) document.querySelector('#remote-protocol').value = remoteAiConfig.protocol;
    updateRemoteProviderFields();
    document.querySelector('#remote-ai-status').textContent = `Configurado: ${remoteAiConfig.providerName}, modelo ${remoteAiConfig.model}. A chave está protegida pelo sistema.`;
    document.querySelector('#delete-remote-ai').hidden = false;
  }
  showLanguageModelState(state.localLlm);
  if (!state.transcriptionReady) {
    document.querySelector('#ai-note').innerHTML = '<span class="info-icon" aria-hidden="true">i</span><span>O reconhecimento de fala roda localmente e não exige chave. Instale o mecanismo com o comando indicado abaixo. Se escolher API remota para limpeza/resumo, somente o texto transcrito é enviado após confirmação.</span>';
  }
  updateAction();
}).catch(() => updateAction());

updateLlmBackendPanels();
