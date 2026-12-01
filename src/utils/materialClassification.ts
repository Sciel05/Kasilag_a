import { Source } from '../types';

export type MaterialAccessStatus = 'uploaded' | 'built_in' | 'link' | 'sample';

export interface MaterialAccessInfo {
  status: MaterialAccessStatus;
  badgeText: string;
  isReadable: boolean;
  canExtractFlashcards: boolean;
  detailMessage: string;
}

/**
 * Classifies any Study Source into an honest access tier so the UI never presents
 * filename-only sample entries as readable PDFs or silently claims unsupported extraction.
 */
export function getMaterialAccessInfo(source: Source): MaterialAccessInfo {
  if (source.fileDataUrl || source.rawHtml) {
    const isPdf =
      source.mimeType?.toLowerCase().includes('pdf') ||
      (source.fileExt || '').toUpperCase() === 'PDF';
    const isTextLike = Boolean(source.rawHtml || source.noteBody);
    return {
      status: 'uploaded',
      badgeText: isPdf ? 'Uploaded PDF' : 'Attached file',
      isReadable: true,
      canExtractFlashcards: isTextLike,
      detailMessage: isPdf
        ? 'Attached PDF is stored locally and opens in the in-app viewer. Rule-based flashcard extraction from binary PDFs is unavailable—paste text in the Flashcard Generator if needed.'
        : 'Attached file is stored locally and available to open or download.',
    };
  }

  if (
    source.noteBody ||
    source.companions?.primerId ||
    source.companions?.formulaId ||
    source.companions?.lessonId ||
    source.id === 'src-str-pinned-beam'
  ) {
    return {
      status: 'built_in',
      badgeText: 'Built-in Kasilag content',
      isReadable: true,
      canExtractFlashcards: true,
      detailMessage:
        'Built-in Kasilag study text and worked content. Readable offline and ready for rule-based flashcard generation.',
    };
  }

  if (source.kind === 'link' && source.url) {
    return {
      status: 'link',
      badgeText: 'Web link',
      isReadable: true,
      canExtractFlashcards: false,
      detailMessage: 'External reference link.',
    };
  }

  return {
    status: 'sample',
    badgeText: 'Sample entry — file not attached',
    isReadable: false,
    canExtractFlashcards: false,
    detailMessage:
      'Sample entry — file not attached. No bundled binary file exists for this preloaded record. Attach a PDF, HTML, image, or text file to view it in-app.',
  };
}
