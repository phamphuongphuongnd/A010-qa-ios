/**
 * One way to open the system share sheet for a local file (S-13 PDF, S-16a CSV, S-22 backup).
 * iPad (iOS QA B3): expo-sharing leaves the share popover unanchored when it is opened from a formSheet route
 * (compact width inside a regular window) and UIKit aborts the app, so iPad goes through modules/ios-files `share`,
 * which always anchors it. iPhone, Android and a build without that function keep expo-sharing as before.
 */
import type { SharingOptions } from 'expo-sharing';

export interface ShareDeps {
  /** Platform.OS === 'ios' && Platform.isPad */
  isPad: boolean;
  /** modules/ios-files `share`, when the build has it. */
  nativeShare?: (uri: string) => Promise<void>;
  isAvailable: () => Promise<boolean>;
  expoShare: (uri: string, options: SharingOptions) => Promise<void>;
}

/** false = sharing is not available on this device (nothing was shown). */
export async function shareFileWith(deps: ShareDeps, uri: string, options: SharingOptions): Promise<boolean> {
  if (deps.isPad && deps.nativeShare) {
    await deps.nativeShare(uri);
    return true;
  }
  if (!(await deps.isAvailable())) return false;
  await deps.expoShare(uri, options);
  return true;
}
