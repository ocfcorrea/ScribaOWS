const PAGE_SIZE = 60;
const STAMPED_LINE = /^(\[\d{2}:\d{2}:\d{2}\])\s*(.*)$/;

function createReviewDocument(contents) {
  const lines = contents.split(/\r?\n/);
  const positions = [];
  for (let index = 0; index < lines.length; index += 1) {
    if (STAMPED_LINE.test(lines[index])) positions.push(index);
  }
  return { lines, positions, changed: false };
}

function reviewPage(document, number) {
  const pageCount = Math.max(1, Math.ceil(document.positions.length / PAGE_SIZE));
  if (!Number.isInteger(number) || number < 0 || number >= pageCount) throw new Error('Página de revisão inválida.');
  const items = document.positions.slice(number * PAGE_SIZE, (number + 1) * PAGE_SIZE).map((position, offset) => {
    const match = STAMPED_LINE.exec(document.lines[position]);
    return { index: number * PAGE_SIZE + offset, timestamp: match[1], text: match[2] };
  });
  return { page: number, pageCount, total: document.positions.length, items };
}

function applyReviewEdits(document, pageNumber, edits) {
  const page = reviewPage(document, pageNumber);
  if (!Array.isArray(edits) || edits.length !== page.items.length) throw new Error('A revisão da página está incompleta.');
  for (let offset = 0; offset < page.items.length; offset += 1) {
    const edit = edits[offset];
    const item = page.items[offset];
    if (edit?.index !== item.index || typeof edit.text !== 'string' || edit.text.length > 10000 || /[\r\n\x00-\x08\x0b\x0c\x0e-\x1f]/.test(edit.text)) {
      throw new Error('Texto de revisão inválido.');
    }
    const value = edit.text.trim();
    const position = document.positions[item.index];
    if (value !== item.text) document.changed = true;
    document.lines[position] = `${item.timestamp} ${value}`;
  }
}

function renderReviewDocument(document) {
  return document.lines.join('\n');
}

function applyReviewToSubtitles(contents, document) {
  const lines = contents.split(/\r?\n/);
  let cue = 0;
  for (let index = 0; index < lines.length; index += 1) {
    if (!lines[index].includes(' --> ')) continue;
    if (cue >= document.positions.length || index + 1 >= lines.length) throw new Error('Legendas incompatíveis com a revisão.');
    const match = STAMPED_LINE.exec(document.lines[document.positions[cue++]]);
    lines[index + 1] = match[2];
  }
  if (cue !== document.positions.length) throw new Error('Legendas incompatíveis com a revisão.');
  return lines.join('\n');
}

module.exports = { createReviewDocument, reviewPage, applyReviewEdits, renderReviewDocument, applyReviewToSubtitles };
