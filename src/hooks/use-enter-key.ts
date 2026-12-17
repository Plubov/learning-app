import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/** Whether the focused element uses Enter itself: a field being typed in, or an active button or link. */
function handlesEnter(focused: Element | null): boolean {
  if (!(focused instanceof HTMLElement)) return false;
  if (focused.isContentEditable) return true;
  if (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement) {
    return !focused.readOnly && !focused.disabled;
  }
  const role = focused.getAttribute('role');
  const pressable = focused.tagName === 'BUTTON' || focused.tagName === 'A' || role === 'button' || role === 'link';
  return pressable && focused.getAttribute('aria-disabled') !== 'true' && !focused.hasAttribute('disabled');
}

/**
 * On the web, pressing Enter calls `action` while the screen is in view
 * (on phones there is no keyboard for this). Ignored while typing in a
 * field or when an active button or link has the keyboard focus (Enter
 * already presses that one), for a held-down key, and for the key press
 * that made this screen or button appear.
 */
export function useEnterKey(action: () => void, enabled: boolean): void {
  const latest = useRef(action);
  useEffect(() => {
    latest.current = action;
  });

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || !enabled) return;
      // A key press that showed this button (Enter on "Check") must not press it too.
      const since = performance.now();
      function onKey(event: KeyboardEvent) {
        if (event.key !== 'Enter' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.timeStamp <= since) return;
        if (handlesEnter(document.activeElement)) return;
        event.preventDefault();
        latest.current();
      }
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [enabled]),
  );
}
