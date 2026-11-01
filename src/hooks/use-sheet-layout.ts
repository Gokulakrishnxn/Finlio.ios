import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SheetMaxWidth, Spacing } from '@/constants/theme';

/** Centers a sheet's toolbar and content in a capped column on iPad, landscape and the web. */
export const sheetColumn = { width: '100%', maxWidth: SheetMaxWidth, alignSelf: 'center' } as const;

/** Side padding that also clears the notch and home indicator in landscape. */
export function useSheetSides() {
  const insets = useSafeAreaInsets();
  return {
    paddingLeft: insets.left + Spacing.three,
    paddingRight: insets.right + Spacing.three,
  };
}
