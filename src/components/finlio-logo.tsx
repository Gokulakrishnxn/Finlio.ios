import { Image } from 'expo-image';

/** The Finlio ghost on a transparent background. */
export function FinlioGhost({ size }: { size: number }) {
  return (
    <Image
      source={require('../../assets/images/ghost.png')}
      style={{ width: size, height: size }}
      contentFit="contain"
      accessibilityLabel="Finlio"
    />
  );
}

const WORDMARK_ASPECT = 900 / 254;

/** Ghost and "finlio" lettering, white on black; use on black backgrounds. */
export function FinlioWordmark({ width }: { width: number }) {
  return (
    <Image
      source={require('../../assets/images/wordmark.png')}
      style={{ width, height: width / WORDMARK_ASPECT }}
      contentFit="contain"
      accessibilityLabel="Finlio"
    />
  );
}
