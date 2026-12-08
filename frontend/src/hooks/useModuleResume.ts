/**
 * useModuleResume — persists + restores the last-viewed module index per topic per user.
 *
 * Usage inside any topic page:
 *
 *   const { getSavedIdx, saveIdx } = useModuleResume('caching');
 *
 *   // On init — after modules are loaded, pick the resume point:
 *   const resumeIdx = getSavedIdx(completedIds, modules);
 *   setSelectedIdx(resumeIdx);
 *
 *   // On navigation — whenever selectedIdx changes:
 *   saveIdx(selectedIdx);
 */
import { useCallback } from 'react';

function storageKey(slug: string): string {
  const userId = (() => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return 'guest';
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.id || payload._id || payload.sub || 'guest';
    } catch {
      return 'guest';
    }
  })();
  return `sysmind_resume_${slug}_${userId}`;
}

export function useModuleResume(slug: string) {
  /**
   * Save the current module index to localStorage.
   * Call this whenever selectedIdx changes.
   */
  const saveIdx = useCallback(
    (idx: number) => {
      try {
        localStorage.setItem(storageKey(slug), String(idx));
      } catch {
        // localStorage unavailable — ignore silently
      }
    },
    [slug]
  );

  /**
   * Get the best resume index after page load.
   * - If a saved index exists and that module is not locked → use it
   * - Otherwise fall back to the first incomplete module
   * - Otherwise 0
   */
  const getSavedIdx = useCallback(
    (
      completedIds: Set<string>,
      modules: Array<{ _id: string }>,
    ): number => {
      if (!modules.length) return 0;

      // Helper: same isLocked logic as topic pages
      const locked = (idx: number) => {
        if (idx === 0) return false;
        for (let i = 0; i < idx; i++) {
          if (!completedIds.has(modules[i]?._id)) return true;
        }
        return false;
      };

      // Try saved index first
      try {
        const raw = localStorage.getItem(storageKey(slug));
        if (raw !== null) {
          const saved = parseInt(raw, 10);
          if (!Number.isNaN(saved) && saved >= 0 && saved < modules.length && !locked(saved)) {
            return saved;
          }
        }
      } catch {
        // ignore
      }

      // Fall back to first unlocked incomplete module
      for (let i = 0; i < modules.length; i++) {
        if (!completedIds.has(modules[i]._id) && !locked(i)) {
          return i;
        }
      }

      // All done — stay on last module
      return modules.length - 1;
    },
    [slug]
  );

  return { saveIdx, getSavedIdx };
}
