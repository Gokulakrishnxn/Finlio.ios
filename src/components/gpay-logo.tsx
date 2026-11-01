import { Image } from 'expo-image';

// Google Pay wordmark (Wikimedia Commons), 64 × 24 viewBox.
const ASPECT = 64 / 24;

/** The Google Pay logo. Drawn for a white background, as the brand specifies. */
export function GPayLogo({ height }: { height: number }) {
  return (
    <Image
      source={require('../../assets/images/gpay.svg')}
      style={{ height, width: height * ASPECT }}
      contentFit="contain"
      accessible={false}
    />
  );
}
