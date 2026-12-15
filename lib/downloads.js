const fs = require('node:fs/promises');
const { createReadStream } = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

async function freeDiskBytes(directory) {
  if (!directory) return null;
  try {
    const stats = await fs.statfs(directory);
    return Number(stats.bavail) * Number(stats.bsize);
  } catch { return null; }
}

async function ensureFreeSpace(directory, requiredBytes, label) {
  await fs.mkdir(directory, { recursive: true });
  const available = await freeDiskBytes(directory);
  if (available !== null && available < requiredBytes + 64 * 1024 ** 2) {
    throw new Error(`N?o h? espa?o livre suficiente para ${label}. S?o necess?rios cerca de ${(requiredBytes / 1024 ** 3).toFixed(2)} GB, al?m de uma margem para arquivos tempor?rios.`);
  }
}

async function downloadVerified(url, destination, expectedBytes, expectedSha256, label, cancelSignal, onProgress = () => {}) {
  const partialPath = `${destination}.part`;
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const free = await freeDiskBytes(path.dirname(destination));
  if (free !== null && free < expectedBytes + 64 * 1024 ** 2) {
    throw new Error(`Há pouco espaço livre para baixar ${label}. Libere aproximadamente ${(expectedBytes / 1024 ** 3).toFixed(2)} GB e tente novamente.`);
  }
  const signal = cancelSignal ? AbortSignal.any([cancelSignal, AbortSignal.timeout(3 * 60 * 60 * 1000)]) : AbortSignal.timeout(3 * 60 * 60 * 1000);
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    signal.throwIfAborted();
    let received = await fs.stat(partialPath).then((stat) => stat.size, () => 0);
    if (received > expectedBytes) {
      await fs.rm(partialPath, { force: true });
      received = 0;
    }
    let response;
    try {
      response = await fetch(url, {
        redirect: 'follow', signal,
        headers: received ? { Range: `bytes=${received}-` } : {},
      });
      if (received && response.status === 416) {
        await response.body?.cancel().catch(() => {});
        await fs.rm(partialPath, { force: true });
        lastError = new Error(`O servidor não aceitou retomar o download de ${label}.`);
        continue;
      }
      if (received && response.status === 200) {
        // Servidores sem suporte a Range enviam o arquivo inteiro: recomeçar com truncamento.
        await fs.rm(partialPath, { force: true });
        received = 0;
      } else if (received && response.status === 206) {
        const range = response.headers.get('content-range') || '';
        if (!new RegExp(`^bytes ${received}-\\d+/${expectedBytes}$`).test(range)) {
          await response.body?.cancel().catch(() => {});
          await fs.rm(partialPath, { force: true });
          throw new Error(`O servidor retornou um intervalo inválido para ${label}.`);
        }
      } else if (!response.ok) {
        throw new Error(`Não foi possível baixar ${label} (HTTP ${response.status}).`);
      }
      if (!response.body) throw new Error(`O servidor não enviou os dados de ${label}.`);
      const expectedResponseBytes = expectedBytes - received;
      const declaredHeader = response.headers.get('content-length');
      if (declaredHeader !== null && Number(declaredHeader) !== expectedResponseBytes) {
        throw new Error(`O arquivo recebido para ${label} tem tamanho inesperado.`);
      }

      const hash = createHash('sha256');
      if (received) for await (const chunk of createReadStream(partialPath)) hash.update(chunk);
      const handle = await fs.open(partialPath, received ? 'a' : 'w');
      try {
        for await (const chunk of response.body) {
          received += chunk.byteLength;
          if (received > expectedBytes) throw new Error(`O arquivo recebido para ${label} excedeu o tamanho esperado.`);
          hash.update(chunk);
          let offset = 0;
          while (offset < chunk.byteLength) {
            const { bytesWritten } = await handle.write(chunk, offset, chunk.byteLength - offset, null);
            if (bytesWritten < 1) throw new Error(`Não foi possível gravar o arquivo de ${label}.`);
            offset += bytesWritten;
          }
          onProgress({ type: 'download', label, percent: Math.floor(received / expectedBytes * 100) });
        }
        await handle.sync();
      } finally { await handle.close(); }

      if (received !== expectedBytes) throw new Error(`O download de ${label} foi interrompido em ${received} de ${expectedBytes} bytes.`);
      if (hash.digest('hex') !== expectedSha256) {
        await fs.rm(partialPath, { force: true });
        throw new Error(`A verificação de integridade do ${label} falhou; o arquivo parcial foi removido.`);
      }
      signal.throwIfAborted();
      await fs.rename(partialPath, destination);
      return;
    } catch (error) {
      lastError = error;
      if (signal.aborted) {
        await fs.rm(partialPath, { force: true });
        throw error;
      }
      if (error.message.includes('integridade') || error.message.includes('intervalo inválido') || error.message.includes('tamanho inesperado') || error.message.includes('excedeu o tamanho')) {
        await fs.rm(partialPath, { force: true });
        throw error;
      }
      if (attempt < 2) await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, 750 * (2 ** attempt));
        signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
      });
    }
  }
  throw new Error(`Não foi possível concluir o download de ${label} após três tentativas. O download parcial verificado pode ser retomado. ${lastError?.message || ''}`.trim());
}

module.exports = { freeDiskBytes, ensureFreeSpace, downloadVerified };
