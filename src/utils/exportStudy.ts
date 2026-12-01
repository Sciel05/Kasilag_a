import { Platform, Share } from 'react-native';
import { Flashcard, Source } from '../types';

export interface StudyExportDocument {
  title: string;
  courseName: string;
  chapterName?: string;
  subtitle?: string;
  equations?: string[];
  bodyText?: string;
  flashcards?: Flashcard[];
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'kasilag-export';
}

export function buildStandaloneHtml(doc: StudyExportDocument): string {
  const equationsHtml =
    doc.equations && doc.equations.length > 0
      ? `<section class="box">
          <h2>Key Equations</h2>
          ${doc.equations.map((eq) => `<pre class="eq">${escapeHtml(eq)}</pre>`).join('')}
        </section>`
      : '';

  const bodyHtml = doc.bodyText
    ? `<section class="box">
        <h2>Study Content</h2>
        <div class="content">${doc.bodyText
          .split(/\r?\n/)
          .map((line) => {
            const t = line.trim();
            if (!t) return '<div class="spacer"></div>';
            if (t.startsWith('# ')) return `<h3>${escapeHtml(t.slice(2))}</h3>`;
            if (t.startsWith('## ')) return `<h4>${escapeHtml(t.slice(3))}</h4>`;
            if (t.startsWith('$$') && t.endsWith('$$')) {
              return `<pre class="eq">${escapeHtml(t.slice(2, -2).trim())}</pre>`;
            }
            if (t.startsWith('- ')) return `<p class="bullet">&bull; ${escapeHtml(t.slice(2))}</p>`;
            return `<p>${escapeHtml(t)}</p>`;
          })
          .join('\n')}</div>
      </section>`
    : '';

  const flashcardsHtml =
    doc.flashcards && doc.flashcards.length > 0
      ? `<section class="box">
          <div class="deck-bar">
            <h2>Flashcards (${doc.flashcards.length})</h2>
            <div class="deck-actions">
              <button type="button" onclick="setAllFlipped(true)">Reveal All</button>
              <button type="button" class="secondary" onclick="setAllFlipped(false)">Hide All</button>
            </div>
          </div>
          <p class="hint">Tap any card to flip between question and answer offline.</p>
          <div class="cards">
            ${doc.flashcards
              .map(
                (card, idx) => `<div class="flashcard" role="button" tabindex="0" onclick="toggleCard(this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleCard(this);}">
                  <div class="card-meta">CARD ${idx + 1} &middot; ${escapeHtml(card.cardType.replace(/_/g, ' ').toUpperCase())}${card.sourceTitle ? ' &middot; ' + escapeHtml(card.sourceTitle) : ''}</div>
                  <div class="card-front">${escapeHtml(card.prompt)}</div>
                  <div class="card-back">
                    <div class="back-label">ANSWER</div>
                    <div>${escapeHtml(card.answer)}</div>
                    ${card.latexFormula ? `<pre class="eq">${escapeHtml(card.latexFormula)}</pre>` : ''}
                  </div>
                </div>`
              )
              .join('\n')}
          </div>
        </section>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(doc.title)} — Kasilag</title>
<style>
  :root { --bg: #FFF4F7; --surface: #FFFFFF; --pink-soft: #FCE4EC; --pink-line: #F5CAD7; --rose: #C2416E; --rose-text: #A8325D; --ink: #3A2530; --muted: #7A5F6B; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px 18px 48px; background: var(--bg); color: var(--ink); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.55; }
  main { max-width: 820px; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
  header { background: var(--surface); border: 1px solid var(--pink-line); border-radius: 18px; padding: 20px; }
  .eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: var(--rose-text); text-transform: uppercase; }
  h1 { margin: 6px 0 4px; font-size: 24px; }
  .sub { margin: 0; color: var(--muted); font-size: 14px; }
  .box { background: var(--surface); border: 1px solid var(--pink-line); border-radius: 18px; padding: 20px; }
  h2 { margin: 0 0 12px; font-size: 17px; color: var(--ink); }
  h3 { margin: 14px 0 6px; font-size: 16px; }
  h4 { margin: 12px 0 4px; font-size: 15px; color: var(--rose-text); }
  p { margin: 0 0 8px; font-size: 14px; }
  .bullet { padding-left: 10px; }
  .spacer { height: 8px; }
  .eq { background: var(--bg); border: 1px solid var(--pink-line); border-radius: 10px; padding: 10px 12px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; white-space: pre-wrap; margin: 6px 0; }
  .deck-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
  .deck-actions { display: flex; gap: 8px; }
  button { background: var(--rose); color: #fff; border: 0; border-radius: 10px; padding: 8px 14px; font-weight: 700; font-size: 13px; cursor: pointer; }
  button.secondary { background: var(--pink-soft); color: var(--rose-text); border: 1px solid var(--pink-line); }
  .hint { color: var(--muted); font-size: 13px; margin: 4px 0 14px; }
  .cards { display: flex; flex-direction: column; gap: 12px; }
  .flashcard { background: var(--bg); border: 1px solid var(--pink-line); border-radius: 14px; padding: 16px; cursor: pointer; transition: border-color .15s; }
  .flashcard:hover { border-color: var(--rose); }
  .card-meta { font-size: 11px; font-weight: 700; color: var(--rose-text); margin-bottom: 6px; }
  .card-front { font-size: 16px; font-weight: 700; }
  .card-back { display: none; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--pink-line); font-size: 14px; }
  .flashcard.flipped .card-back { display: block; }
  .back-label { font-size: 11px; font-weight: 700; color: var(--rose-text); margin-bottom: 4px; }
</style>
</head>
<body>
<main>
  <header>
    <div class="eyebrow">Kasilag Study Export &middot; ${escapeHtml(doc.courseName)}${doc.chapterName ? ' &middot; ' + escapeHtml(doc.chapterName) : ''}</div>
    <h1>${escapeHtml(doc.title)}</h1>
    ${doc.subtitle ? `<p class="sub">${escapeHtml(doc.subtitle)}</p>` : ''}
  </header>
  ${equationsHtml}
  ${bodyHtml}
  ${flashcardsHtml}
</main>
<script>
  function toggleCard(el) { el.classList.toggle('flipped'); }
  function setAllFlipped(open) {
    document.querySelectorAll('.flashcard').forEach(function (el) {
      if (open) el.classList.add('flipped'); else el.classList.remove('flipped');
    });
  }
</script>
</body>
</html>`;
}

// Converts non-WinAnsi symbols cleanly to readable notation for PDF Type1 fonts
function toPdfWinAnsiText(raw: string): string {
  const map: Record<string, string> = {
    'τ': 'tau',
    'σ': 'sigma',
    'π': 'pi',
    'Σ': 'Sigma',
    'θ': 'theta',
    'ρ': 'rho',
    'γ': 'gamma',
    'φ': 'phi',
    'ϕ': 'phi',
    'Δ': 'Delta',
    'ε': 'eps',
    'α': 'alpha',
    'λ': 'lambda',
    'ω': 'omega',
    '′': "'",
    '’': "'",
    '‘': "'",
    '“': '"',
    '”': '"',
    '–': '-',
    '—': '-',
    '−': '-',
    '⇒': '=>',
    '→': '->',
    '⟹': '=>',
    '≈': '~=',
    '≤': '<=',
    '≥': '>=',
    '⊥': 'perp',
    '√': 'sqrt',
    '∫': 'integral ',
    '⁰': '^0',
    '¹': '^1',
    '⁴': '^4',
    '⁵': '^5',
    '⁶': '^6',
    '⁷': '^7',
    '⁸': '^8',
    '⁹': '^9',
    '⁻': '^-',
    'ₓ': '_x',
    'ᵧ': '_y',
    'ₐ': '_a',
  };
  let out = raw;
  for (const [k, v] of Object.entries(map)) {
    out = out.split(k).join(v);
  }
  // Keep ASCII (32-126) and WinAnsi Latin-1 characters (160-255, e.g. × · ² ³ ± °)
  return Array.from(out)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) {
        return ch;
      }
      return ' ';
    })
    .join('');
}

function escapePdfString(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapTextLines(text: string, maxChars: number): string[] {
  const safe = toPdfWinAnsiText(text);
  const words = safe.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

interface PdfLine {
  text: string;
  font: 'F1' | 'F2' | 'F3';
  size: number;
  spaceAfter: number;
}

export function buildPdfDocumentBytes(doc: StudyExportDocument): Uint8Array {
  const lines: PdfLine[] = [];

  lines.push({
    text: `KASILAG STUDY EXPORT - ${doc.courseName}${doc.chapterName ? ' / ' + doc.chapterName : ''}`,
    font: 'F2',
    size: 10,
    spaceAfter: 6,
  });
  for (const l of wrapTextLines(doc.title, 62)) {
    lines.push({ text: l, font: 'F2', size: 17, spaceAfter: 6 });
  }
  if (doc.subtitle) {
    for (const l of wrapTextLines(doc.subtitle, 84)) {
      lines.push({ text: l, font: 'F1', size: 10, spaceAfter: 6 });
    }
  }
  lines.push({ text: '-------------------------------------------------------------------------', font: 'F1', size: 10, spaceAfter: 8 });

  if (doc.equations && doc.equations.length > 0) {
    lines.push({ text: 'KEY EQUATIONS', font: 'F2', size: 12, spaceAfter: 6 });
    for (const eq of doc.equations) {
      for (const l of wrapTextLines(eq, 74)) {
        lines.push({ text: `  ${l}`, font: 'F3', size: 10, spaceAfter: 4 });
      }
    }
    lines.push({ text: '', font: 'F1', size: 10, spaceAfter: 6 });
  }

  if (doc.bodyText) {
    lines.push({ text: 'STUDY CONTENT', font: 'F2', size: 12, spaceAfter: 6 });
    for (const rawLine of doc.bodyText.split(/\r?\n/)) {
      const t = rawLine.trim();
      if (!t) {
        lines.push({ text: '', font: 'F1', size: 10, spaceAfter: 4 });
        continue;
      }
      if (t.startsWith('$$') && t.endsWith('$$')) {
        for (const l of wrapTextLines(t.slice(2, -2).trim(), 74)) {
          lines.push({ text: `  ${l}`, font: 'F3', size: 10, spaceAfter: 4 });
        }
      } else if (t.startsWith('#')) {
        const heading = t.replace(/^#+\s*/, '');
        for (const l of wrapTextLines(heading, 70)) {
          lines.push({ text: l, font: 'F2', size: 12, spaceAfter: 5 });
        }
      } else {
        for (const l of wrapTextLines(t, 82)) {
          lines.push({ text: l, font: 'F1', size: 10, spaceAfter: 4 });
        }
      }
    }
    lines.push({ text: '', font: 'F1', size: 10, spaceAfter: 6 });
  }

  if (doc.flashcards && doc.flashcards.length > 0) {
    lines.push({
      text: `FLASHCARD QUESTIONS (${doc.flashcards.length})`,
      font: 'F2',
      size: 12,
      spaceAfter: 8,
    });
    doc.flashcards.forEach((card, idx) => {
      for (const l of wrapTextLines(`${idx + 1}. ${card.prompt}`, 80)) {
        lines.push({ text: l, font: 'F2', size: 10, spaceAfter: 4 });
      }
      if (card.sourceTitle) {
        lines.push({
          text: `   [Source: ${toPdfWinAnsiText(card.sourceTitle)}]`,
          font: 'F1',
          size: 9,
          spaceAfter: 4,
        });
      }
      lines.push({ text: '', font: 'F1', size: 9, spaceAfter: 4 });
    });

    lines.push({ text: 'ANSWER KEY', font: 'F2', size: 12, spaceAfter: 8 });
    doc.flashcards.forEach((card, idx) => {
      for (const l of wrapTextLines(`${idx + 1}. ${card.answer}`, 80)) {
        lines.push({ text: l, font: 'F1', size: 10, spaceAfter: 4 });
      }
      if (card.latexFormula) {
        for (const l of wrapTextLines(`Formula: ${card.latexFormula}`, 74)) {
          lines.push({ text: `   ${l}`, font: 'F3', size: 9, spaceAfter: 4 });
        }
      }
      lines.push({ text: '', font: 'F1', size: 9, spaceAfter: 4 });
    });
  }

  // Paginate lines onto US Letter (612 x 792 pt)
  const pages: string[][] = [];
  let currentCmds: string[] = [];
  let y = 742;

  for (const line of lines) {
    const step = line.size + line.spaceAfter;
    if (y - step < 52) {
      pages.push(currentCmds);
      currentCmds = [];
      y = 742;
    }
    if (line.text) {
      currentCmds.push(
        `BT /${line.font} ${line.size} Tf 50 ${y} Td (${escapePdfString(line.text)}) Tj ET`
      );
    }
    y -= step;
  }
  if (currentCmds.length > 0 || pages.length === 0) {
    pages.push(currentCmds);
  }

  // Build PDF object table
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold, 5: Courier
  const pageObjNums: number[] = [];
  let nextObj = 6;
  const pageEntries: Array<{ pageObj: number; contentObj: number; stream: string }> = [];

  for (const cmds of pages) {
    const contentObj = nextObj++;
    const pageObj = nextObj++;
    pageObjNums.push(pageObj);
    pageEntries.push({
      pageObj,
      contentObj,
      stream: cmds.join('\n'),
    });
  }

  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  objects[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>';

  for (const pe of pageEntries) {
    objects[pe.contentObj] = `<< /Length ${pe.stream.length} >>\nstream\n${pe.stream}\nendstream`;
    objects[pe.pageObj] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${pe.contentObj} 0 R >>`;
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function triggerWebDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportStudyHtml(doc: StudyExportDocument): Promise<{ ok: boolean; message: string }> {
  const html = buildStandaloneHtml(doc);
  const filename = `${sanitizeFilename(doc.title)}.html`;

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    triggerWebDownload(filename, blob);
    return { ok: true, message: `Exported standalone HTML (${filename}).` };
  }

  await Share.share({
    title: filename,
    message: html,
  });
  return { ok: true, message: `Shared HTML content for ${filename}.` };
}

export async function exportStudyPdf(doc: StudyExportDocument): Promise<{ ok: boolean; message: string }> {
  const filename = `${sanitizeFilename(doc.title)}.pdf`;

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const pdfBytes = buildPdfDocumentBytes(doc);
    const buffer = pdfBytes.buffer.slice(
      pdfBytes.byteOffset,
      pdfBytes.byteOffset + pdfBytes.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([buffer], { type: 'application/pdf' });
    triggerWebDownload(filename, blob);
    return { ok: true, message: `Exported PDF (${filename}).` };
  }

  return {
    ok: false,
    message:
      'Direct .pdf file download is available in the web app. Native PDF generation requires installing expo-print.',
  };
}

export function downloadOriginalUploadedSource(source: Source): { ok: boolean; message: string } {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return {
      ok: false,
      message: 'Original file download is supported in the browser.',
    };
  }

  if (source.fileDataUrl) {
    const a = document.createElement('a');
    a.href = source.fileDataUrl;
    a.download = source.title;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return { ok: true, message: `Downloaded original file: ${source.title}` };
  }

  if (source.rawHtml) {
    const blob = new Blob([source.rawHtml], { type: 'text/html;charset=utf-8' });
    triggerWebDownload(
      source.title.toLowerCase().endsWith('.html') ? source.title : `${sanitizeFilename(source.title)}.html`,
      blob
    );
    return { ok: true, message: `Downloaded original HTML: ${source.title}` };
  }

  return {
    ok: false,
    message:
      'This item is metadata from the starter dataset and has no uploaded binary PDF/HTML file payload attached.',
  };
}
