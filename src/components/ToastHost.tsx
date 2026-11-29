import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  hideToast,
  newToastHostId,
  registerToastHost,
  unregisterToastHost,
  useActiveToastHost,
  useCurrentToast,
} from '@/feedback/toast';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

/** How long a message stays visible. */
const VISIBLE_MS = 2800;

type Props = {
  /** Extra space from the top, e.g. to sit below the scanner's buttons. */
  offsetTop?: number;
};

/** Draws the current toast message. See src/feedback/toast.ts. */
export function ToastHost({ offsetTop = 0 }: Props) {
  const insets = useSafeAreaInsets();
  // This host's own number, created once.
  const [hostId] = useState(newToastHostId);
  const activeHostId = useActiveToastHost();
  const toast = useCurrentToast();

  useEffect(() => {
    registerToastHost(hostId);
    return () => unregisterToastHost(hostId);
  }, [hostId]);

  const isActive = hostId === activeHostId;

  // Hide the message after a moment.
  useEffect(() => {
    if (!isActive || !toast) return;
    const timer = setTimeout(() => hideToast(toast.id), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [isActive, toast]);

  if (!isActive || !toast) {
    return null;
  }

  const warning = toast.tone === 'warning';

  return (
    <View pointerEvents="none" style={[styles.container, { top: insets.top + 8 + offsetTop }]}>
      <Animated.View key={toast.id} entering={FadeInUp.duration(200)} exiting={FadeOutUp.duration(200)} style={styles.toast}>
        <SymbolView
          name={warning ? 'exclamationmark.circle.fill' : 'checkmark.circle.fill'}
          size={24}
          tintColor={warning ? colors.orange : colors.green}
        />
        <Text style={styles.text}>{toast.text}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 100,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: colors.cellBackground,
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2)',
    maxWidth: 520,
  },
  text: {
    ...typography.subheadline,
    fontWeight: '600',
    color: colors.label,
    flexShrink: 1,
  },
});
