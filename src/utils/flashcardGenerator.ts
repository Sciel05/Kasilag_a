import { CurriculumLesson, FlashcardType, Formula } from '../types';

export type GeneratorCardCategory =
  | 'definition'
  | 'formula'
  | 'unit'
  | 'fill_blank'
  | 'solution_step';

export interface SourceMaterialInput {
  id: string;
  title: string;
  courseId: string;
  chapterId?: string;
  sourceType: 'note' | 'primer' | 'formula' | 'lesson' | 'pasted';
  text: string;
  formula?: Formula;
  lesson?: CurriculumLesson;
}

export interface GeneratedCardDraft {
  id: string;
  category: GeneratorCardCategory;
  cardType: FlashcardType;
  prompt: string;
  answer: string;
  latexFormula?: string;
  selected: boolean;
}

export interface GenerationResult {
  drafts: GeneratedCardDraft[];
  unextractableReason?: string;
}

function cleanMd(s: string): string {
  return s
    .replace(/\*\*/g, '')
    .replace(/\$\$/g, '')
    .replace(/\$/g, '')
    .replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\implies/g, '⇒')
    .replace(/\\Sigma/g, 'Σ')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\tau/g, 'τ')
    .replace(/\\pi/g, 'π')
    .replace(/\\theta/g, 'θ')
    .replace(/\\rho/g, 'ρ')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\pm/g, '±')
    .replace(/\\le/g, '≤')
    .replace(/\\left|\\right/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeDraft(
  idx: number,
  category: GeneratorCardCategory,
  prompt: string,
  answer: string,
  latexFormula?: string
): GeneratedCardDraft {
  const cardTypeMap: Record<GeneratorCardCategory, FlashcardType> = {
    definition: 'definition',
    formula: 'formula',
    unit: 'unit',
    fill_blank: 'fill_blank',
    solution_step: 'solution_step',
  };
  return {
    id: `draft-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    category,
    cardType: cardTypeMap[category],
    prompt: prompt.trim(),
    answer: answer.trim(),
    latexFormula: latexFormula?.trim() || undefined,
    selected: true,
  };
}

export function generateFlashcardDrafts(
  source: SourceMaterialInput,
  selectedCategories: GeneratorCardCategory[]
): GenerationResult {
  const wanted = new Set(selectedCategories);
  if (wanted.size === 0) {
    return {
      drafts: [],
      unextractableReason: 'Select at least one card type before generating drafts.',
    };
  }

  const rawText = (source.text || '').trim();
  if (!rawText && !source.formula && !source.lesson) {
    return {
      drafts: [],
      unextractableReason:
        'No readable text was found in this source. If this is an uploaded PDF or PowerPoint file, paste key text manually or create cards directly.',
    };
  }

  const drafts: GeneratedCardDraft[] = [];
  let counter = 0;

  // 1. Structured Formula object (from mockFormulas / Key Formulas)
  if (source.formula) {
    const f = source.formula;
    if (wanted.has('formula')) {
      drafts.push(
        makeDraft(
          counter++,
          'formula',
          `State the equation for ${f.label}`,
          f.plainText,
          f.latex
        )
      );
    }
    if (wanted.has('definition')) {
      for (const v of f.variables) {
        drafts.push(
          makeDraft(
            counter++,
            'definition',
            `In ${f.label} (${f.plainText}), what does ${v.symbol} represent?`,
            `${v.meaning}${v.unit && v.unit !== '—' ? ` (${v.unit})` : ''}`,
            f.latex
          )
        );
      }
    }
    if (wanted.has('unit')) {
      for (const v of f.variables) {
        if (v.unit && v.unit !== '—') {
          drafts.push(
            makeDraft(
              counter++,
              'unit',
              `What is the standard unit for ${v.symbol} (${v.meaning}) in ${f.label}?`,
              v.unit
            )
          );
        }
      }
    }
    if (wanted.has('fill_blank') && f.plainText.includes('=')) {
      const [lhs, rhs] = f.plainText.split('=');
      drafts.push(
        makeDraft(
          counter++,
          'fill_blank',
          `Complete the ${f.label} equation: ${lhs.trim()} = ____`,
          rhs.trim(),
          f.latex
        )
      );
    }
    if (wanted.has('solution_step') && f.derivationSteps.length > 0) {
      f.derivationSteps.forEach((step, idx) => {
        drafts.push(
          makeDraft(
            counter++,
            'solution_step',
            `${f.label} derivation — Step ${idx + 1} of ${f.derivationSteps.length}: What happens in this step?`,
            step
          )
        );
      });
    }
  }

  // 2. Structured CurriculumLesson object
  if (source.lesson) {
    const l = source.lesson;
    if (wanted.has('definition') && l.whatItSolves) {
      drafts.push(
        makeDraft(
          counter++,
          'definition',
          `What problem does "${l.title}" solve?`,
          l.whatItSolves
        )
      );
    }
    if (wanted.has('formula')) {
      l.formulas.forEach((fm) => {
        drafts.push(
          makeDraft(
            counter++,
            'formula',
            `Key relationship from ${l.title}:`,
            fm.expression
          )
        );
      });
    }
    if (wanted.has('fill_blank')) {
      l.formulas.forEach((fm) => {
        if (fm.expression.includes('=')) {
          const [lhs, rhs] = fm.expression.split('=');
          drafts.push(
            makeDraft(
              counter++,
              'fill_blank',
              `Fill in the blank (${l.title}): ${lhs.trim()} = ____`,
              rhs.trim()
            )
          );
        }
      });
    }
    if (wanted.has('solution_step') && l.workedExample?.solutionStages?.length) {
      l.workedExample.solutionStages.forEach((st, idx) => {
        drafts.push(
          makeDraft(
            counter++,
            'solution_step',
            `${l.title} worked example — Step ${idx + 1} (${st.title}):`,
            st.explanation
          )
        );
      });
    }
  }

  // 3. Deterministic text parsing for notes, primers, and pasted text
  const lines = rawText.split(/\r?\n/).map((l) => l.trim());
  let lastHeading = source.title;
  let lastBoldLabel = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    if (line.startsWith('#')) {
      lastHeading = cleanMd(line.replace(/^#+\s*/, ''));
      lastBoldLabel = '';
      continue;
    }

    // Track bold bullet labels like "- **Center of Circle:**"
    const boldLabelMatch = line.match(/^[-*]\s*\*\*([^*:]+):?\*\*\s*(.*)$/);
    if (boldLabelMatch) {
      const label = boldLabelMatch[1].trim();
      const rest = cleanMd(boldLabelMatch[2] || '');
      lastBoldLabel = label;

      if (rest) {
        if (wanted.has('definition')) {
          drafts.push(
            makeDraft(
              counter++,
              'definition',
              `In ${source.title}, explain ${label}`,
              rest
            )
          );
        }
        if (wanted.has('fill_blank') && rest.length >= 16) {
          const words = rest.split(/\s+/);
          if (words.length >= 5) {
            const targetIdx = Math.min(words.length - 1, Math.floor(words.length / 2));
            const hiddenWord = words[targetIdx].replace(/[.,;:]$/, '');
            if (hiddenWord.length >= 3) {
              const cloze = words
                .map((w, wi) => (wi === targetIdx ? '____' : w))
                .join(' ');
              drafts.push(
                makeDraft(
                  counter++,
                  'fill_blank',
                  `Fill in the blank (${label}): ${cloze}`,
                  hiddenWord
                )
              );
            }
          }
        }
      }
      continue;
    }

    // Display math block $$...$$
    if (line.startsWith('$$') && line.endsWith('$$')) {
      const rawLatex = line.slice(2, -2).trim();
      const readable = cleanMd(rawLatex);
      const contextLabel = lastBoldLabel || lastHeading || source.title;

      if (wanted.has('formula')) {
        drafts.push(
          makeDraft(
            counter++,
            'formula',
            `Write the formula for ${contextLabel} (${source.title})`,
            readable,
            rawLatex
          )
        );
      }
      if (wanted.has('fill_blank') && readable.includes('=')) {
        const eqIdx = readable.indexOf('=');
        const lhs = readable.slice(0, eqIdx).trim();
        const rhs = readable.slice(eqIdx + 1).trim();
        if (lhs && rhs) {
          drafts.push(
            makeDraft(
              counter++,
              'fill_blank',
              `Complete the formula (${contextLabel}): ${lhs} = ____`,
              rhs,
              rawLatex
            )
          );
        }
      }
      continue;
    }

    // Bullet variable explanation: "- $z$ = Elevation head (potential energy)"
    const varMatch = line.match(/^[-*]\s*\$?([^$=]+)\$?\s*=\s*(.+)$/);
    if (varMatch && varMatch[1].trim().length <= 24) {
      const sym = cleanMd(varMatch[1]);
      const meaning = cleanMd(varMatch[2]);
      if (wanted.has('definition')) {
        drafts.push(
          makeDraft(
            counter++,
            'definition',
            `In ${source.title} (${lastHeading}), what does ${sym} represent?`,
            meaning
          )
        );
      }
      const unitParen = meaning.match(/\(([^)]*(?:MPa|GPa|kPa|kN|N·m|mm|rad|Hz|m\/s|m⁴|m³)[^)]*)\)/i);
      if (wanted.has('unit') && unitParen) {
        drafts.push(
          makeDraft(
            counter++,
            'unit',
            `What unit is used for ${sym} in ${source.title}?`,
            unitParen[1].trim()
          )
        );
      }
      continue;
    }

    // Numbered solution / derivation steps: "1. ...", "2. ..."
    const numStepMatch = line.match(/^(\d+)\.\s+(.+)$/);
    if (numStepMatch) {
      const stepNum = numStepMatch[1];
      const stepText = cleanMd(numStepMatch[2]);
      if (wanted.has('solution_step') && stepText.length >= 10) {
        drafts.push(
          makeDraft(
            counter++,
            'solution_step',
            `${source.title} (${lastHeading}) — Step ${stepNum}:`,
            stepText
          )
        );
      }
      continue;
    }

    // Sentence / colon / equation lines in notes (e.g. "Torsion formula: τ = Tρ / J.")
    const plainLine = cleanMd(line);
    if (!plainLine || plainLine.startsWith('Key Formulas:') || plainLine.startsWith('Worked Example:')) {
      continue;
    }

    // Split multi-sentence note lines if they have multiple equations/definitions
    const clauses = plainLine
      .split(/(?<=\.)\s+(?=[A-ZΣτστθΔ])/)
      .map((c) => c.trim())
      .filter((c) => c.length >= 10);

    for (const clause of clauses) {
      const colonIdx = clause.indexOf(':');
      if (colonIdx > 1 && colonIdx < 48 && !clause.startsWith('http')) {
        const key = clause.slice(0, colonIdx).trim();
        const val = clause.slice(colonIdx + 1).trim();
        if (val) {
          const hasEq = val.includes('=');
          if (hasEq && wanted.has('formula')) {
            drafts.push(
              makeDraft(
                counter++,
                'formula',
                `State ${key} (${source.title})`,
                val
              )
            );
          } else if (wanted.has('definition')) {
            drafts.push(
              makeDraft(
                counter++,
                'definition',
                `Explain ${key} (${source.title})`,
                val
              )
            );
          }
          if (hasEq && wanted.has('fill_blank')) {
            const eqParts = val.split('=');
            if (eqParts[0].trim() && eqParts[1].trim()) {
              drafts.push(
                makeDraft(
                  counter++,
                  'fill_blank',
                  `Complete (${key}): ${eqParts[0].trim()} = ____`,
                  eqParts.slice(1).join('=').replace(/\.$/, '').trim()
                )
              );
            }
          }
        }
      } else if (clause.includes('=') && wanted.has('formula')) {
        drafts.push(
          makeDraft(
            counter++,
            'formula',
            `Equation from ${source.title} (${lastHeading}):`,
            clause
          )
        );
      } else if (
        wanted.has('unit') &&
        /\b(kN|MPa|GPa|kPa|mm⁴|mm|metres|meters|radians|degrees|Hz|Watts|Joules)\b/i.test(clause)
      ) {
        drafts.push(
          makeDraft(
            counter++,
            'unit',
            `Unit / conversion rule in ${source.title}:`,
            clause
          )
        );
      } else if (wanted.has('definition') && /\b(is|are|varies|acts|represents|occurs)\b/i.test(clause)) {
        const subjectMatch = clause.match(/^([^.,;]{4,45}?)\s+(is|are|acts|varies|occurs|represents)\s+(.+)$/i);
        if (subjectMatch) {
          drafts.push(
            makeDraft(
              counter++,
              'definition',
              `What is true about ${subjectMatch[1].trim()}?`,
              clause
            )
          );
        }
      }
    }
  }

  // Deduplicate by normalized prompt
  const seen = new Set<string>();
  const uniqueDrafts = drafts.filter((d) => {
    const key = d.prompt.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (uniqueDrafts.length === 0) {
    return {
      drafts: [],
      unextractableReason:
        'Could not extract cards matching the selected card types from this source text. Try enabling additional card types, pasting clearer "Term: Definition" / "Formula = ..." lines, or creating cards manually.',
    };
  }

  return { drafts: uniqueDrafts };
}

export interface ImportedCardEntry {
  prompt: string;
  answer: string;
  cardType?: FlashcardType;
  latexFormula?: string;
}

export function parseImportedDeck(raw: string): {
  cards: ImportedCardEntry[];
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { cards: [], error: 'Paste JSON or Q&A text from ChatGPT first.' };
  }

  // 1. Try JSON import (array or { cards: [...] })
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : parsed.cards || parsed.flashcards;
      if (Array.isArray(arr)) {
        const cards: ImportedCardEntry[] = arr
          .map((item: any) => ({
            prompt: String(item.prompt ?? item.front ?? item.question ?? '').trim(),
            answer: String(item.answer ?? item.back ?? '').trim(),
            cardType: item.cardType as FlashcardType | undefined,
            latexFormula: item.latexFormula || item.formula || undefined,
          }))
          .filter((c) => c.prompt && c.answer);
        if (cards.length > 0) {
          return { cards };
        }
      }
    } catch {
      // Fall through to plain-text parsing
    }
  }

  // 2. Parse Q:/A: blocks, Front :: Back, or tab-separated lines
  const cards: ImportedCardEntry[] = [];
  const lines = trimmed.split(/\r?\n/);

  let pendingPrompt = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.includes('::')) {
      const [p, ...rest] = line.split('::');
      if (p.trim() && rest.join('::').trim()) {
        cards.push({ prompt: p.trim(), answer: rest.join('::').trim() });
      }
      pendingPrompt = '';
      continue;
    }

    if (line.includes('\t')) {
      const [p, ...rest] = line.split('\t');
      if (p.trim() && rest.join(' ').trim()) {
        cards.push({ prompt: p.trim(), answer: rest.join(' ').trim() });
      }
      pendingPrompt = '';
      continue;
    }

    const qMatch = line.match(/^(?:[-*]\s*)?(?:\*\*)?(?:Q|Question|Front)\s*\d*[:.\-]?\*?\*?\s*(.+)$/i);
    if (qMatch) {
      pendingPrompt = qMatch[1].replace(/\*\*/g, '').trim();
      continue;
    }

    const aMatch = line.match(/^(?:[-*]\s*)?(?:\*\*)?(?:A|Answer|Back)\s*\d*[:.\-]?\*?\*?\s*(.+)$/i);
    if (aMatch && pendingPrompt) {
      cards.push({
        prompt: pendingPrompt,
        answer: aMatch[1].replace(/\*\*/g, '').trim(),
      });
      pendingPrompt = '';
      continue;
    }
  }

  if (cards.length === 0) {
    return {
      cards: [],
      error:
        'No cards recognized. Use JSON ([{ "front": "...", "back": "..." }]), "Q: ... / A: ...", "Front :: Back", or tab-separated lines.',
    };
  }

  return { cards };
}
