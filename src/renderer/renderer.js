const files = new Map();
const chooseFiles = document.querySelector('#choose-files');
const chooseOutput = document.querySelector('#choose-output');
const fileList = document.querySelector('#file-list');
const fileCount = document.querySelector('#file-count');
const outputName = document.querySelector('#output-name');
const modeOptions = [...document.querySelectorAll('.mode-option')];

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return `${size.toFixed(size < 10 ? 1 : 0)} ${units[unit]}`;
}

function renderFiles() {
  fileList.replaceChildren();
  for (const [id, file] of files) {
    const row = document.createElement('li');
    row.className = 'file-item';
    const name = document.createElement('span');
    name.className = 'file-name';
    name.textContent = file.name;
    const size = document.createElement('span');
    size.className = 'file-size';
    size.textContent = formatSize(file.size);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-file';
    remove.setAttribute('aria-label', `Remover ${file.name}`);
    remove.textContent = '×';
    remove.addEventListener('click', async () => {
      await window.localApp.forgetMedia(id);
      files.delete(id);
      renderFiles();
    });
    row.append(name, size, remove);
    fileList.append(row);
  }
  const count = files.size;
  fileCount.textContent = count === 0 ? 'Nenhum arquivo selecionado' : `${count} arquivo${count === 1 ? '' : 's'} selecionado${count === 1 ? '' : 's'}`;
}

chooseFiles.addEventListener('click', async () => {
  chooseFiles.disabled = true;
  try {
    const selected = await window.localApp.selectMedia();
    for (const file of selected) files.set(file.id, file);
    renderFiles();
  } catch (error) {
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
    if (name) outputName.textContent = name;
  } catch {
    outputName.textContent = 'Não foi possível acessar a pasta';
  } finally {
    chooseOutput.disabled = false;
  }
});

for (const option of modeOptions) {
  option.addEventListener('change', () => {
    for (const item of modeOptions) item.classList.toggle('selected', item.querySelector('input').checked);
  });
}

window.localApp.getCapabilities().then((capabilities) => {
  if (!capabilities.networkRequestsEnabled) {
    document.querySelector('#ready-description').textContent = 'Interface local pronta. O mecanismo de transcrição será integrado na próxima fase; nenhum arquivo será enviado.';
  }
}).catch(() => {});
