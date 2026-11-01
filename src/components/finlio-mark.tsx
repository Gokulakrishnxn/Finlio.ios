import { StyleSheet, View } from 'react-native';

import { Brand } from '@/constants/theme';

// Three rising bars: spending made visible. Drawn with views so it is crisp
// at any size and needs no image asset.
const BARS = [0.3, 0.46, 0.62];

/** The Finlio app mark: rising purple bars on a yellow rounded square. */
export function FinlioMark({ size = 64 }: { size?: number }) {
  const bar = size * 0.14;
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Finlio"
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size * 0.28, gap: size * 0.07, paddingBottom: size * 0.2 },
      ]}>
      {BARS.map((height) => (
        <View
          key={height}
          style={{ width: bar, height: size * height, borderRadius: bar / 2, backgroundColor: Brand.purple }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: Brand.yellow,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
