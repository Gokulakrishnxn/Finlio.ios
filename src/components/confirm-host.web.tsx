import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { answerConfirm, useConfirmRequest } from '@/lib/confirm.web';

/** The in-app confirm dialog for the web, styled like a system alert. */
export function ConfirmHost() {
  const theme = useTheme();
  const request = useConfirmRequest();
  if (!request) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => answerConfirm(false)}>
      <View style={styles.backdrop}>
        <View
          accessibilityRole="alert"
          style={[styles.dialog, { backgroundColor: theme.backgroundElement }]}>
          <View style={styles.text}>
            <ThemedText type="headline" style={styles.center}>
              {request.title}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
              {request.message}
            </ThemedText>
          </View>
          <View style={styles.buttons}>
            <Pressable
              accessibilityRole="button"
              onPress={() => answerConfirm(false)}
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: theme.backgroundSelected },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="headline">Cancel</ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => answerConfirm(true)}
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: Brand.negative },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="headline" style={styles.destructive}>
                {request.action}
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  dialog: {
    width: '100%',
    maxWidth: 340,
    gap: Spacing.four,
    padding: Spacing.four,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
  },
  text: { gap: Spacing.two },
  center: { textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: Spacing.two },
  button: {
    flex: 1,
    minHeight: MinTouch,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destructive: { color: '#FFFFFF' },
  pressed: { opacity: 0.75 },
});
