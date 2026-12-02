/**
 * Form screens: "Discard changes?" while dirty, and a way to leave after Save / Done without that question.
 * A008 B-47: the prevention must be OFF before the navigation runs — `leave(fn)` switches the guard off, and the
 * navigation runs in the effect after that render.
 */
import { useEffect, useState, type ReactNode } from 'react';

import { useDiscardGuard } from '@/ui';

export function useLeave(dirty: boolean): { guard: ReactNode; leave: (go: () => void) => void; leaving: boolean } {
  const [pending, setPending] = useState<null | { go: () => void }>(null);
  const guard = useDiscardGuard(dirty && !pending);
  useEffect(() => {
    if (pending) pending.go();
  }, [pending]);
  return { guard, leave: (go) => setPending({ go }), leaving: !!pending };
}
