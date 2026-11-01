import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const BADGE = 30;

/** Inset grouped list (HIG: Lists and tables) with a header and optional footer note. */
export function SettingsGroup({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.group}>
      {title ? (
        <ThemedText
          type="caption"
          themeColor="textSecondary"
          style={styles.header}
          accessibilityRole="header">
          {title.toUpperCase()}
        </ThemedText>
      ) : null}
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? (
              // Dividers start after the icon, like iOS Settings.
              <View style={[styles.divider, { backgroundColor: theme.separator }]} />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.footer}>
          {footer}
        </ThemedText>
      ) : null}
    </View>
  );
}

export function SettingsRow({
  icon,
  color,
  label,
  value,
  toggle,
  destructive,
  onPress,
}: {
  icon: IconName;
  color: string;
  label: string;
  value?: string;
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  destructive?: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const content = (
    <>
      <View style={[styles.badge, { backgroundColor: color }]}>
        <Icon name={icon} size={16} color="#FFFFFF" />
      </View>
      <ThemedText
        style={[styles.label, destructive && { color: Brand.negative }]}
        numberOfLines={1}>
        {label}
      </ThemedText>
      {toggle ? (
        <Switch
          style={styles.switch}
          value={toggle.value}
          onValueChange={toggle.onChange}
          // An explicit off track, or it vanishes against dark cards.
          trackColor={{ true: Brand.positive, false: 'rgba(120,120,128,0.32)' }}
          thumbColor="#FFFFFF"
          accessibilityLabel={label}
        />
      ) : (
        <View style={styles.trailing}>
          {value ? (
            <ThemedText themeColor="textSecondary" numberOfLines={1} style={styles.value}>
              {value}
            </ThemedText>
          ) : null}
          {onPress ? (
            <Icon
              name={{ ios: 'chevron.right', android: 'chevron_right' }}
              size={13}
              color={theme.textSecondary}
            />
          ) : null}
        </View>
      )}
    </>
  );

  // Rows with nothing to open (a toggle, or a feature that isn't ready) aren't buttons.
  if (toggle || !onPress)
    return (
      <View
        style={styles.row}
        accessible={!toggle}
        accessibilityLabel={!toggle && value ? `${label}, ${value}` : undefined}>
        {content}
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: theme.backgroundSelected },
      ]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  header: { paddingHorizontal: Spacing.three, letterSpacing: 0.4 },
  footer: { paddingHorizontal: Spacing.three },
  card: { borderRadius: Radius.section, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.three + BADGE + Spacing.three },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouch + Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flexShrink: 1 },
  switch: { marginLeft: 'auto' },
  trailing: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.two,
  },
  value: { flexShrink: 1, textAlign: 'right' },
});
