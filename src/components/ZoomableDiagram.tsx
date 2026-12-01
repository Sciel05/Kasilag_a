import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, typography } from '../theme';
import { CloseIcon } from './Icons';

interface ZoomableDiagramProps {
  children: React.ReactNode;
  zoomChildren?: React.ReactNode;
  caption?: string;
  title?: string;
}

export const ZoomableDiagram: React.FC<ZoomableDiagramProps> = ({
  children,
  zoomChildren,
  caption,
  title = 'Problem Diagram',
}) => {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [scale, setScale] = useState(1.25);

  const handleOpen = () => {
    setScale(1.25);
    setOpen(true);
  };

  return (
    <View style={styles.wrapper}>
      <Pressable
        style={styles.previewBox}
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={`Enlarge diagram: ${title}`}
      >
        {children}
        <View style={styles.enlargeRow}>
          {caption ? (
            <Text style={styles.caption} numberOfLines={2}>
              {caption}
            </Text>
          ) : (
            <View />
          )}
          <View style={styles.zoomChip}>
            <Text style={styles.zoomChipText}>Tap to enlarge &amp; zoom</Text>
          </View>
        </View>
      </Pressable>

      <Modal
        visible={open}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={[
            styles.modalRoot,
            {
              paddingTop: Math.max(10, insets.top),
              paddingBottom: Math.max(12, insets.bottom),
            },
          ]}
        >
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {title}
              </Text>
              {caption ? (
                <Text style={styles.modalCaption} numberOfLines={2}>
                  {caption}
                </Text>
              ) : null}
            </View>
            <Pressable
              style={styles.closeBtn}
              onPress={() => setOpen(false)}
              accessibilityLabel="Close enlarged diagram"
            >
              <CloseIcon color={colors.ink} size={18} />
            </Pressable>
          </View>

          <View style={styles.controlsBar}>
            <Pressable
              style={styles.ctrlBtn}
              onPress={() => setScale((s) => Math.max(1, Math.round((s - 0.35) * 100) / 100))}
            >
              <Text style={styles.ctrlBtnText}>Zoom −</Text>
            </Pressable>
            <Pressable style={styles.ctrlBtn} onPress={() => setScale(1)}>
              <Text style={styles.ctrlBtnText}>Reset ({Math.round(scale * 100)}%)</Text>
            </Pressable>
            <Pressable
              style={styles.ctrlBtn}
              onPress={() => setScale((s) => Math.min(2.75, Math.round((s + 0.35) * 100) / 100))}
            >
              <Text style={styles.ctrlBtnText}>Zoom +</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.canvasScroll}
            contentContainerStyle={styles.canvasInner}
            showsVerticalScrollIndicator
          >
            <ScrollView horizontal showsHorizontalScrollIndicator>
              <View
                style={[
                  styles.scaledCard,
                  {
                    width: Math.round(340 * scale),
                    padding: Math.round(14 * scale),
                  },
                ]}
              >
                <View style={{ transform: [{ scale }], transformOrigin: 'center center' }}>
                  {zoomChildren || children}
                </View>
              </View>
            </ScrollView>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  previewBox: {
    width: '100%',
    gap: 8,
  },
  enlargeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  caption: {
    flex: 1,
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  zoomChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  zoomChipText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  modalCaption: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    marginTop: 2,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkSoft,
  },
  ctrlBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlBtnText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  canvasScroll: {
    flex: 1,
  },
  canvasInner: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  scaledCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 260,
  },
});
