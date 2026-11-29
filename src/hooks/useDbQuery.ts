/**
 * Loads data from the database for a screen, and loads it again whenever
 * anything in the database changes (see src/db/changes.ts).
 *
 * IMPORTANT: `query` must be the same function on every render, or it would
 * reload forever. Define it outside the component, or wrap it in useCallback:
 *
 *   const query = useCallback((db) => getItem(db, id), [id]);
 *   const { data: item } = useDbQuery(query);
 */
import { useEffect, useState } from 'react';

import { subscribeToDataChanges } from '@/db/changes';
import { useDatabase } from '@/db/DatabaseProvider';
import type { SqlDatabase } from '@/db/sql';

export type DbQueryState<T> =
  | { status: 'loading'; data: undefined; error: undefined }
  | { status: 'ready'; data: T; error: undefined }
  | { status: 'error'; data: undefined; error: unknown };

export function useDbQuery<T>(query: (db: SqlDatabase) => Promise<T>): DbQueryState<T> {
  const db = useDatabase();
  const [state, setState] = useState<DbQueryState<T>>({ status: 'loading', data: undefined, error: undefined });

  useEffect(() => {
    // If the screen closes while a query is still running, ignore its result.
    let active = true;

    const load = () => {
      query(db).then(
        (data) => active && setState({ status: 'ready', data, error: undefined }),
        (error: unknown) => active && setState({ status: 'error', data: undefined, error }),
      );
    };

    load();
    const unsubscribe = subscribeToDataChanges(load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [db, query]);

  return state;
}
