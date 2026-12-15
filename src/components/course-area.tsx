import { useCallback, useState } from 'react';

import { AreaPicker } from '@/components/area-picker';
import { ThemedText } from '@/components/themed-text';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { isArea, type Area } from '@/lib/areas';
import { setCourseArea } from '@/lib/areas-data';
import { supabase } from '@/lib/supabase';

/**
 * The area of life of a course, loaded and saved on its own: for the
 * settings box on the course page. Saved at once; on failure it goes back.
 */
export function CourseArea({ courseId }: { courseId: string }) {
  const theme = useTheme();
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('courses').select('area').eq('id', courseId).single();
    return { data: data ? { area: isArea(data.area) ? data.area : null } : null, error };
  }, [courseId]);
  const { data } = useFocusQuery(load);
  const [area, setArea] = useState<Area | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  if (!data) return null;
  const shown = area === undefined ? data.area : area;

  function change(next: Area | null) {
    const previous = shown;
    setArea(next);
    setError(null);
    setCourseArea(courseId, next).catch((reason: unknown) => {
      setArea(previous);
      setError(reason instanceof Error ? reason.message : String(reason));
    });
  }

  return (
    <>
      <AreaPicker value={shown} onChange={change} />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
    </>
  );
}
