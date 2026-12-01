import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radii, typography } from '../theme';
import { VideoExplanation } from '../types';
import {
  buildCanonicalYouTubeUrl,
  buildYouTubeEmbedUrl,
  formatVideoTimestamp,
  videoService,
} from '../services/videoService';
import { CloseIcon, ExternalLinkIcon, RefreshIcon, AlertCircleIcon } from './Icons';

let WebViewComponent: any = null;
if (Platform.OS !== 'web') {
  try {
    WebViewComponent = require('react-native-webview').WebView;
  } catch {
    WebViewComponent = null;
  }
}

interface YouTubePlayerModalProps {
  visible: boolean;
  video: VideoExplanation | null;
  initialStartSeconds?: number;
  linkedProblemId?: string;
  linkedStepOrder?: number;
  returnActionLabel?: string;
  onClose: () => void;
  onTryItYourself?: () => void;
}

export const YouTubePlayerModal: React.FC<YouTubePlayerModalProps> = ({
  visible,
  video,
  initialStartSeconds = 0,
  linkedProblemId,
  linkedStepOrder,
  returnActionLabel,
  onClose,
  onTryItYourself,
}) => {
  const [startSeconds, setStartSeconds] = useState(initialStartSeconds);
  const [playerKey, setPlayerKey] = useState(0);
  const [isOffline, setIsOffline] = useState(false);
  const [embedError, setEmbedError] = useState(false);
  const [playbackProgressed, setPlaybackProgressed] = useState(false);
  const loggedOpenRef = useRef<string | null>(null);
  const loggedProgressRef = useRef(false);

  useEffect(() => {
    if (visible && video) {
      setStartSeconds(Math.max(0, initialStartSeconds || 0));
      setEmbedError(false);
      setPlaybackProgressed(false);
      loggedProgressRef.current = false;
      setPlayerKey((k) => k + 1);

      const sessionTag = `${video.id}-${Date.now()}`;
      if (loggedOpenRef.current !== sessionTag) {
        loggedOpenRef.current = sessionTag;
        videoService.recordVideoEvent({
          explanationId: video.id,
          videoId: video.videoId,
          linkedProblemId,
          linkedStepOrder,
          eventType: 'opened',
          watchedSeconds: initialStartSeconds || 0,
        });
      }
    }
  }, [visible, video?.id, initialStartSeconds, linkedProblemId, linkedStepOrder]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const syncNetwork = () => {
      setIsOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    };
    syncNetwork();
    window.addEventListener('online', syncNetwork);
    window.addEventListener('offline', syncNetwork);

    const onMessage = (event: MessageEvent) => {
      if (!video) return;
      try {
        if (typeof event.data !== 'string') return;
        const payload = JSON.parse(event.data);
        // Official YouTube IFrame API infoDelivery / state events
        if (payload?.event === 'infoDelivery' && typeof payload?.info?.currentTime === 'number') {
          if (payload.info.currentTime > (startSeconds || 0) + 5 && !loggedProgressRef.current) {
            loggedProgressRef.current = true;
            setPlaybackProgressed(true);
            videoService.recordVideoEvent({
              explanationId: video.id,
              videoId: video.videoId,
              linkedProblemId,
              linkedStepOrder,
              eventType: 'playback_progressed',
              watchedSeconds: Math.round(payload.info.currentTime),
            });
          }
          if (payload?.info?.playerState === 0) {
            setPlaybackProgressed(true);
            videoService.recordVideoEvent({
              explanationId: video.id,
              videoId: video.videoId,
              linkedProblemId,
              linkedStepOrder,
              eventType: 'completed_playback',
              watchedSeconds: Math.round(payload.info.currentTime),
            });
          }
        }
      } catch {
        // Ignore non-JSON postMessages
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('online', syncNetwork);
      window.removeEventListener('offline', syncNetwork);
      window.removeEventListener('message', onMessage);
    };
  }, [visible, video, startSeconds, linkedProblemId, linkedStepOrder]);

  const embedUrl = useMemo(() => {
    if (!video) return '';
    return buildYouTubeEmbedUrl(video.videoId, startSeconds);
  }, [video?.videoId, startSeconds]);

  const watchUrl = useMemo(() => {
    if (!video) return '';
    return buildCanonicalYouTubeUrl(video.videoId, startSeconds);
  }, [video?.videoId, startSeconds]);

  if (!visible || !video) return null;

  const handleOpenExternal = () => {
    if (!watchUrl) return;
    Linking.openURL(watchUrl).catch(() => {});
  };

  const handleSeekTimestamp = (sec: number) => {
    setStartSeconds(sec);
    setEmbedError(false);
    setPlayerKey((k) => k + 1);
  };

  const handleRetryConnection = () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
      setIsOffline(navigator.onLine === false);
    } else {
      setIsOffline(false);
    }
    setEmbedError(false);
    setPlayerKey((k) => k + 1);
  };

  const showOfflineState = isOffline || embedError;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.eyebrow}>
              VIDEO EXPLANATION · {video.topic.toUpperCase()}
            </Text>
            <Text style={styles.title} numberOfLines={2}>
              {video.title}
            </Text>
            <Text style={styles.creatorText}>By {video.creator}</Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close video">
            <CloseIcon color={colors.muted} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Honest Internet-Required Banner */}
          <View style={styles.noticePill}>
            <Text style={styles.noticePillText}>
              YouTube playback requires internet. Saved links do not download video files; opening a video is tracked separately from problem mastery.
            </Text>
          </View>

          {/* Official Embed Player or Offline State */}
          <View style={styles.playerFrameWrap}>
            {showOfflineState ? (
              <View style={styles.offlineCard}>
                <AlertCircleIcon color={colors.roseText} size={28} />
                <Text style={styles.offlineTitle}>
                  Internet connection required for YouTube playback
                </Text>
                <Text style={styles.offlineSubtitle}>
                  Connect to the internet to stream the embedded video, or open it directly in the YouTube app. Your notes, diagrams, and practice problems remain available offline.
                </Text>
                <View style={styles.offlineActions}>
                  <TouchableOpacity style={styles.retryBtn} onPress={handleRetryConnection}>
                    <RefreshIcon color={colors.ink} size={14} />
                    <Text style={styles.retryBtnText}>Retry</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.externalPrimaryBtn} onPress={handleOpenExternal}>
                    <ExternalLinkIcon color="#FFFFFF" size={14} />
                    <Text style={styles.externalPrimaryBtnText}>Open in YouTube</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : Platform.OS === 'web' ? (
              React.createElement('iframe', {
                key: `yt-${video.videoId}-${startSeconds}-${playerKey}`,
                src: embedUrl,
                title: video.title,
                allow:
                  'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen',
                allowFullScreen: true,
                style: {
                  width: '100%',
                  height: '220px',
                  border: '0',
                  borderRadius: '14px',
                  backgroundColor: '#111827',
                },
                onError: () => setEmbedError(true),
              })
            ) : WebViewComponent ? (
              <WebViewComponent
                key={`yt-wv-${video.videoId}-${startSeconds}-${playerKey}`}
                source={{ uri: embedUrl }}
                style={{ width: '100%', height: 220, backgroundColor: '#111827' }}
                allowsFullscreenVideo
                allowsInlineMediaPlayback
                javaScriptEnabled
                domStorageEnabled
                mediaPlaybackRequiresUserAction
                onError={() => setEmbedError(true)}
                onHttpError={() => setEmbedError(true)}
              />
            ) : (
              <View style={styles.offlineCard}>
                <Text style={styles.offlineTitle}>Embedded player unavailable on this device</Text>
                <TouchableOpacity style={styles.externalPrimaryBtn} onPress={handleOpenExternal}>
                  <ExternalLinkIcon color="#FFFFFF" size={14} />
                  <Text style={styles.externalPrimaryBtnText}>Open in YouTube</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Fallback + Playback Activity Status */}
          <View style={styles.playerMetaRow}>
            <Text style={styles.playbackStatusText}>
              {playbackProgressed
                ? 'Playback progress recorded (separate from answer mastery).'
                : `Started at ${formatVideoTimestamp(startSeconds)} · Press play inside player`}
            </Text>
            <TouchableOpacity style={styles.openYtBtn} onPress={handleOpenExternal}>
              <ExternalLinkIcon color={colors.roseText} size={13} />
              <Text style={styles.openYtBtnText}>Open in YouTube</Text>
            </TouchableOpacity>
          </View>

          {/* Watch This To Understand */}
          <View style={styles.infoCard}>
            <Text style={styles.sectionLabel}>WATCH THIS TO UNDERSTAND...</Text>
            <Text style={styles.watchSummaryText}>{video.watchToUnderstand}</Text>
            {!!video.sourceRef && (
              <Text style={styles.sourceRefText}>Reference: {video.sourceRef}</Text>
            )}
          </View>

          {/* Labeled Timestamps */}
          {video.timestamps && video.timestamps.length > 0 && (
            <View style={styles.infoCard}>
              <Text style={styles.sectionLabel}>LABELED TIMESTAMPS (TAP TO JUMP)</Text>
              <View style={{ gap: 8 }}>
                {video.timestamps.map((ts) => {
                  const isActive = startSeconds === ts.seconds;
                  return (
                    <Pressable
                      key={ts.id}
                      style={[styles.tsRow, isActive && styles.tsRowActive]}
                      onPress={() => handleSeekTimestamp(ts.seconds)}
                    >
                      <View style={[styles.tsBadge, isActive && styles.tsBadgeActive]}>
                        <Text style={[styles.tsBadgeText, isActive && { color: '#FFFFFF' }]}>
                          {formatVideoTimestamp(ts.seconds)}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.tsLabel}>{ts.label}</Text>
                        {typeof ts.stepOrder === 'number' && (
                          <Text style={styles.tsStepMeta}>Linked to Step {ts.stepOrder}</Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Bottom Return / Try It Yourself Footer */}
        <View style={styles.footerBar}>
          <TouchableOpacity style={styles.returnBtn} onPress={onClose}>
            <Text style={styles.returnBtnText}>
              {returnActionLabel || (linkedProblemId ? 'Return to problem' : 'Close')}
            </Text>
          </TouchableOpacity>
          {onTryItYourself && (
            <TouchableOpacity
              style={styles.tryBtn}
              onPress={() => {
                onClose();
                onTryItYourself();
              }}
            >
              <Text style={styles.tryBtnText}>Try it yourself</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  eyebrow: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
    lineHeight: 22,
  },
  creatorText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  noticePill: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  noticePillText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.roseText,
    lineHeight: 16,
  },
  playerFrameWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: '#111827',
    minHeight: 220,
  },
  offlineCard: {
    backgroundColor: colors.surface,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 220,
  },
  offlineTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
    textAlign: 'center',
  },
  offlineSubtitle: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
  offlineActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryBtnText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  externalPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  externalPrimaryBtnText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  playerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  playbackStatusText: {
    flex: 1,
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  openYtBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  openYtBtnText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 14,
    gap: 8,
  },
  sectionLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
    letterSpacing: 0.6,
  },
  watchSummaryText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
    lineHeight: 19,
  },
  sourceRefText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  tsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  tsRowActive: {
    backgroundColor: colors.pinkSoft,
    borderColor: colors.rose,
  },
  tsBadge: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 48,
    alignItems: 'center',
  },
  tsBadgeActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  tsBadgeText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.roseText,
  },
  tsLabel: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  tsStepMeta: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.blue,
    marginTop: 2,
  },
  footerBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
  },
  returnBtn: {
    flex: 1,
    borderRadius: radii.chip,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingVertical: 12,
    alignItems: 'center',
  },
  returnBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  tryBtn: {
    flex: 1,
    borderRadius: radii.chip,
    backgroundColor: colors.rose,
    paddingVertical: 12,
    alignItems: 'center',
  },
  tryBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
});
