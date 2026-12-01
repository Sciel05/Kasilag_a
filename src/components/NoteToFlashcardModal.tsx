import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
} from 'react-native';
import { colors, typography, radii } from '../theme';
import { Cluster } from '../types';
import { practiceService } from '../services/practiceService';
import { CloseIcon } from './Icons';

interface NoteToFlashcardModalProps {
  visible: boolean;
  courseId: string;
  cluster: Cluster;
  initialFront?: string;
  initialBack?: string;
  onClose: () => void;
  onCreated?: () => void;
}

export const NoteToFlashcardModal: React.FC<NoteToFlashcardModalProps> = ({
  visible,
  courseId,
  cluster,
  initialFront = '',
  initialBack = '',
  onClose,
  onCreated,
}) => {
  const [front, setFront] = useState(initialFront);
  const [back, setBack] = useState(initialBack);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (visible) {
      setFront(initialFront);
      setBack(initialBack);
      setSavedMsg('');
    }
  }, [visible, initialFront, initialBack]);

  if (!visible) return null;

  const handleSave = async () => {
    if (!front.trim() || !back.trim()) {
      setSavedMsg('Enter both a prompt and an answer.');
      return;
    }
    await practiceService.addFlashcard({
      courseId,
      cluster,
      cardType: 'concept',
      prompt: front.trim(),
      answer: back.trim(),
    });
    onCreated?.();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Create Flashcard from Note</Text>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <CloseIcon color={colors.muted} size={16} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ gap: 12 }}>
            <View style={styles.field}>
              <Text style={styles.label}>Question / Prompt (Front)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. What is the torsion shear stress formula?"
                placeholderTextColor={colors.muted}
                value={front}
                onChangeText={setFront}
                multiline
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Answer / Formula (Back)</Text>
              <TextInput
                style={[styles.input, { minHeight: 96, textAlignVertical: 'top' }]}
                placeholder="Paste or edit the key takeaway from your note..."
                placeholderTextColor={colors.muted}
                value={back}
                onChangeText={setBack}
                multiline
              />
            </View>

            {!!savedMsg && <Text style={styles.errText}>{savedMsg}</Text>}
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveText}>Save Flashcard</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(58, 37, 48, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 18,
    gap: 12,
    ...Platform.select({
      ios: { shadowColor: colors.ink, shadowOpacity: 0.15, shadowRadius: 10 },
      android: { elevation: 6 },
    }),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: { gap: 5 },
  label: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  errText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  cancelText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  saveBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.buttonSmall,
    paddingVertical: 9,
    paddingHorizontal: 16,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
});
