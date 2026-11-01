import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';

export type ShareInviteResult = 'shared' | 'copied' | 'dismissed' | 'failed';

async function copyInvite(message: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(message);
    return true;
  } catch {
    return false;
  }
}

/** Opens the system share sheet with the invite. Copies it if sharing isn’t available. */
export async function shareInvite(message: string, title: string): Promise<ShareInviteResult> {
  try {
    if (Platform.OS === 'web') {
      const share = typeof navigator !== 'undefined' ? navigator.share : undefined;
      if (share) {
        try {
          await navigator.share({ title, text: message });
          return 'shared';
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') return 'dismissed';
        }
      }
      return (await copyInvite(message)) ? 'copied' : 'failed';
    }

    const result = await Share.share({ message, title }, { dialogTitle: title, subject: title });
    return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
  } catch {
    return (await copyInvite(message)) ? 'copied' : 'failed';
  }
}
