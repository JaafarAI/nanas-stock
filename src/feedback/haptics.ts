/**
 * Vibration feedback, the same short "taps" Apple's apps use.
 * Errors are ignored: a missing vibration must never break an action.
 */
import * as Haptics from 'expo-haptics';

export const haptics = {
  /** Something was saved or added. */
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  /** Something didn't happen (already at 0, not found). */
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
  /** A small change, like −1 or a stepper tap. */
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
};
