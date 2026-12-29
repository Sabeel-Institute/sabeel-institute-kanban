import { useEffect, useState } from 'react';

/** A line that says what just happened, such as "Link copied", then goes. */
export function useBriefNote(): [string | null, (note: string) => void] {
  // An object, so saying the same thing again starts the time again.
  const [note, setNote] = useState<{ text: string } | null>(null);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 2200);
    return () => clearTimeout(timer);
  }, [note]);
  return [note?.text ?? null, (text) => setNote({ text })];
}
