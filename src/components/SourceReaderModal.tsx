import React, { useState } from 'react';
import {
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Source, SourceKind } from '../types';
import { colors, typography } from '../theme';
import { courseService } from '../services/courseService';
import { getMaterialAccessInfo } from '../utils/materialClassification';
import {
  downloadOriginalUploadedSource,
  exportStudyHtml,
  exportStudyPdf,
} from '../utils/exportStudy';
import { CloseIcon, DownloadIcon, FileTextIcon, PinIcon, PlusIcon } from './Icons';

interface SourceReaderModalProps {
  visible: boolean;
  source: Source | null;
  courseName: string;
  onClose: () => void;
  onSourceUpdated: (updated: Source) => void;
  onCreateCardFromSource?: (source: Source) => void;
}

export const SourceReaderModal: React.FC<SourceReaderModalProps> = ({
  visible,
  source,
  courseName,
  onClose,
  onSourceUpdated,
  onCreateCardFromSource,
}) => {
  const insets = useSafeAreaInsets();
  const [notice, setNotice] = useState<string | null>(null);
  const [showTextAttach, setShowTextAttach] = useState(false);
  const [attachTextBody, setAttachTextBody] = useState('');

  if (!visible || !source) return null;

  const access = getMaterialAccessInfo(source);
  const extUpper = (source.fileExt || '').toUpperCase();
  const isPdf =
    source.mimeType?.toLowerCase().includes('pdf') || extUpper === 'PDF';
  const isImage =
    Boolean(source.fileDataUrl?.startsWith('data:image/')) ||
    source.mimeType?.toLowerCase().startsWith('image/') ||
    ['JPG', 'JPEG', 'PNG', 'WEBP'].includes(extUpper);

  const handleAttachBrowserFile = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setShowTextAttach(true);
      setNotice('File picker on native is unavailable without document-picker; attach text below or upload on Web.');
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.html,.htm,.txt,.md,.png,.jpg,.jpeg,.webp,.docx,.pptx';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const dotIdx = file.name.lastIndexOf('.');
      const fileExt = dotIdx !== -1 ? file.name.slice(dotIdx + 1).toUpperCase() : 'FILE';
      const isText =
        file.type.startsWith('text/') ||
        ['TXT', 'MD', 'HTML', 'HTM'].includes(fileExt);
      const kind: SourceKind =
        fileExt === 'PDF'
          ? 'pdf'
          : ['PNG', 'JPG', 'JPEG', 'WEBP'].includes(fileExt)
          ? 'photo'
          : ['TXT', 'MD'].includes(fileExt)
          ? 'note'
          : 'file';

      const reader = new FileReader();
      reader.onload = async () => {
        const result = String(reader.result || '');
        try {
          const updated = await courseService.attachFileToSource(source.id, {
            title: file.name,
            kind,
            fileExt,
            mimeType: file.type || (fileExt === 'PDF' ? 'application/pdf' : undefined),
            fileDataUrl: isText && fileExt !== 'HTML' && fileExt !== 'HTM' ? undefined : result,
            rawHtml: fileExt === 'HTML' || fileExt === 'HTM' ? result : undefined,
            noteBody:
              fileExt === 'TXT' || fileExt === 'MD' ? result : undefined,
          });
          setNotice(`Attached "${file.name}" and saved locally.`);
          onSourceUpdated(updated);
        } catch (err: any) {
          setNotice(err?.message || 'Failed to save attached file.');
        }
      };
      if (isText) {
        reader.readAsText(file);
      } else {
        reader.readAsDataURL(file);
      }
    };
    input.click();
  };

  const handleSaveTextAttachment = async () => {
    if (!attachTextBody.trim()) {
      setNotice('Paste or type content before saving.');
      return;
    }
    try {
      const updated = await courseService.attachFileToSource(source.id, {
        kind: 'note',
        fileExt: 'NOTE',
        noteBody: attachTextBody.trim(),
      });
      setShowTextAttach(false);
      setAttachTextBody('');
      setNotice('Content saved to this study entry.');
      onSourceUpdated(updated);
    } catch (err: any) {
      setNotice(err?.message || 'Could not save text content.');
    }
  };

  const handleTogglePin = async () => {
    const updated = await courseService.togglePinSource(source.id);
    onSourceUpdated(updated);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.page,
          {
            paddingTop: Math.max(10, insets.top),
            paddingBottom: Math.max(12, insets.bottom),
          },
        ]}
      >
        <View style={styles.constrained}>
          <View style={styles.header}>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.statusBadge,
                    access.status === 'sample'
                      ? styles.statusSample
                      : access.status === 'uploaded'
                      ? styles.statusUploaded
                      : styles.statusBuiltIn,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      access.status === 'sample'
                        ? styles.statusSampleText
                        : access.status === 'uploaded'
                        ? styles.statusUploadedText
                        : styles.statusBuiltInText,
                    ]}
                  >
                    {access.badgeText}
                  </Text>
                </View>
              </View>
              <Text style={styles.title} numberOfLines={2}>
                {source.title}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {courseName} · {(source.fileExt || source.kind).toUpperCase()} · {source.createdAt}
              </Text>
            </View>

            <Pressable style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close viewer">
              <CloseIcon color={colors.ink} size={18} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 1. Uploaded PDF or HTML or Image Viewer */}
            {access.status === 'uploaded' && (
              <View style={styles.viewerCard}>
                {source.fileDataUrl && isPdf && (
                  Platform.OS === 'web' ? (
                    React.createElement('iframe', {
                      src: source.fileDataUrl,
                      title: source.title,
                      style: {
                        width: '100%',
                        height: 440,
                        border: 'none',
                        borderRadius: 12,
                        backgroundColor: '#FFF9FB',
                      },
                    })
                  ) : (
                    <View style={{ height: 420, borderRadius: 12, overflow: 'hidden' }}>
                      <WebView source={{ uri: source.fileDataUrl }} style={{ flex: 1 }} />
                    </View>
                  )
                )}

                {source.rawHtml && (
                  Platform.OS === 'web' ? (
                    React.createElement('iframe', {
                      srcDoc: source.rawHtml,
                      title: source.title,
                      style: {
                        width: '100%',
                        height: 420,
                        border: 'none',
                        borderRadius: 12,
                        backgroundColor: '#FFFFFF',
                      },
                    })
                  ) : (
                    <View style={{ height: 420, borderRadius: 12, overflow: 'hidden' }}>
                      <WebView source={{ html: source.rawHtml }} style={{ flex: 1 }} />
                    </View>
                  )
                )}

                {source.fileDataUrl && isImage && !isPdf && (
                  <Image
                    source={{ uri: source.fileDataUrl }}
                    resizeMode="contain"
                    style={styles.previewImage}
                    accessibilityLabel={source.title}
                  />
                )}

                {source.fileDataUrl && !isPdf && !isImage && !source.rawHtml && !source.noteBody && (
                  <Text style={styles.bodyText}>
                    Uploaded {(source.fileExt || 'file').toUpperCase()} file is preserved locally. Use
                    Download original below to open it with your device viewer.
                  </Text>
                )}

                {source.noteBody ? (
                  <Text selectable style={styles.bodyText}>
                    {source.noteBody}
                  </Text>
                ) : null}

                <Text style={styles.helperNote}>{access.detailMessage}</Text>
              </View>
            )}

            {/* 2. Built-in Note / Text */}
            {access.status === 'built_in' && (
              <View style={styles.viewerCard}>
                <Text selectable style={styles.bodyText}>
                  {source.noteBody || 'Built-in study material'}
                </Text>
              </View>
            )}

            {/* 3. External Web Link */}
            {access.status === 'link' && (
              <View style={styles.viewerCard}>
                <Text style={styles.sectionLabel}>EXTERNAL URL</Text>
                <Text selectable style={styles.bodyText}>
                  {source.url}
                </Text>
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() => Linking.openURL(source.url || '')}
                >
                  <Text style={styles.primaryBtnText}>Open External Link</Text>
                </Pressable>
              </View>
            )}

            {/* 4. Sample Entry — File Not Attached */}
            {access.status === 'sample' && (
              <View style={styles.sampleCard}>
                <FileTextIcon color={colors.roseText} size={28} />
                <Text style={styles.sampleHeading}>Sample entry — file not attached</Text>
                <Text style={styles.sampleCopy}>
                  This preloaded syllabus item only includes the sample title metadata (no bundled PDF
                  or Office document exists in kasilag-content). Attach a real PDF, image, HTML, or
                  text file from your device to view and keep it here across restarts.
                </Text>

                <View style={styles.actionRow}>
                  <Pressable style={styles.primaryBtn} onPress={handleAttachBrowserFile}>
                    <PlusIcon color="#FFFFFF" size={16} strokeWidth={2.5} />
                    <Text style={styles.primaryBtnText}>Attach file</Text>
                  </Pressable>
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => setShowTextAttach((v) => !v)}
                  >
                    <Text style={styles.secondaryBtnText}>Paste notes</Text>
                  </Pressable>
                </View>

                {showTextAttach && (
                  <View style={styles.pasteBox}>
                    <TextInput
                      style={styles.pasteInput}
                      multiline
                      placeholder="Paste study text, equations, or summary to store inside this entry..."
                      placeholderTextColor={colors.muted}
                      value={attachTextBody}
                      onChangeText={setAttachTextBody}
                    />
                    <Pressable style={styles.primaryBtn} onPress={handleSaveTextAttachment}>
                      <Text style={styles.primaryBtnText}>Save text to entry</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )}

            {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}

            {/* Action Pills Footer */}
            <View style={styles.footerActions}>
              <Pressable style={styles.chipBtn} onPress={handleTogglePin}>
                <PinIcon color={colors.roseText} size={14} filled={Boolean(source.pinned)} />
                <Text style={styles.chipBtnText}>{source.pinned ? 'Pinned' : 'Pin'}</Text>
              </Pressable>

              {access.status === 'uploaded' && (
                <>
                  <Pressable
                    style={styles.chipBtn}
                    onPress={() => {
                      const res = downloadOriginalUploadedSource(source);
                      setNotice(res.message);
                    }}
                  >
                    <DownloadIcon color={colors.blue} size={14} />
                    <Text style={[styles.chipBtnText, { color: colors.blue }]}>
                      Download original
                    </Text>
                  </Pressable>
                  <Pressable style={styles.chipBtn} onPress={handleAttachBrowserFile}>
                    <Text style={styles.chipBtnText}>Replace file</Text>
                  </Pressable>
                </>
              )}

              {source.noteBody && (
                <>
                  {onCreateCardFromSource && (
                    <Pressable
                      style={styles.chipBtn}
                      onPress={() => onCreateCardFromSource(source)}
                    >
                      <Text style={styles.chipBtnText}>Create card</Text>
                    </Pressable>
                  )}
                  <Pressable
                    style={styles.chipBtn}
                    onPress={async () => {
                      const res = await exportStudyPdf({
                        title: source.title,
                        courseName,
                        bodyText: source.noteBody,
                      });
                      setNotice(res.message);
                    }}
                  >
                    <Text style={styles.chipBtnText}>Export PDF</Text>
                  </Pressable>
                  <Pressable
                    style={styles.chipBtn}
                    onPress={async () => {
                      const res = await exportStudyHtml({
                        title: source.title,
                        courseName,
                        bodyText: source.noteBody,
                      });
                      setNotice(res.message);
                    }}
                  >
                    <Text style={styles.chipBtnText}>Export HTML</Text>
                  </Pressable>
                </>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
  },
  constrained: {
    flex: 1,
    width: '100%',
    maxWidth: 820,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  badgeRow: {
    flexDirection: 'row',
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusSample: {
    backgroundColor: '#FEF3C7',
  },
  statusUploaded: {
    backgroundColor: colors.blueSoft,
  },
  statusBuiltIn: {
    backgroundColor: colors.pinkSoft,
  },
  statusBadgeText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  statusSampleText: {
    color: '#B45309',
  },
  statusUploadedText: {
    color: colors.blue,
  },
  statusBuiltInText: {
    color: colors.roseText,
  },
  title: {
    fontSize: 18,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
    lineHeight: 24,
  },
  meta: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  viewerCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 16,
    gap: 12,
  },
  previewImage: {
    width: '100%',
    height: 340,
    borderRadius: 12,
    backgroundColor: colors.bg,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.6,
  },
  bodyText: {
    fontSize: 14.5,
    lineHeight: 22,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  helperNote: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  sampleCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FCD34D',
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  sampleHeading: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
    textAlign: 'center',
  },
  sampleCopy: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: colors.blue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  primaryBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  secondaryBtn: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  pasteBox: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  pasteInput: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    padding: 12,
    backgroundColor: colors.bg,
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  noticeText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  footerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipBtnText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
});
