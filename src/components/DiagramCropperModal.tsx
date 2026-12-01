import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radii, typography } from '../theme';
import { CloseIcon } from './Icons';

interface DiagramCropperModalProps {
  visible: boolean;
  initialImageDataUrl?: string;
  initialDescription?: string;
  onClose: () => void;
  onSaveCrop: (dataUrl: string, description: string) => void;
}

export const DiagramCropperModal: React.FC<DiagramCropperModalProps> = ({
  visible,
  initialImageDataUrl,
  initialDescription = '',
  onClose,
  onSaveCrop,
}) => {
  const [sourceDataUrl, setSourceDataUrl] = useState(initialImageDataUrl || '');
  const [description, setDescription] = useState(initialDescription);
  const [cropX, setCropX] = useState('0');
  const [cropY, setCropY] = useState('0');
  const [cropW, setCropW] = useState('100');
  const [cropH, setCropH] = useState('100');
  const [croppedPreviewUrl, setCroppedPreviewUrl] = useState(initialImageDataUrl || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setSourceDataUrl(initialImageDataUrl || '');
      setCroppedPreviewUrl(initialImageDataUrl || '');
      setDescription(initialDescription || '');
      setCropX('0');
      setCropY('0');
      setCropW('100');
      setCropH('100');
      setErrorMsg(null);
    }
  }, [visible, initialImageDataUrl, initialDescription]);

  const applyCanvasCrop = async (
    imgUrl: string,
    xPct: number,
    yPct: number,
    wPct: number,
    hPct: number
  ): Promise<string> => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !imgUrl) {
      return imgUrl;
    }
    return new Promise((resolve) => {
      const ImgCtor = (window as any).Image;
      if (!ImgCtor) {
        resolve(imgUrl);
        return;
      }
      const img = new ImgCtor();
      img.onload = () => {
        const iw = img.naturalWidth || img.width || 600;
        const ih = img.naturalHeight || img.height || 400;
        const sx = Math.round((Math.max(0, Math.min(95, xPct)) / 100) * iw);
        const sy = Math.round((Math.max(0, Math.min(95, yPct)) / 100) * ih);
        const sw = Math.max(12, Math.round((Math.max(5, Math.min(100 - xPct, wPct)) / 100) * iw));
        const sh = Math.max(12, Math.round((Math.max(5, Math.min(100 - yPct, hPct)) / 100) * ih));
        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(imgUrl);
          return;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(imgUrl);
      img.src = imgUrl;
    });
  };

  if (!visible) return null;

  const handleUploadImage = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setErrorMsg('Paste an image data URL below on native devices without a photo picker.');
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setSourceDataUrl(reader.result);
          setCroppedPreviewUrl(reader.result);
          setCropX('0');
          setCropY('0');
          setCropW('100');
          setCropH('100');
          setErrorMsg(null);
        }
      };
      reader.readAsDataURL(f);
    };
    input.click();
  };

  const handleUpdateCropPreview = async () => {
    if (!sourceDataUrl) return;
    const nx = Number(cropX) || 0;
    const ny = Number(cropY) || 0;
    const nw = Number(cropW) || 100;
    const nh = Number(cropH) || 100;
    const out = await applyCanvasCrop(sourceDataUrl, nx, ny, nw, nh);
    setCroppedPreviewUrl(out);
  };

  const handleApplyAndSave = async () => {
    if (!sourceDataUrl.trim()) {
      setErrorMsg('Upload a page capture or question diagram image first.');
      return;
    }
    const nx = Number(cropX) || 0;
    const ny = Number(cropY) || 0;
    const nw = Number(cropW) || 100;
    const nh = Number(cropH) || 100;
    const finalUrl =
      nx === 0 && ny === 0 && nw === 100 && nh === 100
        ? sourceDataUrl
        : await applyCanvasCrop(sourceDataUrl, nx, ny, nw, nh);
    onSaveCrop(finalUrl, description.trim());
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Attach &amp; Crop Diagram / Page Region</Text>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <CloseIcon color={colors.muted} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.instructionBanner}>
            <Text style={styles.instructionText}>
              Include the full diagram, labels, dimensions, and loads.
            </Text>
          </View>

          {errorMsg && (
            <View style={styles.errBox}>
              <Text style={styles.errText}>{errorMsg}</Text>
            </View>
          )}

          <View style={styles.card}>
            <TouchableOpacity style={styles.primaryBtn} onPress={handleUploadImage}>
              <Text style={styles.primaryBtnText}>
                {sourceDataUrl ? 'Choose a different image / page screenshot' : 'Upload image or PDF page screenshot'}
              </Text>
            </TouchableOpacity>

            <View style={styles.presetRow}>
              <TouchableOpacity
                style={styles.presetChip}
                onPress={() => {
                  setCropX('0');
                  setCropY('0');
                  setCropW('100');
                  setCropH('100');
                  setCroppedPreviewUrl(sourceDataUrl);
                }}
              >
                <Text style={styles.presetText}>Full image</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.presetChip}
                onPress={async () => {
                  setCropX('0');
                  setCropY('0');
                  setCropW('100');
                  setCropH('50');
                  if (sourceDataUrl) {
                    setCroppedPreviewUrl(await applyCanvasCrop(sourceDataUrl, 0, 0, 100, 50));
                  }
                }}
              >
                <Text style={styles.presetText}>Top half</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.presetChip}
                onPress={async () => {
                  setCropX('0');
                  setCropY('50');
                  setCropW('100');
                  setCropH('50');
                  if (sourceDataUrl) {
                    setCroppedPreviewUrl(await applyCanvasCrop(sourceDataUrl, 0, 50, 100, 50));
                  }
                }}
              >
                <Text style={styles.presetText}>Bottom half</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionLabel}>CROP REGION (% OF IMAGE)</Text>
            <View style={styles.cropGrid}>
              <View style={styles.cropField}>
                <Text style={styles.cropFieldLabel}>Left %</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={cropX}
                  onChangeText={setCropX}
                />
              </View>
              <View style={styles.cropField}>
                <Text style={styles.cropFieldLabel}>Top %</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={cropY}
                  onChangeText={setCropY}
                />
              </View>
              <View style={styles.cropField}>
                <Text style={styles.cropFieldLabel}>Width %</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={cropW}
                  onChangeText={setCropW}
                />
              </View>
              <View style={styles.cropField}>
                <Text style={styles.cropFieldLabel}>Height %</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={cropH}
                  onChangeText={setCropH}
                />
              </View>
            </View>

            <TouchableOpacity style={styles.secondaryBtn} onPress={handleUpdateCropPreview}>
              <Text style={styles.secondaryBtnText}>Update crop preview</Text>
            </TouchableOpacity>
          </View>

          {croppedPreviewUrl ? (
            <View style={styles.card}>
              <Text style={styles.sectionLabel}>OFFLINE SAVED CROP PREVIEW</Text>
              <Image source={{ uri: croppedPreviewUrl }} resizeMode="contain" style={styles.previewImg} />
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>DIAGRAM DESCRIPTION (ACCESSIBILITY &amp; LABELS)</Text>
            <TextInput
              style={styles.input}
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. Simply supported beam 6 m long with 12 kN downward load at 2 m"
              placeholderTextColor={colors.muted}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleApplyAndSave}>
            <Text style={styles.primaryBtnText}>Save Diagram Crop Offline</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
    backgroundColor: colors.surface,
  },
  headerTitle: {
    fontSize: 16.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 40 },
  instructionBanner: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkAccent,
    padding: 12,
  },
  instructionText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  errBox: {
    backgroundColor: '#FEE2E2',
    borderRadius: radii.cardSmall,
    padding: 12,
  },
  errText: { fontSize: 13, fontFamily: typography.fontFamily.medium, color: '#B91C1C' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 14,
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.7,
  },
  presetRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.bg,
  },
  presetText: { fontSize: 12, fontFamily: typography.fontFamily.medium, color: colors.ink },
  cropGrid: { flexDirection: 'row', gap: 8 },
  cropField: { flex: 1, gap: 4 },
  cropFieldLabel: { fontSize: 11, fontFamily: typography.fontFamily.medium, color: colors.muted },
  input: {
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  previewImg: {
    width: '100%',
    height: 190,
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
  },
  primaryBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.button,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontFamily: typography.fontFamily.bold, color: '#FFFFFF' },
  secondaryBtn: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 13, fontFamily: typography.fontFamily.bold, color: colors.roseText },
  footer: {
    padding: 14,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
  },
});
