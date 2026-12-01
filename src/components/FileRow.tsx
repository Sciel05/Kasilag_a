import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Source } from '../types';
import { colors, typography } from '../theme';
import { getMaterialAccessInfo } from '../utils/materialClassification';
import {
  BookOpenIcon,
  CameraIcon,
  CardsIcon,
  FileTextIcon,
  LinkIcon,
  MoreVerticalIcon,
  PinIcon,
} from './Icons';

interface FileRowProps {
  source: Source;
  courseName?: string;
  showCourseName?: boolean;
  showPinnedIndicator?: boolean;
  isLast?: boolean;
  onPress: () => void;
  onPressActions: () => void;
}

function renderTypeBadge(source: Source) {
  const ext = (source.fileExt || '').toUpperCase();
  if (source.kind === 'link') {
    return (
      <View style={[styles.iconBox, { backgroundColor: colors.blueSoft }]}>
        <LinkIcon color={colors.blue} size={17} />
      </View>
    );
  }
  if (source.kind === 'photo') {
    return (
      <View style={[styles.iconBox, { backgroundColor: '#E0F2FE' }]}>
        <CameraIcon color="#0369A1" size={17} />
      </View>
    );
  }
  if (ext === 'FORMULA') {
    return (
      <View style={[styles.iconBox, { backgroundColor: colors.pinkSoft }]}>
        <CardsIcon color={colors.roseText} size={17} />
      </View>
    );
  }
  if (ext === 'LESSON') {
    return (
      <View style={[styles.iconBox, { backgroundColor: colors.blueSoft }]}>
        <BookOpenIcon color={colors.blue} size={17} />
      </View>
    );
  }
  if (ext === 'PRIMER' || ext === 'GUIDE') {
    return (
      <View style={[styles.iconBox, { backgroundColor: '#FCE7F3' }]}>
        <BookOpenIcon color={colors.roseText} size={17} />
      </View>
    );
  }
  if (source.kind === 'note' || ext === 'NOTE') {
    return (
      <View style={[styles.iconBox, { backgroundColor: colors.pinkSoft }]}>
        <FileTextIcon color={colors.roseText} size={17} />
      </View>
    );
  }
  return (
    <View style={[styles.iconBox, { backgroundColor: colors.blueSoft }]}>
      <FileTextIcon color={colors.blue} size={17} />
    </View>
  );
}

export function FileRow({
  source,
  courseName,
  showCourseName = false,
  showPinnedIndicator = true,
  isLast = false,
  onPress,
  onPressActions,
}: FileRowProps) {
  const access = getMaterialAccessInfo(source);
  const typeLabel = (source.fileExt || source.kind || 'FILE').toUpperCase();
  const metaParts: string[] = [];
  if (showCourseName && courseName) {
    metaParts.push(courseName);
  }
  metaParts.push(typeLabel);
  if (access.status === 'sample') {
    metaParts.push('Sample · file not attached');
  } else if (source.createdAt) {
    metaParts.push(source.createdAt);
  }
  if (source.tags && source.tags.length > 0) {
    metaParts.push(
      source.tags.length === 1
        ? `#${source.tags[0]}`
        : `#${source.tags[0]} +${source.tags.length - 1}`
    );
  }

  return (
    <View style={[styles.row, isLast && styles.rowLast]}>
      <Pressable
        style={({ pressed }) => [styles.mainArea, pressed && styles.pressed]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Open ${source.title}`}
      >
        {renderTypeBadge(source)}
        <View style={styles.textCol}>
          <View style={styles.titleLine}>
            <Text style={styles.title} numberOfLines={2}>
              {source.title}
            </Text>
            {showPinnedIndicator && source.pinned && (
              <View style={styles.pinIndicator} accessibilityLabel="Pinned">
                <PinIcon color={colors.roseText} size={12} filled />
              </View>
            )}
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {metaParts.join(' · ')}
          </Text>
        </View>
      </Pressable>

      <Pressable
        style={({ pressed }) => [styles.moreBtn, pressed && styles.moreBtnPressed]}
        onPress={onPressActions}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${source.title}`}
      >
        <MoreVerticalIcon color={colors.muted} size={18} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8DFE8',
    minHeight: 56,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  mainArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    minWidth: 0,
    paddingVertical: 2,
    borderRadius: 10,
  },
  pressed: {
    opacity: 0.72,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
  },
  pinIndicator: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
  },
  moreBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    flexShrink: 0,
  },
  moreBtnPressed: {
    backgroundColor: colors.pinkSoft,
  },
});
