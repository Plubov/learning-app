import { useState } from 'react';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

/**
 * Removes a course or deck after a second tap. A pop-up question
 * (Alert.alert) does nothing in the web version, so the button itself asks:
 * the first tap turns it red and explains what happens, the second removes.
 */
export function RemoveButton({
  title,
  explanation,
  onRemove,
}: {
  title: string;
  /** Shown after the first tap: what removing does. */
  explanation: string;
  onRemove: () => Promise<void>;
}) {
  const theme = useTheme();
  const { t } = useT();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await onRemove();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setBusy(false);
    }
  }

  if (!asking) return <Button title={title} variant="secondary" onPress={() => setAsking(true)} />;
  return (
    <>
      <ThemedText type="small" themeColor="textSecondary">
        {explanation}
      </ThemedText>
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      <Button title={t('remove.confirm')} tone="danger" onPress={remove} busy={busy} />
      <Button title={t('common.cancel')} variant="secondary" onPress={() => setAsking(false)} disabled={busy} />
    </>
  );
}
