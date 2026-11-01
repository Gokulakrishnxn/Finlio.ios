// React Native Web's Alert has no buttons, so use the browser's dialog.
export function confirm(title: string, message: string, _action: string): Promise<boolean> {
  return Promise.resolve(window.confirm(`${title}\n\n${message}`));
}
