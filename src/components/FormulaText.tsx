import React from 'react';
import { Text } from 'react-native';
import { colors, typography } from '../theme';

// Portable fallback for the formulas used in the bundled flashcard deck.
export function FormulaText({ value }: { value: string }) {
  const symbols: Record<string, string> = {
    Sigma: 'Σ', tau: 'τ', pi: 'π', gamma: 'γ', theta: 'θ',
    times: '×', cdot: '·', implies: '⇒', perp: '⊥', quad: '  ',
  };
  const readable = value
    .replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1) / ($2)')
    .replace(/\\([A-Za-z]+)/g, (match, name) => symbols[name] ?? match)
    .replace(/[_^]\{([^{}]*)\}/g, (match, text) => match[0] + '(' + text + ')')
    .replace(/\^2/g, '²').replace(/\^3/g, '³')
    .replace(/_([xyA])/g, (_, letter) => (({ x: 'ₓ', y: 'ᵧ', A: 'ₐ' } as Record<string, string>)[letter] || letter));
  return <Text selectable style={{ padding: 18, fontSize: 18, lineHeight: 30, color: colors.ink, fontFamily: typography.fontFamily.monoRegular }}>{readable}</Text>;
}
