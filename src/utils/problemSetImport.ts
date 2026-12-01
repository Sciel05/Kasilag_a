import {
  Cluster,
  CustomProblemSet,
  ProblemSetAnswerType,
  ProblemSetQuestion,
  ProblemSetSolutionStep,
  WorksheetProposedEntry,
} from '../types';

export const PROBLEM_SET_SCHEMA_VERSION = 1;
export const PROBLEM_SET_FORMAT = 'kasilag.problem-set.v1';

export const EXAMPLE_PROBLEM_SET_OBJECT = {
  format: PROBLEM_SET_FORMAT,
  schemaVersion: PROBLEM_SET_SCHEMA_VERSION,
  id: 'ps-beam-reactions-sample-v1',
  title: 'Simply Supported Beam Reactions (Template)',
  topic: 'Beam Support Reactions',
  cluster: 'PSAD' as Cluster,
  sourceMaterialTitle: 'CE04 Statics & Equilibrium Reviewer',
  questions: [
    {
      id: 'q-beam-1',
      statement:
        'A 6 m simply supported beam (pin A at left, roller B at right) carries a 15 kN downward load at 2 m from A. Find the vertical reaction By at roller B.',
      givenValues: 'L = 6 m, P = 15 kN downward at x = 2 m',
      diagramPath: 'images/beam-sample.png',
      diagramDescription: '6 m horizontal beam with pin A (0 m), roller B (6 m), and 15 kN downward load at 2 m.',
      answerType: 'numeric' as ProblemSetAnswerType,
      correctNumeric: 5.0,
      unit: 'kN',
      tolerance: 0.05,
      hints: [
        'Take moments about pin support A so Ax and Ay drop out.',
        'By × 6 m − 15 kN × 2 m = 0.',
      ],
      solutionSteps: [
        {
          id: 'step-1',
          title: 'Write moment equilibrium about A',
          equation: 'ΣM_A = 0  ⟹  By(6) − 15(2) = 0',
          explanation: 'Pin reactions pass through A with zero lever arm.',
        },
        {
          id: 'step-2',
          title: 'Solve for By',
          equation: 'By = 30 / 6 = 5.0 kN upward',
          explanation: 'Positive sign confirms the assumed upward reaction direction.',
        },
      ],
    },
    {
      id: 'q-beam-2',
      statement: 'Which support reaction is omitted when solving ΣFx = 0 on a beam with only vertical loads?',
      givenValues: 'Pin A and horizontal roller B',
      answerType: 'multiple_choice' as ProblemSetAnswerType,
      choices: [
        { label: 'A', text: 'By is always zero' },
        { label: 'B', text: 'Ax equals zero because no external horizontal loads act' },
        { label: 'C', text: 'Ay equals zero' },
      ],
      correctChoiceLabel: 'B',
      hints: ['Only pin A can resist horizontal forces in this setup.'],
      solutionSteps: [
        {
          id: 'step-1',
          title: 'Apply horizontal force balance',
          equation: 'ΣF_x = A_x = 0',
          explanation: 'With zero horizontal external loads, Ax = 0 kN.',
        },
      ],
    },
  ],
};

export const EXAMPLE_PROBLEM_SET_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Kasilag HTML Problem Set Template</title>
</head>
<body>
  <article class="kasilag-set" data-set-id="html-beam-template-1" data-topic="Beam Support Reactions" data-cluster="PSAD">
    <h1>Beam Support Reactions Practice Set</h1>

    <section class="question" data-id="q1" data-type="numeric" data-answer="8" data-unit="kN" data-tolerance="0.05">
      <h2>Question 1</h2>
      <p class="statement">A 6 m pin-roller beam supports a 12 kN downward load 2 m from pin A. Calculate vertical reaction Ay at pin A.</p>
      <p class="given">Given: Span L = 6 m, P = 12 kN at x = 2 m</p>
      <p class="hint">Hint: Solve By = 4 kN from ΣM_A = 0 first, then apply ΣFy = 0.</p>
      <div class="step" data-title="Moment about A" data-equation="By(6) - 12(2) = 0 -> By = 4 kN">Take moments about pin A.</div>
      <div class="step" data-title="Vertical force balance" data-equation="Ay + 4 - 12 = 0 -> Ay = 8 kN">Sum vertical forces to solve Ay.</div>
    </section>

    <section class="question" data-id="q2" data-type="multiple_choice" data-answer="A">
      <h2>Question 2</h2>
      <p class="statement">How many unknown reactions belong at a frictionless 2D pin support?</p>
      <ul>
        <li data-choice="A">Two (Ax and Ay)</li>
        <li data-choice="B">One (vertical only)</li>
        <li data-choice="C">Three (Ax, Ay, and moment M)</li>
      </ul>
    </section>

    <section class="question" data-id="q3" data-type="self_check">
      <h2>Question 3</h2>
      <p class="statement">Explain why taking moments at pin A simplifies solving By on a pin-roller beam.</p>
      <p class="answer">Answer: Ax and Ay pass through point A, so their moment arms equal zero.</p>
    </section>
  </article>
</body>
</html>`;

export const PROBLEM_SET_SCHEMA_DOC = `Kasilag Versioned Problem Set Format (v${PROBLEM_SET_SCHEMA_VERSION})
Required fields:
• format: "${PROBLEM_SET_FORMAT}", schemaVersion: ${PROBLEM_SET_SCHEMA_VERSION}
• id: stable unique string ID (prevents duplicate imports)
• title, topic, cluster ("PSAD" | "HGE" | "MSTE" | "Other")
• questions: array of 1+ question objects:
  - id, statement, givenValues?, diagramDescription?, diagramPath? (for ZIP relative paths)
  - answerType: "numeric" | "multiple_choice" | "self_check"
  - Numeric: correctNumeric (number), unit?, tolerance?
  - Multiple choice: choices ([{label, text}]), correctChoiceLabel
  - Self-check: expectedSelfCheckAnswer?
  - hints: string[], solutionSteps: [{ id, title, equation?, explanation }]`;

export function getSupportedModesForSet(questions: ProblemSetQuestion[]): {
  modes: string[];
  hasGuidedSteps: boolean;
  hasCheckedNumeric: boolean;
  hasMcq: boolean;
  hasSelfCheck: boolean;
} {
  const hasGuidedSteps = questions.some((q) => (q.solutionSteps || []).length > 0);
  const hasCheckedNumeric = questions.some(
    (q) => q.answerType === 'numeric' && typeof q.correctNumeric === 'number' && Number.isFinite(q.correctNumeric)
  );
  const hasMcq = questions.some(
    (q) =>
      q.answerType === 'multiple_choice' &&
      Array.isArray(q.choices) &&
      q.choices.length >= 2 &&
      Boolean(q.correctChoiceLabel)
  );
  const hasSelfCheck = questions.some((q) => q.answerType === 'self_check');

  const modes: string[] = [];
  if (hasGuidedSteps) modes.push('Guided steps');
  if (hasCheckedNumeric) modes.push('Checked numeric');
  if (hasMcq) modes.push('Multiple choice');
  if (hasSelfCheck) modes.push('Self-check');
  if (modes.length === 0 && questions.length > 0) modes.push('Self-check');

  return {
    modes,
    hasGuidedSteps,
    hasCheckedNumeric,
    hasMcq,
    hasSelfCheck,
  };
}

function normalizeQuestion(raw: any, index: number, imageLookup?: Map<string, string>): {
  question?: ProblemSetQuestion;
  errors: string[];
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { errors: [`Question ${index + 1}: must be a JSON object.`] };
  }

  const statement = String(raw.statement || raw.prompt || '').trim();
  if (!statement) {
    errors.push(`Question ${index + 1}: statement/prompt is required.`);
  }

  let answerType: ProblemSetAnswerType = 'self_check';
  if (raw.answerType === 'numeric' || raw.answerType === 'multiple_choice' || raw.answerType === 'self_check') {
    answerType = raw.answerType;
  } else if (typeof raw.correctNumeric === 'number') {
    answerType = 'numeric';
  } else if (Array.isArray(raw.choices) && raw.choices.length >= 2) {
    answerType = 'multiple_choice';
  }

  let correctNumeric: number | undefined;
  if (answerType === 'numeric') {
    const parsedNum = Number(raw.correctNumeric);
    if (!Number.isFinite(parsedNum)) {
      errors.push(`Question ${index + 1}: numeric answerType requires a finite correctNumeric value.`);
    } else {
      correctNumeric = parsedNum;
    }
  }

  let choices: Array<{ label: string; text: string }> | undefined;
  let correctChoiceLabel: string | undefined;
  if (answerType === 'multiple_choice') {
    const parsedChoices: Array<{ label: string; text: string }> = Array.isArray(raw.choices)
      ? raw.choices
          .map((c: any, idx: number) => ({
            label: String(c?.label || String.fromCharCode(65 + idx)).trim(),
            text: String(c?.text || '').trim(),
          }))
          .filter((c: { label: string; text: string }) => Boolean(c.text))
      : [];
    choices = parsedChoices;
    if (parsedChoices.length < 2) {
      errors.push(`Question ${index + 1}: multiple_choice requires at least 2 valid choices.`);
    }
    correctChoiceLabel = raw.correctChoiceLabel ? String(raw.correctChoiceLabel).trim() : undefined;
    if (!correctChoiceLabel || !parsedChoices.some((c) => c.label === correctChoiceLabel)) {
      errors.push(`Question ${index + 1}: correctChoiceLabel must match one of the provided choices.`);
    }
  }

  let diagramDataUrl =
    typeof raw.diagramDataUrl === 'string' && raw.diagramDataUrl.startsWith('data:')
      ? raw.diagramDataUrl
      : undefined;

  if (!diagramDataUrl && typeof raw.diagramPath === 'string' && imageLookup) {
    const cleanRel = raw.diagramPath.replace(/^\.\//, '').replace(/\\/g, '/').toLowerCase();
    const matched =
      imageLookup.get(cleanRel) ||
      imageLookup.get(cleanRel.split('/').pop() || '');
    if (matched) {
      diagramDataUrl = matched;
    } else {
      errors.push(`Question ${index + 1}: referenced ZIP image "${raw.diagramPath}" was not found inside the ZIP archive.`);
    }
  }

  const hints = Array.isArray(raw.hints)
    ? raw.hints.map((h: any) => String(h || '').trim()).filter(Boolean)
    : [];

  const solutionSteps: ProblemSetSolutionStep[] = Array.isArray(raw.solutionSteps)
    ? raw.solutionSteps
        .map((st: any, sIdx: number) => ({
          id: String(st?.id || `step-${index + 1}-${sIdx + 1}`),
          title: String(st?.title || `Step ${sIdx + 1}`).trim(),
          equation: st?.equation ? String(st.equation).trim() : undefined,
          explanation: String(st?.explanation || '').trim(),
        }))
        .filter((st: ProblemSetSolutionStep) => Boolean(st.explanation || st.equation))
    : [];

  if (errors.length > 0) return { errors };

  return {
    errors: [],
    question: {
      id: String(raw.id || `q-${Date.now()}-${index + 1}`),
      questionNumberLabel: raw.questionNumberLabel
        ? String(raw.questionNumberLabel).trim()
        : String(index + 1),
      situationGroupId: raw.situationGroupId ? String(raw.situationGroupId).trim() : undefined,
      situationTitle: raw.situationTitle ? String(raw.situationTitle).trim() : undefined,
      situationPrompt: raw.situationPrompt ? String(raw.situationPrompt).trim() : undefined,
      statement,
      givenValues: raw.givenValues ? String(raw.givenValues).trim() : undefined,
      diagramDataUrl,
      diagramAssetKey: typeof raw.diagramAssetKey === 'string' ? raw.diagramAssetKey : undefined,
      diagramDescription: raw.diagramDescription ? String(raw.diagramDescription).trim() : undefined,
      answerType,
      correctNumeric,
      unit: raw.unit ? String(raw.unit).trim() : undefined,
      tolerance:
        typeof raw.tolerance === 'number' && Number.isFinite(raw.tolerance) && raw.tolerance >= 0
          ? raw.tolerance
          : answerType === 'numeric'
          ? 0.01
          : undefined,
      choices,
      correctChoiceLabel,
      expectedSelfCheckAnswer: raw.expectedSelfCheckAnswer
        ? String(raw.expectedSelfCheckAnswer).trim()
        : undefined,
      hints,
      solutionSteps,
    },
  };
}

export function shuffleQuestionsKeepingSituations(
  questions: ProblemSetQuestion[]
): ProblemSetQuestion[] {
  const blocks: ProblemSetQuestion[][] = [];
  const groupIndexById = new Map<string, number>();

  for (const q of questions) {
    if (q.situationGroupId) {
      const existingIdx = groupIndexById.get(q.situationGroupId);
      if (existingIdx !== undefined) {
        blocks[existingIdx].push(q);
      } else {
        groupIndexById.set(q.situationGroupId, blocks.length);
        blocks.push([q]);
      }
    } else {
      blocks.push([q]);
    }
  }

  for (let i = blocks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = blocks[i];
    blocks[i] = blocks[j];
    blocks[j] = tmp;
  }

  return blocks.flat();
}

export function validateAndParseProblemSetJson(
  jsonText: string,
  imageLookup?: Map<string, string>
): { ok: boolean; set?: CustomProblemSet; errors: string[] } {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonText);
  } catch (e: any) {
    return { ok: false, errors: [`Invalid JSON syntax: ${e?.message || 'parse failed'}`] };
  }

  const errors: string[] = [];
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, errors: ['Root JSON payload must be an object.'] };
  }
  if (parsed.schemaVersion !== PROBLEM_SET_SCHEMA_VERSION) {
    errors.push(
      `Unsupported or missing schemaVersion (${String(parsed.schemaVersion)}). Expected schemaVersion: ${PROBLEM_SET_SCHEMA_VERSION}.`
    );
  }
  const title = String(parsed.title || '').trim();
  if (!title) errors.push('Problem set "title" is required.');
  if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    errors.push('Problem set "questions" must contain at least 1 question.');
  }

  const normalizedQuestions: ProblemSetQuestion[] = [];
  if (Array.isArray(parsed.questions)) {
    parsed.questions.forEach((rawQ: any, i: number) => {
      const res = normalizeQuestion(rawQ, i, imageLookup);
      if (res.errors.length > 0) errors.push(...res.errors);
      else if (res.question) normalizedQuestions.push(res.question);
    });
  }

  if (errors.length > 0) return { ok: false, errors };

  const clusterVal = parsed.cluster;
  const cluster: Cluster =
    clusterVal === 'PSAD' || clusterVal === 'HGE' || clusterVal === 'MSTE'
      ? clusterVal
      : 'Other';
  const now = new Date().toISOString();

  return {
    ok: true,
    errors: [],
    set: {
      id: String(parsed.id || `set-import-${Date.now()}`),
      schemaVersion: PROBLEM_SET_SCHEMA_VERSION,
      format: String(parsed.format || PROBLEM_SET_FORMAT),
      title,
      courseId: String(parsed.courseId || 'structural'),
      chapterId: parsed.chapterId ? String(parsed.chapterId) : undefined,
      topic: String(parsed.topic || title).trim(),
      cluster,
      sourceMaterialTitle: parsed.sourceMaterialTitle
        ? String(parsed.sourceMaterialTitle).trim()
        : undefined,
      linkedSourceId: parsed.linkedSourceId ? String(parsed.linkedSourceId) : undefined,
      answerKeyMaterialTitle: parsed.answerKeyMaterialTitle
        ? String(parsed.answerKeyMaterialTitle).trim()
        : undefined,
      linkedAnswerKeySourceId: parsed.linkedAnswerKeySourceId
        ? String(parsed.linkedAnswerKeySourceId)
        : undefined,
      origin: imageLookup && imageLookup.size > 0 ? 'zip' : 'json',
      status: 'published',
      questions: normalizedQuestions,
      createdAt: now,
      updatedAt: now,
    },
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  const NodeBuffer = (globalThis as any).Buffer;
  if (NodeBuffer) {
    return NodeBuffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  return btoa(binary);
}

function getImageMimeFromName(name: string): string | null {
  const lower = name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return null;
}

async function decompressBytes(
  data: Uint8Array,
  format: 'deflate-raw' | 'deflate'
): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error(`DecompressionStream (${format}) is not supported on this runtime.`);
  }
  const ds = new DecompressionStream(format);
  const writer = ds.writable.getWriter();
  await writer.write(new Uint8Array(data));
  await writer.close();
  const ab = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(ab);
}

export async function parseZipProblemSet(
  buffer: ArrayBuffer
): Promise<{ ok: boolean; set?: CustomProblemSet; errors: string[] }> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Locate End of Central Directory (0x06054b50) to get exact sizes even when bit 3 (data descriptor) is set
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    return { ok: false, errors: ['File is not a valid ZIP archive (missing EOCD header).'] };
  }

  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const cdEntries = view.getUint16(eocdOffset + 10, true);

  let jsonText: string | null = null;
  const imageLookup = new Map<string, string>();
  const errors: string[] = [];

  let ptr = cdOffset;
  const decoder = new TextDecoder('utf-8');

  for (let i = 0; i < cdEntries; i++) {
    if (ptr + 46 > bytes.length || view.getUint32(ptr, true) !== 0x02014b50) {
      errors.push('Corrupted ZIP central directory entry.');
      break;
    }
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHdrOffset = view.getUint32(ptr + 42, true);
    const entryName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    if (entryName.endsWith('/') || entryName.startsWith('__MACOSX')) continue;

    if (localHdrOffset + 30 > bytes.length || view.getUint32(localHdrOffset, true) !== 0x04034b50) {
      errors.push(`Invalid local header for ZIP entry "${entryName}".`);
      continue;
    }
    const lNameLen = view.getUint16(localHdrOffset + 26, true);
    const lExtraLen = view.getUint16(localHdrOffset + 28, true);
    const dataStart = localHdrOffset + 30 + lNameLen + lExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compSize);

    let unpacked: Uint8Array;
    if (method === 0) {
      unpacked = rawSlice;
    } else if (method === 8) {
      try {
        unpacked = await decompressBytes(rawSlice, 'deflate-raw');
      } catch (err: any) {
        return {
          ok: false,
          errors: [
            `Could not decompress "${entryName}" inside ZIP (${err?.message || 'deflate error'}).`,
          ],
        };
      }
    } else {
      errors.push(`Unsupported ZIP compression method (${method}) for "${entryName}".`);
      continue;
    }

    const cleanName = entryName.replace(/^\.\//, '').replace(/\\/g, '/').toLowerCase();
    if (cleanName.endsWith('.json') && !jsonText) {
      jsonText = decoder.decode(unpacked);
    } else {
      const mime = getImageMimeFromName(cleanName);
      if (mime) {
        const dataUri = `data:${mime};base64,${bytesToBase64(unpacked)}`;
        imageLookup.set(cleanName, dataUri);
        const baseName = cleanName.split('/').pop() || cleanName;
        if (!imageLookup.has(baseName)) imageLookup.set(baseName, dataUri);
      }
    }
  }

  if (!jsonText) {
    return {
      ok: false,
      errors: [...errors, 'ZIP archive does not contain a problem-set .json file.'],
    };
  }

  const res = validateAndParseProblemSetJson(jsonText, imageLookup);
  return {
    ok: res.ok && errors.length === 0,
    set: res.set,
    errors: [...errors, ...res.errors],
  };
}

export interface TextExtractionDraftResult {
  ok: boolean;
  title: string;
  questions: ProblemSetQuestion[];
  proposedAnswerBank?: WorksheetProposedEntry[];
  warnings: string[];
  isScannedPdf?: boolean;
  isUnsupportedHtml?: boolean;
  canOpenInStudyViewer?: boolean;
  extractedRawText?: string;
}

export function normalizeQuestionNumberKey(raw?: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/^(?:question|problem|prob\.?|item|q\.?)\s*/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function parseExplicitAnswerValue(rawAnswer: string, hasChoices?: boolean): {
  answerType: ProblemSetAnswerType;
  numericValue?: number;
  unit?: string;
  choiceLabel?: string;
  expectedText?: string;
} {
  const trimmed = rawAnswer.trim();
  if (hasChoices && /^[A-Da-d](?:[\.\)\s:]|$)/.test(trimmed)) {
    return {
      answerType: 'multiple_choice',
      choiceLabel: trimmed[0].toUpperCase(),
      expectedText: trimmed,
    };
  }
  const numUnitMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*([A-Za-z·°\/\^0-9]+)?$/);
  if (numUnitMatch && Number.isFinite(Number(numUnitMatch[1]))) {
    return {
      answerType: 'numeric',
      numericValue: Number(numUnitMatch[1]),
      unit: numUnitMatch[2] || undefined,
      expectedText: trimmed,
    };
  }
  if (/^[A-Da-d]$/.test(trimmed)) {
    return {
      answerType: 'multiple_choice',
      choiceLabel: trimmed.toUpperCase(),
      expectedText: trimmed,
    };
  }
  return {
    answerType: 'self_check',
    expectedText: trimmed,
  };
}

export function parseAnswerKeyAndSolutions(
  rawText: string,
  sourceLabel = 'Attached Answer Key'
): WorksheetProposedEntry[] {
  const expanded = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\s+(?=(?:Question|Problem|Q)?\s*\d+[a-z]?\s*[\.\):])/gi, '\n')
    .replace(/\s+(?=(?:Step\s*\d+|Hint)\s*:)/gi, '\n');

  const lines = expanded
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const entries: WorksheetProposedEntry[] = [];
  let current: { num: string; bodyLines: string[] } | null = null;
  let sectionMode: 'answers' | 'solutions' = 'answers';

  const flush = () => {
    if (!current) return;
    const hints: string[] = [];
    const steps: ProblemSetSolutionStep[] = [];
    let answerLine: string | undefined;
    const looseExplanation: string[] = [];

    for (const line of current.bodyLines) {
      if (/^Hint\s*:/i.test(line)) {
        hints.push(line.replace(/^Hint\s*:/i, '').trim());
      } else if (/^Step\s*\d+\s*:/i.test(line)) {
        const clean = line.replace(/^Step\s*\d+\s*:/i, '').trim();
        steps.push({
          id: `ak-step-${current.num}-${steps.length + 1}`,
          title: `Step ${steps.length + 1}`,
          explanation: clean,
        });
      } else if (/^(?:Answer|Ans\.?|Key)\s*:/i.test(line)) {
        answerLine = line.replace(/^(?:Answer|Ans\.?|Key)\s*:/i, '').trim();
      } else if (!answerLine && sectionMode === 'answers' && line.length < 70 && steps.length === 0) {
        answerLine = line;
      } else {
        looseExplanation.push(line);
      }
    }

    if (looseExplanation.length > 0) {
      steps.push({
        id: `ak-sol-${current.num}-${steps.length + 1}`,
        title: sectionMode === 'solutions' ? 'Worked solution' : 'Solution note',
        explanation: looseExplanation.join(' '),
      });
    }

    const parsedAns = answerLine ? parseExplicitAnswerValue(answerLine) : undefined;
    entries.push({
      questionNumber: current.num,
      answerType: parsedAns?.answerType,
      numericValue: parsedAns?.numericValue,
      unit: parsedAns?.unit,
      choiceLabel: parsedAns?.choiceLabel,
      expectedText: parsedAns?.expectedText,
      hints: hints.length > 0 ? hints : undefined,
      solutionSteps: steps.length > 0 ? steps : undefined,
      sourceLabel,
      confirmed: false,
    });
    current = null;
  };

  for (const line of lines) {
    if (/^(?:WORKED\s+SOLUTIONS?|SOLUTIONS?\s+SECTION)\s*:?$/i.test(line)) {
      flush();
      sectionMode = 'solutions';
      continue;
    }
    if (/^(?:ANSWER\s+KEY|ANSWERS?)\s*:?$/i.test(line)) {
      flush();
      sectionMode = 'answers';
      continue;
    }

    const itemMatch = line.match(
      /^(?:(?:Question|Problem|Prob\.?|Solution|Sol\.?|Q)\s*#?\s*)?(\d+(?:\.\d+)?[a-z]?)\s*[\.\):-]\s*(.+)$/i
    );
    if (itemMatch) {
      flush();
      current = {
        num: itemMatch[1],
        bodyLines: [itemMatch[2].trim()],
      };
    } else if (current) {
      current.bodyLines.push(line);
    }
  }
  flush();

  // Merge entries sharing the same normalized question number (e.g. Answer Key + Worked Solution)
  const mergedMap = new Map<string, WorksheetProposedEntry>();
  for (const entry of entries) {
    const k = normalizeQuestionNumberKey(entry.questionNumber);
    const prev = mergedMap.get(k);
    if (!prev) {
      mergedMap.set(k, entry);
    } else {
      mergedMap.set(k, {
        ...prev,
        answerType: prev.answerType || entry.answerType,
        numericValue: prev.numericValue ?? entry.numericValue,
        unit: prev.unit || entry.unit,
        choiceLabel: prev.choiceLabel || entry.choiceLabel,
        expectedText: prev.expectedText || entry.expectedText,
        hints: [...(prev.hints || []), ...(entry.hints || [])],
        solutionSteps: [...(prev.solutionSteps || []), ...(entry.solutionSteps || [])],
        sourceLabel: prev.sourceLabel || entry.sourceLabel,
      });
    }
  }

  return Array.from(mergedMap.values());
}

export function applyProposedAnswerBankToQuestions(
  questions: ProblemSetQuestion[],
  proposedBank: WorksheetProposedEntry[],
  autoConfirmForSimpleImport = false
): ProblemSetQuestion[] {
  const byKey = new Map<string, WorksheetProposedEntry>();
  proposedBank.forEach((entry) => {
    const k = normalizeQuestionNumberKey(entry.questionNumber);
    if (k) byKey.set(k, entry);
  });

  return questions.map((q, idx) => {
    const qKey = normalizeQuestionNumberKey(q.questionNumberLabel || String(idx + 1));
    const match = byKey.get(qKey);
    if (!match) return q;

    const alreadyConfirmed = q.proposedMatch?.confirmed === true;
    const nextProposed: WorksheetProposedEntry = {
      ...match,
      confirmed: autoConfirmForSimpleImport ? true : alreadyConfirmed,
    };

    if (!autoConfirmForSimpleImport) {
      return {
        ...q,
        proposedMatch: nextProposed,
        importNeedsReview: true,
        importReviewNote: q.importReviewNote || `Proposed match found for #${match.questionNumber}. Confirm in Step 4.`,
      };
    }

    let answerType = q.answerType;
    let correctNumeric = q.correctNumeric;
    let unit = q.unit;
    let correctChoiceLabel = q.correctChoiceLabel;
    let expectedSelfCheckAnswer = q.expectedSelfCheckAnswer;

    if (q.choices && q.choices.length >= 2 && match.choiceLabel) {
      answerType = 'multiple_choice';
      correctChoiceLabel = match.choiceLabel;
    } else if (typeof match.numericValue === 'number' && Number.isFinite(match.numericValue)) {
      answerType = 'numeric';
      correctNumeric = match.numericValue;
      unit = match.unit || q.unit;
    } else if (match.expectedText) {
      expectedSelfCheckAnswer = match.expectedText;
    }

    return {
      ...q,
      answerType,
      correctNumeric,
      unit,
      tolerance: answerType === 'numeric' ? q.tolerance ?? 0.05 : q.tolerance,
      correctChoiceLabel,
      expectedSelfCheckAnswer,
      hints: match.hints && match.hints.length > 0 ? match.hints : q.hints,
      solutionSteps:
        match.solutionSteps && match.solutionSteps.length > 0 ? match.solutionSteps : q.solutionSteps,
      proposedMatch: nextProposed,
      importNeedsReview: false,
    };
  });
}

function parseQuestionsFromPlainText(
  rawText: string,
  requireAnswerConfirmation = false
): {
  title: string;
  questions: ProblemSetQuestion[];
  proposedAnswerBank: WorksheetProposedEntry[];
  warnings: string[];
} {
  // Split out trailing Answer Key / Worked Solutions block before parsing stems
  const keySplitRegex = /\n\s*(?:ANSWER\s+KEY|ANSWERS|WORKED\s+SOLUTIONS?|SOLUTIONS?\s+SECTION)\s*:?\s*\n/i;
  const splitMatch = rawText.replace(/\r\n/g, '\n').split(keySplitRegex);
  const bodyPart = splitMatch[0] || '';
  const trailingKeyPart =
    splitMatch.length > 1
      ? rawText.replace(/\r\n/g, '\n').slice(bodyPart.length).trim()
      : '';

  const expanded = bodyPart
    .replace(/\r\n/g, '\n')
    .replace(/\s+(?=(?:Situation|SITUATION)\s*[A-Z0-9]+[\.\):]?)/g, '\n')
    .replace(/\s+(?=(?:Given|Data|Hint|Answer|Ans\.?|Key|Solution|Step\s*\d+)\s*:)/gi, '\n')
    .replace(/\s+(?=(?:Question|Problem|Prob\.?|Item)\s*\d+\s*[\.\):]|\b\d{1,2}[a-z]?\s*[\.\)]\s+[A-Z])/g, '\n');

  const lines = expanded
    .split('\n')
    .map((l) => l.trim());

  const title =
    lines.find(
      (l) =>
        l.length >= 4 &&
        !/^(?:Situation\s*[A-Z0-9]+|(?:Question|Problem|Prob\.?|Item)\s*\d+|Q\s*\d+|\d+[a-z]?)\s*[\.\):]/i.test(l) &&
        !/^(?:Given|Data|Hint|Answer|Ans\.?|Key|Solution|Step\s*\d+)\s*:/i.test(l)
    ) || 'Extracted Problem Set';

  // Detect situation headers (e.g. "Situation 1: A simply supported beam...", "Questions 1-3 refer to:")
  const situationHeaderRegex =
    /^(?:Situation\s*([A-Z0-9]+)\s*[:\.\-\)]?\s*(.*)|Questions?\s+\d+\s*(?:to|–|-)\s*(\d+)\s*refer\s+to\s*:?\s*(.*))$/i;
  const standaloneHeaderRegex =
    /^(?:Independent(?:\s+questions?)?|Standalone(?:\s+questions?)?|End\s+Situation|Part\s+[A-Z0-9]+|Section\s+[A-Z0-9]+)\s*:?$/i;
  const startRegex =
    /^(?:(?:Question|Problem|Prob\.?|Item)\s*(\d+[a-z]?)|Q\s*(\d+[a-z]?)|(\d+(?:\.\d+)?[a-z]?)\s*[\.\)])\s+(.+)$/i;

  let activeSituation:
    | { groupId: string; title: string; promptLines: string[]; endNumber?: number }
    | null = null;
  let collectingSituationPrompt = false;

  interface RawBlock {
    numberLabel: string;
    lines: string[];
    situationGroupId?: string;
    situationTitle?: string;
    situationPrompt?: string;
  }

  const blocks: RawBlock[] = [];
  let current: RawBlock | null = null;

  for (const line of lines) {
    if (!line || line === title) continue;

    if (standaloneHeaderRegex.test(line)) {
      if (current) {
        blocks.push(current);
        current = null;
      }
      activeSituation = null;
      collectingSituationPrompt = false;
      continue;
    }

    const sitMatch = line.match(situationHeaderRegex);
    if (sitMatch) {
      if (current) {
        blocks.push(current);
        current = null;
      }
      const sitCode = sitMatch[1] || String(blocks.length + 1);
      const endNum = sitMatch[3] ? parseInt(sitMatch[3], 10) : undefined;
      const sitRest = (sitMatch[2] || sitMatch[4] || '').trim();
      activeSituation = {
        groupId: `sit-grp-${sitCode.toLowerCase()}-${Date.now().toString().slice(-4)}`,
        title: sitMatch[1] ? `Situation ${sitCode}` : 'Shared Situation',
        promptLines: sitRest ? [sitRest] : [],
        endNumber: Number.isFinite(endNum) ? endNum : undefined,
      };
      collectingSituationPrompt = true;
      continue;
    }

    const qMatch = line.match(startRegex);
    if (qMatch) {
      if (current) blocks.push(current);
      collectingSituationPrompt = false;
      const numLabel = qMatch[1] || qMatch[2] || qMatch[3] || String(blocks.length + 1);
      const firstBody = qMatch[4].trim();
      const baseNum = parseInt(numLabel, 10);
      if (
        /^Independent(?:\s+question)?\b/i.test(firstBody) ||
        (activeSituation &&
          activeSituation.endNumber !== undefined &&
          Number.isFinite(baseNum) &&
          baseNum > activeSituation.endNumber)
      ) {
        activeSituation = null;
      }
      const sitForBlock = activeSituation as {
        groupId: string;
        title: string;
        promptLines: string[];
        endNumber?: number;
      } | null;
      current = {
        numberLabel: numLabel,
        lines: [firstBody],
        situationGroupId: sitForBlock?.groupId,
        situationTitle: sitForBlock?.title,
        situationPrompt: sitForBlock ? sitForBlock.promptLines.join(' ').trim() : undefined,
      };
      continue;
    }

    if (collectingSituationPrompt && activeSituation) {
      activeSituation.promptLines.push(line);
      continue;
    }

    if (current) {
      current.lines.push(line);
    } else if (blocks.length === 0) {
      current = { numberLabel: '1', lines: [line] };
    }
  }
  if (current) blocks.push(current);

  const inlineBank: WorksheetProposedEntry[] = [];
  const questions: ProblemSetQuestion[] = blocks
    .map((block, idx) => {
      const statementParts: string[] = [];
      let givenValues: string | undefined;
      const choices: Array<{ label: string; text: string }> = [];
      const hints: string[] = [];
      const steps: ProblemSetSolutionStep[] = [];
      let explicitAnswerLine: string | undefined;

      for (const line of block.lines) {
        const choiceMatch = line.match(/^(?:\(?([A-Da-d])[\.\)]|([A-Da-d])\s*:)\s+(.+)$/);
        if (choiceMatch) {
          choices.push({
            label: (choiceMatch[1] || choiceMatch[2]).toUpperCase(),
            text: choiceMatch[3].trim(),
          });
          continue;
        }
        if (/^(?:Given|Data)\s*:/i.test(line)) {
          givenValues = line.replace(/^(?:Given|Data)\s*:/i, '').trim();
          continue;
        }
        if (/^Hint\s*:/i.test(line)) {
          hints.push(line.replace(/^Hint\s*:/i, '').trim());
          continue;
        }
        if (/^(?:Step\s*\d+|Solution)\s*:/i.test(line)) {
          const text = line.replace(/^(?:Step\s*\d+|Solution)\s*:/i, '').trim();
          steps.push({
            id: `step-${idx + 1}-${steps.length + 1}`,
            title: `Extracted step ${steps.length + 1}`,
            explanation: text,
          });
          continue;
        }
        if (/^(?:Answer|Ans\.?|Key)\s*:/i.test(line)) {
          explicitAnswerLine = line.replace(/^(?:Answer|Ans\.?|Key)\s*:/i, '').trim();
          continue;
        }
        statementParts.push(line);
      }

      const statement = statementParts.join(' ').trim();
      if (!statement) return null;

      let answerType: ProblemSetAnswerType = 'self_check';
      let correctNumeric: number | undefined;
      let unit: string | undefined;
      let correctChoiceLabel: string | undefined;
      let expectedSelfCheckAnswer: string | undefined;
      let proposedMatch: WorksheetProposedEntry | undefined;

      if (explicitAnswerLine) {
        const parsedAns = parseExplicitAnswerValue(explicitAnswerLine, choices.length >= 2);
        if (requireAnswerConfirmation) {
          proposedMatch = {
            questionNumber: block.numberLabel,
            ...parsedAns,
            sourceLabel: 'Detected in worksheet',
            confirmed: false,
          };
          inlineBank.push(proposedMatch);
        } else {
          if (parsedAns.answerType === 'multiple_choice' && parsedAns.choiceLabel) {
            answerType = 'multiple_choice';
            correctChoiceLabel = parsedAns.choiceLabel;
          } else if (parsedAns.answerType === 'numeric' && typeof parsedAns.numericValue === 'number') {
            answerType = 'numeric';
            correctNumeric = parsedAns.numericValue;
            unit = parsedAns.unit;
          } else {
            expectedSelfCheckAnswer = parsedAns.expectedText;
          }
        }
      }

      return {
        id: `ext-q-${Date.now()}-${idx + 1}`,
        questionNumberLabel: block.numberLabel,
        situationGroupId: block.situationGroupId,
        situationTitle: block.situationTitle,
        situationPrompt: block.situationPrompt,
        statement,
        givenValues,
        answerType,
        correctNumeric,
        unit,
        tolerance: answerType === 'numeric' ? 0.05 : undefined,
        choices: choices.length >= 2 ? choices : undefined,
        correctChoiceLabel,
        expectedSelfCheckAnswer,
        hints,
        solutionSteps: steps,
        proposedMatch,
      } as ProblemSetQuestion;
    })
    .filter((q): q is ProblemSetQuestion => Boolean(q));

  const trailingBank = trailingKeyPart
    ? parseAnswerKeyAndSolutions(trailingKeyPart, 'Worksheet Answer Key / Solutions')
    : [];
  const mergedBank = [...inlineBank, ...trailingBank];
  const finalQuestions =
    trailingBank.length > 0
      ? applyProposedAnswerBankToQuestions(questions, trailingBank, !requireAnswerConfirmation)
      : questions;

  const warnings: string[] = [];
  if (
    finalQuestions.some(
      (q) => q.answerType === 'self_check' && !q.expectedSelfCheckAnswer && !q.proposedMatch
    )
  ) {
    warnings.push(
      'Questions without explicitly supplied answers are kept as Self-check. No answers or worked solutions were invented.'
    );
  }
  return { title, questions: finalQuestions, proposedAnswerBank: mergedBank, warnings };
}

export function extractFromPlainTextDraft(
  rawText: string,
  requireAnswerConfirmation = false
): TextExtractionDraftResult {
  const res = parseQuestionsFromPlainText(rawText, requireAnswerConfirmation);
  return {
    ok: res.questions.length > 0,
    title: res.title,
    questions: res.questions,
    proposedAnswerBank: res.proposedAnswerBank,
    warnings: res.warnings,
    extractedRawText: rawText,
  };
}

export function parseHtmlToDraftSet(
  rawHtml: string,
  requireAnswerConfirmation = false
): TextExtractionDraftResult {
  if (typeof DOMParser === 'undefined') {
    const stripped = rawHtml.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, '\n');
    const res = extractFromPlainTextDraft(stripped, requireAnswerConfirmation);
    return {
      ...res,
      isUnsupportedHtml: !res.ok,
      canOpenInStudyViewer: true,
    };
  }

  // Strip scripts, iframes, and inline event handlers BEFORE DOM parsing (inert extraction)
  const sanitized = rawHtml
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  const doc = new DOMParser().parseFromString(sanitized, 'text/html');
  const setTitle =
    doc.querySelector('h1')?.textContent?.trim() ||
    doc.querySelector('title')?.textContent?.trim() ||
    'Imported HTML Problem Set';

  const qElements = Array.from(
    doc.querySelectorAll('section.question, .question, [data-question], article.question')
  );

  if (qElements.length > 0) {
    const extracted: ProblemSetQuestion[] = [];
    const warnings: string[] = [];

    qElements.forEach((el, idx) => {
      const statement =
        el.querySelector('.statement, .prompt, p')?.textContent?.trim() ||
        el.textContent?.trim() ||
        '';
      if (!statement) return;

      const sitWrapper = el.closest('.situation, [data-situation]');
      const sitIdAttr = sitWrapper?.getAttribute('data-situation-id') || undefined;
      const situationGroupId = sitWrapper
        ? sitIdAttr || `html-sit-${idx + 1}`
        : undefined;
      const situationTitle = sitWrapper?.querySelector('.situation-title, h2, h3')?.textContent?.trim();
      const situationPrompt = sitWrapper?.querySelector('.situation-prompt, .stem')?.textContent?.trim();

      const givenValues = el.querySelector('.given')?.textContent?.replace(/^Given\s*:/i, '').trim();
      const img = el.querySelector('img') || sitWrapper?.querySelector('img');
      const imgSrc = img?.getAttribute('src') || '';
      const diagramDataUrl = imgSrc.startsWith('data:image/') ? imgSrc : undefined;
      if (img && !diagramDataUrl) {
        warnings.push(`Question ${idx + 1}: external HTML image "${imgSrc}" cannot be embedded offline; crop or attach an image instead.`);
      }
      const diagramDescription = img?.getAttribute('alt')?.trim() || undefined;

      const choiceEls = Array.from(el.querySelectorAll('li[data-choice], .choice'));
      const choices = choiceEls
        .map((ce, ci) => ({
          label: (ce.getAttribute('data-choice') || String.fromCharCode(65 + ci)).toUpperCase(),
          text: ce.textContent?.trim() || '',
        }))
        .filter((c) => Boolean(c.text));

      const dataType = el.getAttribute('data-type');
      const dataAns = el.getAttribute('data-answer')?.trim();
      const unit = el.getAttribute('data-unit')?.trim();
      const tolRaw = el.getAttribute('data-tolerance');
      const numLabel = el.getAttribute('data-number') || String(idx + 1);

      let answerType: ProblemSetAnswerType = 'self_check';
      let correctNumeric: number | undefined;
      let correctChoiceLabel: string | undefined;
      let expectedSelfCheckAnswer =
        el.querySelector('.answer')?.textContent?.replace(/^(?:Answer|Ans)\s*:/i, '').trim() || undefined;

      if (dataType === 'numeric' && dataAns && Number.isFinite(Number(dataAns))) {
        answerType = 'numeric';
        correctNumeric = Number(dataAns);
      } else if (
        (dataType === 'multiple_choice' || choices.length >= 2) &&
        dataAns &&
        choices.some((c) => c.label === dataAns.toUpperCase())
      ) {
        answerType = 'multiple_choice';
        correctChoiceLabel = dataAns.toUpperCase();
      } else if (dataAns) {
        expectedSelfCheckAnswer = dataAns;
      }

      const hints = Array.from(el.querySelectorAll('.hint'))
        .map((h) => h.textContent?.replace(/^Hint\s*:/i, '').trim() || '')
        .filter(Boolean);

      const solutionSteps: ProblemSetSolutionStep[] = Array.from(el.querySelectorAll('.step'))
        .map((s, si) => ({
          id: `html-step-${idx + 1}-${si + 1}`,
          title: s.getAttribute('data-title') || `Step ${si + 1}`,
          equation: s.getAttribute('data-equation') || undefined,
          explanation: s.textContent?.trim() || '',
        }))
        .filter((st) => Boolean(st.explanation || st.equation));

      extracted.push({
        id: el.getAttribute('data-id') || `html-q-${Date.now()}-${idx + 1}`,
        questionNumberLabel: numLabel,
        situationGroupId,
        situationTitle,
        situationPrompt,
        statement,
        givenValues,
        diagramDataUrl,
        diagramDescription,
        answerType,
        correctNumeric,
        unit,
        tolerance: tolRaw && Number.isFinite(Number(tolRaw)) ? Number(tolRaw) : 0.01,
        choices: choices.length >= 2 ? choices : undefined,
        correctChoiceLabel,
        expectedSelfCheckAnswer,
        hints,
        solutionSteps,
      });
    });

    if (extracted.length > 0) {
      if (extracted.some((q) => q.answerType === 'self_check' && !q.expectedSelfCheckAnswer)) {
        warnings.push('Questions without explicitly supplied answers are marked Self-check.');
      }
      return {
        ok: true,
        title: setTitle,
        questions: extracted,
        warnings,
        canOpenInStudyViewer: true,
      };
    }
  }

  // Fallback to numbered block extraction from clean body text
  const plain = (doc.body?.textContent || '').trim();
  const textParsed = parseQuestionsFromPlainText(plain, requireAnswerConfirmation);
  if (textParsed.questions.length === 0) {
    return {
      ok: false,
      title: setTitle,
      questions: [],
      isUnsupportedHtml: true,
      warnings: [
        'Unsupported HTML structure: no documented .question blocks or numbered question text found. Import a supported template, enter questions manually, or open the original in the isolated viewer.',
      ],
      canOpenInStudyViewer: true,
      extractedRawText: plain,
    };
  }
  return {
    ok: true,
    title: setTitle,
    questions: textParsed.questions,
    proposedAnswerBank: textParsed.proposedAnswerBank,
    warnings: [
      ...textParsed.warnings,
      'Extracted via fallback plain-text parser from unstructured HTML; verify equations and numbering carefully.',
    ],
    canOpenInStudyViewer: true,
    extractedRawText: plain,
  };
}

function decodePdfLiteralString(raw: string): string {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\(\d{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextOperatorsFromStream(streamContent: string): string {
  const parts: string[] = [];
  // Match (...) Tj or [(...) ...] TJ
  const opRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|\[((?:[^[\]]|\([^()]*\))*)\]\s*TJ/g;
  let match: RegExpExecArray | null;
  while ((match = opRegex.exec(streamContent)) !== null) {
    if (match[1] !== undefined) {
      parts.push(decodePdfLiteralString(match[1]));
    } else if (match[2] !== undefined) {
      const innerStrs = match[2].match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g) || [];
      parts.push(innerStrs.map((s) => decodePdfLiteralString(s.slice(1, -1))).join(''));
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export async function parsePdfToDraftSet(
  buffer: ArrayBuffer,
  fileName: string,
  requireAnswerConfirmation = false
): Promise<TextExtractionDraftResult> {
  const bytes = new Uint8Array(buffer);
  const latin1 = new TextDecoder('latin1').decode(bytes);

  if (!latin1.startsWith('%PDF')) {
    return {
      ok: false,
      title: fileName,
      questions: [],
      warnings: ['File does not start with a %PDF header.'],
    };
  }

  const imageObjectCount = (latin1.match(/\/Subtype\s*\/Image/g) || []).length;
  const extractedChunks: string[] = [];

  // Scan PDF stream blocks safely
  let searchPos = 0;
  while (true) {
    const streamIdx = latin1.indexOf('stream', searchPos);
    if (streamIdx === -1) break;
    const endIdx = latin1.indexOf('endstream', streamIdx);
    if (endIdx === -1) break;

    const headerWindow = latin1.slice(Math.max(0, streamIdx - 220), streamIdx);
    let bodyStart = streamIdx + 6;
    if (latin1[bodyStart] === '\r' && latin1[bodyStart + 1] === '\n') bodyStart += 2;
    else if (latin1[bodyStart] === '\n' || latin1[bodyStart] === '\r') bodyStart += 1;

    const rawSlice = bytes.subarray(bodyStart, endIdx);
    const isFlate = /\/FlateDecode/i.test(headerWindow);

    try {
      let decodedStr = '';
      if (isFlate && typeof DecompressionStream !== 'undefined') {
        const out = await decompressBytes(rawSlice, 'deflate');
        decodedStr = new TextDecoder('latin1').decode(out);
      } else if (!isFlate) {
        decodedStr = latin1.slice(bodyStart, endIdx);
      }

      if (decodedStr && (decodedStr.includes('Tj') || decodedStr.includes('TJ'))) {
        const text = extractTextOperatorsFromStream(decodedStr);
        if (text) extractedChunks.push(text);
      }
    } catch {
      // Skip compressed non-text streams or unsupported filters cleanly
    }

    searchPos = endIdx + 9;
  }

  const combinedText = extractedChunks.join('\n').trim();
  const readableLetters = (combinedText.match(/[A-Za-z0-9]/g) || []).length;

  if (readableLetters < 25) {
    return {
      ok: false,
      title: fileName.replace(/\.pdf$/i, ''),
      questions: [],
      isScannedPdf: true,
      extractedRawText: combinedText,
      warnings: [
        imageObjectCount > 0
          ? 'This PDF appears to be scanned or image-based (no extractable PDF text found). Use page images / crops or enter the question text manually, and keep the original PDF linked in Study.'
          : 'No extractable plain-text operators were found in this PDF (custom font encoding or scanned pages). Use page images / crops or enter questions manually.',
      ],
    };
  }

  const parsed = parseQuestionsFromPlainText(combinedText, requireAnswerConfirmation);
  return {
    ok: parsed.questions.length > 0,
    title: parsed.title || fileName.replace(/\.pdf$/i, ''),
    questions: parsed.questions,
    proposedAnswerBank: parsed.proposedAnswerBank,
    warnings: [
      ...parsed.warnings,
      'Review extracted numbering, equations, and units carefully. Attach or crop diagram images manually if embedded page graphics were not extracted.',
    ],
    extractedRawText: combinedText,
  };
}

export async function extractAnswerKeyFromFile(
  fileName: string,
  textOrBuffer: string | ArrayBuffer
): Promise<{ ok: boolean; entries: WorksheetProposedEntry[]; rawText: string; warning?: string }> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf') && textOrBuffer instanceof ArrayBuffer) {
    const pdfRes = await parsePdfToDraftSet(textOrBuffer, fileName, true);
    const rawText = pdfRes.extractedRawText || '';
    if (!rawText.trim()) {
      return {
        ok: false,
        entries: [],
        rawText: '',
        warning: 'Could not extract readable text from the attached PDF answer key (it may be scanned). Continue with Self-check or enter answers manually.',
      };
    }
    const entries = parseAnswerKeyAndSolutions(rawText, fileName);
    return { ok: entries.length > 0, entries, rawText };
  }

  let rawText = typeof textOrBuffer === 'string' ? textOrBuffer : '';
  if ((lower.endsWith('.html') || lower.endsWith('.htm')) && typeof DOMParser !== 'undefined') {
    const sanitized = rawText
      .replace(/<script\b[\s\S]*?<\/script>/gi, '')
      .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    const doc = new DOMParser().parseFromString(sanitized, 'text/html');
    rawText = doc.body?.textContent || '';
  } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    rawText = rawText.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, '\n');
  }

  const entries = parseAnswerKeyAndSolutions(rawText, fileName);
  return {
    ok: entries.length > 0,
    entries,
    rawText,
    warning:
      entries.length === 0
        ? 'No numbered answer entries (e.g. "1. 5.0 kN" or "2. B") detected in the attached file.'
        : undefined,
  };
}
