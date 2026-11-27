import { Alert, Platform } from 'react-native';

export function showAlert(title: string, message?: string, onOk?: () => void): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(message ? `${title}\n${message}` : title);
    onOk?.();
    return;
  }
  Alert.alert(title, message, [{ text: 'OK', onPress: onOk }]);
}

export function showConfirm(
  title: string,
  message: string,
  confirmText: string,
  onConfirm: () => void
): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (window.confirm(`${title}\n${message}`)) {
      onConfirm();
    }
    return;
  }
  Alert.alert(title, message, [
    { text: 'Hủy', style: 'cancel' },
    { text: confirmText, style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * Prompts the user for text input and checks it matches expected.
 * Returns true if matched, false otherwise.
 */
export function showPromptConfirm(
  title: string,
  message: string,
  expectedText: string,
  onConfirm: () => void
): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const input = window.prompt(`${title}\n${message}`);
    if (input?.trim().toLowerCase() === expectedText.toLowerCase()) {
      onConfirm();
    } else if (input !== null) {
      window.alert('Sai rồi! Không nhận được phao cứu sinh.');
    }
    return;
  }
  // On native, use Alert.prompt (iOS) or fallback to confirm
  if (Platform.OS === 'ios' && Alert.prompt) {
    Alert.prompt(title, message, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xác nhận',
        onPress: (input) => {
          if (input?.trim().toLowerCase() === expectedText.toLowerCase()) {
            onConfirm();
          } else {
            showAlert('Sai rồi!', 'Không nhận được phao cứu sinh.');
          }
        },
      },
    ]);
  } else {
    // Android fallback - use confirm since Alert.prompt doesn't exist
    showConfirm(title, `${message}\n\n(Bấm xác nhận để đồng ý)`, 'Tôi là con gà', onConfirm);
  }
}
