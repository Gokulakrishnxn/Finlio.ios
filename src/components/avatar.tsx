import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { setProfilePhoto } from '@/data/account-store';
import { useTheme } from '@/hooks/use-theme';

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0]?.[0] ?? '?');
  return letters.toUpperCase();
}

/** Profile photo, or the person's initials on the brand color. */
export function Avatar({
  name,
  uri,
  size = 64,
  editable = false,
}: {
  name: string;
  uri?: string;
  size?: number;
  /** Shows a small camera badge to signal the photo can be changed. */
  editable?: boolean;
}) {
  const theme = useTheme();
  const badge = Math.round(size * 0.34);
  return (
    <View style={{ width: size, height: size }} accessible={false}>
      {uri ? (
        <Image
          source={{ uri }}
          style={[styles.fill, { borderRadius: size / 2 }]}
          contentFit="cover"
          transition={150}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View style={[styles.fill, styles.initials, { borderRadius: size / 2 }]}>
          <ThemedText style={[styles.letters, { fontSize: size * 0.38, lineHeight: size * 0.46 }]}>
            {initials(name)}
          </ThemedText>
        </View>
      )}
      {editable ? (
        <View
          style={[
            styles.badge,
            {
              width: badge,
              height: badge,
              borderRadius: badge / 2,
              backgroundColor: theme.text,
              borderColor: theme.backgroundElement,
            },
          ]}>
          <Icon
            name={{ ios: 'camera.fill', android: 'photo_camera' }}
            size={badge * 0.5}
            color={theme.backgroundElement}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Opens the photo library with a square crop. Resolves true if a photo was set. */
export async function pickProfilePhoto(): Promise<boolean> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  });
  if (result.canceled || !result.assets?.[0]) return false;
  await setProfilePhoto(result.assets[0].uri);
  return true;
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  initials: {
    backgroundColor: Brand.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letters: { color: '#FFFFFF', fontWeight: 700 },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
