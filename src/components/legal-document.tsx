import { router } from 'expo-router';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { DEVELOPER_EMAIL, EFFECTIVE_DATE, type LegalDocument } from '@/content/legal';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/settings'));

/** Readable legal page: summary up top, numbered sections, and a way to reach the developer. */
export function LegalDocumentScreen({ document }: { document: LegalDocument }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();

  const email = () =>
    void Linking.openURL(`mailto:${DEVELOPER_EMAIL}?subject=${encodeURIComponent(`Finlio ${document.title}`)}`);

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.toolbar,
          sides,
          { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
        ]}>
        <ThemedText type="headline" numberOfLines={1}>
          {document.title}
        </ThemedText>
        <Pressable accessibilityRole="button" onPress={close} style={styles.done}>
          <ThemedText type="headline" style={{ color: theme.tint }}>
            Done
          </ThemedText>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, sides, { paddingBottom: insets.bottom + Spacing.five }]}>
        <View style={styles.inner}>
          <View style={styles.header}>
            <ThemedText type="title" accessibilityRole="header">
              {document.title}
            </ThemedText>
            <View style={[styles.datePill, { backgroundColor: theme.backgroundElement }]}>
              <Icon name={{ ios: 'calendar', android: 'calendar_today' }} size={12} color={theme.textSecondary} />
              <ThemedText type="caption" themeColor="textSecondary">
                Effective {EFFECTIVE_DATE}
              </ThemedText>
            </View>
          </View>

          <View style={[styles.summary, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="caption" style={styles.summaryLabel}>
              IN SHORT
            </ThemedText>
            {document.summary.map((point) => (
              <View key={point.text} style={styles.summaryRow}>
                <View style={styles.summaryIcon}>
                  <Icon name={point.icon} size={16} color="#FFFFFF" />
                </View>
                <ThemedText type="smallBold" style={styles.flex}>
                  {point.text}
                </ThemedText>
              </View>
            ))}
          </View>

          {document.sections.map((section, i) => (
            <View key={section.heading} style={styles.section}>
              <View style={styles.sectionHeading}>
                <ThemedText type="caption" style={[styles.number, { color: theme.tint }]}>
                  {String(i + 1).padStart(2, '0')}
                </ThemedText>
                <ThemedText type="section" accessibilityRole="header" style={styles.flex}>
                  {section.heading}
                </ThemedText>
              </View>
              {section.paragraphs?.map((p) => (
                <ThemedText key={p} themeColor="textSecondary" style={styles.body}>
                  {p}
                </ThemedText>
              ))}
              {section.bullets?.map((b) => (
                <View key={b} style={styles.bullet}>
                  <View style={[styles.dot, { backgroundColor: theme.tint }]} />
                  <ThemedText themeColor="textSecondary" style={[styles.body, styles.flex]}>
                    {b}
                  </ThemedText>
                </View>
              ))}
            </View>
          ))}

          <View style={[styles.contact, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="headline">Questions?</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Contact the developer, Gokulakrishnan. We usually reply within a few days.
            </ThemedText>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Email ${DEVELOPER_EMAIL}`}
              onPress={email}
              style={({ pressed }) => [
                styles.mail,
                { backgroundColor: theme.tint },
                pressed && styles.pressed,
              ]}>
              <Icon name={{ ios: 'envelope.fill', android: 'mail' }} size={16} color="#FFFFFF" />
              <ThemedText type="smallBold" style={styles.onTint} numberOfLines={1}>
                {DEVELOPER_EMAIL}
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  onTint: { color: '#FFFFFF' },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.two,
    ...sheetColumn,
  },
  done: { minWidth: 64, minHeight: MinTouch, alignItems: 'flex-end', justifyContent: 'center' },
  scroll: { alignItems: 'center' },
  // Long text reads best in a narrower column on iPad and the web.
  inner: { ...sheetColumn, gap: Spacing.four },
  header: { gap: Spacing.two, paddingTop: Spacing.two },
  datePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two + Spacing.half,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  summary: { borderRadius: Radius.section, padding: Spacing.three, gap: Spacing.three },
  summaryLabel: { color: Brand.purple, fontWeight: 700, letterSpacing: 1 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  summaryIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Brand.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { gap: Spacing.two },
  sectionHeading: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  number: { fontWeight: 700, fontVariant: ['tabular-nums'] },
  body: { fontSize: 16, lineHeight: 24 },
  bullet: { flexDirection: 'row', gap: Spacing.three, paddingLeft: Spacing.one },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
  contact: { borderRadius: Radius.section, padding: Spacing.three, gap: Spacing.two },
  mail: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
    paddingHorizontal: Spacing.three,
    marginTop: Spacing.two,
    borderRadius: Radius.pill,
  },
});
