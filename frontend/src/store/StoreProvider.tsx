'use client';

import { useEffect, useRef } from 'react';
import { Provider } from 'react-redux';
import { type AppStore, makeStore, wireQueryListeners } from './store';
import { authActions } from '@/features/auth/auth.slice';
import { tokenStorage } from '@/lib/storage';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  // One store per app instance — preserved across renders via useRef.
  const storeRef = useRef<AppStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = makeStore();
    wireQueryListeners(storeRef.current);
  }

  // On first mount, hydrate auth slice from localStorage so refresh keeps the
  // user signed in. (RTK Query's profile fetch will validate the access token.)
  useEffect(() => {
    const access = tokenStorage.getAccess();
    if (access) storeRef.current?.dispatch(authActions.hydrated({ accessToken: access }));
  }, []);

  return <Provider store={storeRef.current}>{children}</Provider>;
}
