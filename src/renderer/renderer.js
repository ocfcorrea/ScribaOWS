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

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return `${size.toFixed(size < 10 ? 1 : 0)} ${units[unit]}`;
}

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
  const title = document.querySelector('#ready-title');
  const description = document.querySelector('#ready-description');
  const mode = selectedMode();
  const llmMode = mode === 'clean' || mode === 'summary';
  const selectedLlmReady = selectedLlmBackend() === 'remote' ? remoteAiConfig.configured : capabilities.localLlm?.ready;
  const gpuUnavailable = document.querySelector('#device').value === 'cuda' && !capabilities.cudaAvailable;
  const canStart = ['transcript', 'clean', 'summary'].includes(mode) && capabilities.transcriptionReady && (!llmMode || selectedLlmReady) && files.size > 0 && outputSelected && !isRunning && !llmInstalling && !gpuUnavailable;
  startButton.disabled = !canStart;
  if (isRunning) return;
  if (!['transcript', 'clean', 'summary'].includes(mode)) {
    title.textContent = 'Este modo está em desenvolvimento';
    description.textContent = 'Capturas da apresentação e documento completo ainda estão em desenvolvimento.';
  } else if (!capabilities.transcriptionReady) {
    title.textContent = 'Configure o mecanismo local de fala';
    description.textContent = 'Execute .\\scripts\\setup-local.ps1 para instalar a transcrição local. Para NVIDIA, use .\\scripts\\setup-local.ps1 -EnableNvidia.';
  } else if (llmMode && !selectedLlmReady && selectedLlmBackend() === 'remote') {
    title.textContent = 'Configure o provedor remoto';
    description.textContent = 'Escolha o provedor, informe o identificador do modelo e salve a chave de API protegida no painel de recursos.';
  } else if (llmMode && !selectedLlmReady) {
    title.textContent = 'Prepare o modelo de linguagem local';
    description.textContent = 'Baixe Gemma 4 E2B Q4 no painel de recursos. O download requer cerca de 3,4 GB e não precisa de chave de API.';
  } else if (gpuUnavailable) {
    title.textContent = 'CUDA não está disponível';
    description.textContent = 'Instale os componentes NVIDIA opcionais ou selecione Automático para permitir o fallback local em CPU.';
  } else if (!files.size || !outputSelected) {
    title.textContent = 'Selecione arquivos e a pasta de saída';
    description.textContent = 'Os arquivos serão lidos localmente e uma transcrição separada será criada para cada gravação selecionada.';
  } else {
    title.textContent = mode === 'clean' ? 'Pronto para transcrever e limpar' : mode === 'summary' ? 'Pronto para transcrever e resumir' : 'Pronto para transcrever';
    if (llmMode && selectedLlmBackend() === 'remote') {
      description.textContent = `A fala será transcrita localmente; somente o texto seguirá para ${remoteAiConfig.providerName} após confirmação.`;
    } else {
      description.textContent = capabilities.cudaAvailable ? 'A GPU NVIDIA está disponível para o reconhecimento de fala. O Gemma usa Vulkan automaticamente ou CPU, conforme a opção selecionada.' : 'O mecanismo está pronto. A fala usará CPU; o Gemma usará Vulkan se disponível ou CPU.';
    }
  }
}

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
    document.querySelector('#ready-title').textContent = 'Não foi possível selecionar os arquivos';
    document.querySelector('#ready-description').textContent = 'Feche e abra o seletor novamente. Nenhum arquivo foi enviado.';
  } finally {
    chooseFiles.disabled = false;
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

window.localApp.onTranscriptionProgress((event) => {
  progressPanel.hidden = false;
  const message = document.querySelector('#progress-message');
  const bar = document.querySelector('#progress-bar');
  if (event.type === 'status') message.textContent = event.message;
  if (event.type === 'file-start') {
    message.textContent = `Transcrevendo gravação ${event.index} de ${event.count}…`;
    bar.value = 0;
  }
  if (event.type === 'progress') {
    message.textContent = `Transcrevendo gravação ${event.index} de ${event.count}… ${event.percent}%`;
    bar.value = event.percent;
  }
  if (event.type === 'complete') {
    message.textContent = `${event.count} transcrição${event.count === 1 ? '' : 'ões'} concluída${event.count === 1 ? '' : 's'}. Confira a pasta de saída.`;
    bar.value = 100;
  }
  if (event.type === 'error') message.textContent = event.message;
});

function showLanguageModelState(state) {
  const status = document.querySelector('#llm-status');
  llmReady = Boolean(state?.ready);
  if (state?.ready) {
    status.textContent = 'Gemma 4 e runtime local verificado estão instalados. Nenhuma chave de API é necessária.';
    installLlmButton.textContent = 'Modelo preparado';
    installLlmButton.disabled = true;
  } else if (state?.modelInstalled) {
    status.textContent = 'Modelo encontrado; runtime local ainda precisa ser preparado.';
  } else if (state?.runtimeInstalled) {
    status.textContent = 'Runtime local encontrado; o modelo Gemma ainda precisa ser baixado.';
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
  installLlmButton.textContent = 'Preparando…';
  document.querySelector('#llm-status').textContent = 'Aguardando confirmação e preparando download local.';
  try {
    const state = await window.localApp.installLocalLanguageModel();
    if (state?.canceled) {
      document.querySelector('#llm-status').textContent = 'Download cancelado; nada foi baixado.';
      return;
    }
    capabilities.localLlm = state;
    showLanguageModelState(state);
  } catch (error) {
    document.querySelector('#llm-status').textContent = error.message || 'Não foi possível preparar o modelo local.';
    installLlmButton.textContent = 'Tentar novamente';
  } finally {
    llmInstalling = false;
    installLlmButton.disabled = llmReady;
    updateAction();
  }
});

startButton.addEventListener('click', async () => {
  if (startButton.disabled) return;
  isRunning = true;
  startButton.disabled = true;
  chooseFiles.disabled = true;
  chooseOutput.disabled = true;
  installLlmButton.disabled = true;
  startButton.textContent = 'Processando…';
  document.querySelector('#ready-title').textContent = selectedMode() === 'clean' ? 'Transcrevendo e limpando' : selectedMode() === 'summary' ? 'Transcrevendo e preparando pautas' : 'Transcrição em andamento';
  progressPanel.hidden = false;
  document.querySelector('#progress-message').textContent = 'Preparando o modelo local…';
  document.querySelector('#progress-bar').value = 0;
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
    if (result?.canceled) document.querySelector('#progress-message').textContent = 'Operação cancelada. Nenhum texto foi enviado ao provedor remoto.';
  } catch (error) {
    document.querySelector('#progress-message').textContent = error.message || 'O processamento foi interrompido.';
  } finally {
    isRunning = false;
    chooseFiles.disabled = false;
    chooseOutput.disabled = false;
    installLlmButton.disabled = llmReady;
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
