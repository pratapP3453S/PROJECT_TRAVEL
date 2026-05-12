import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { api } from './api/api';
import { authReducer } from '@/features/auth/auth.slice';
import { uiReducer } from '@/features/ui/ui.slice';

export const makeStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      ui: uiReducer,
      [api.reducerPath]: api.reducer,
    },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

/** Enables refetchOnFocus / refetchOnReconnect across the API. */
export const wireQueryListeners = (store: AppStore): void => {
  setupListeners(store.dispatch);
};
