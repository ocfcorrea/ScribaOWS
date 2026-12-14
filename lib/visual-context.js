function timestamp(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `[${String(Math.floor(total / 3600)).padStart(2, '0')}:${String(Math.floor(total / 60) % 60).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}]`;
}

function visualContextByFile(manifest, maxCharactersPerFile = 20000) {
  const count = Array.isArray(manifest?.files) ? manifest.files.length : 0;
  const byFile = Array.from({ length: count }, () => []);
  const used = Array(count).fill(0);
  const seen = Array.from({ length: count }, () => new Set());
  for (const item of Array.isArray(manifest?.captures) ? manifest.captures : []) {
    const index = item?.file_index - 1;
    if (!Number.isInteger(index) || index < 0 || index >= count || !Number.isFinite(item.local_seconds)) continue;
    const text = typeof item.ocr_text === 'string' ? item.ocr_text.replace(/\s+/g, ' ').trim().slice(0, 900) : '';
    if (!text || seen[index].has(text) || used[index] + text.length > maxCharactersPerFile) continue;
    seen[index].add(text);
    used[index] += text.length;
    byFile[index].push({ seconds: Math.max(0, item.local_seconds), text });
  }
  for (const items of byFile) items.sort((left, right) => left.seconds - right.seconds);
  return byFile;
}

function mergeTranscriptWithVisual(transcript, visualItems) {
  if (!visualItems?.length) return transcript;
  const output = [];
  let position = 0;
  for (const line of transcript.split(/\r?\n/)) {
    const match = /^\[(\d{2}):(\d{2}):(\d{2})\]/.exec(line);
    if (match) {
      const seconds = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
      while (position < visualItems.length && visualItems[position].seconds <= seconds) {
        const item = visualItems[position++];
        output.push(`${timestamp(item.seconds)} [Texto da tela reconhecido por OCR; confira na imagem] ${item.text}`);
      }
    }
    output.push(line);
  }
  while (position < visualItems.length) {
    const item = visualItems[position++];
    output.push(`${timestamp(item.seconds)} [Texto da tela reconhecido por OCR; confira na imagem] ${item.text}`);
  }
  return output.join('\n');
}

module.exports = { visualContextByFile, mergeTranscriptWithVisual };
