import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useDebugValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

// A tiny store with batched updates, context support, and selectors.

export type Store<T> = {
  get: () => T;
  set: (partial: Partial<T> | ((state: T) => Partial<T>)) => void;
  subscribe: (subscriber: (state: T) => void) => () => void;
};

export function createStore<T extends object>(
  createInitialState: (set: Store<T>["set"], get: Store<T>["get"]) => T,
): Store<T> {
  let state = {} as T;
  let pending: T | null = null;
  let frameId: number | null = null;
  const subscribers = new Set<(store: T) => void>();

  const flush = () => {
    if (pending) {
      state = pending;
      pending = null;

      for (const subscriber of subscribers) {
        subscriber(state);
      }
    }

    frameId = null;
  };

  const get = () => pending ?? state;

  const set: Store<T>["set"] = (partial) => {
    pending ??= state;
    Object.assign(
      pending as T,
      typeof partial === "function"
        ? (partial as (state: T) => Partial<T>)(get())
        : partial,
    );

    if (!frameId) {
      frameId = requestAnimationFrame(flush);
    }
  };

  const subscribe = (subscriber: (state: T) => void) => {
    subscribers.add(subscriber);

    return () => subscribers.delete(subscriber);
  };

  state = createInitialState(set, get);

  return { get, set, subscribe };
}

export function useCreateStore<T>(createStore: () => Store<T>) {
  const [store] = useState(createStore);

  return store;
}

export function createStoreContext<T>(missingProviderError?: string) {
  const Context = createContext<Store<T> | null>(null);

  const useStore = () => {
    const store = useContext(Context);

    if (!store) {
      throw new Error(missingProviderError);
    }

    return store as Store<T>;
  };

  const Provider = ({
    store,
    children,
  }: PropsWithChildren<{ store: Store<T> }>) => {
    return <Context.Provider value={store}>{children}</Context.Provider>;
  };

  return { useStore, Provider };
}

export function useSelector<T, S>(
  store: Store<T>,
  selector: (state: T) => S,
  compare: (a: S, b: S) => boolean = Object.is,
) {
  const committedSlice = useRef<{ value: S } | null>(null);

  // Return the previous slice while it still compares equal, so selectors
  // creating new objects don't re-render on every store change.
  const getSlice = useMemo(() => {
    let previousSlice = committedSlice.current;

    return () => {
      const nextSlice = selector(store.get());

      if (previousSlice && compare(previousSlice.value, nextSlice)) {
        return previousSlice.value;
      }

      previousSlice = { value: nextSlice };

      return nextSlice;
    };
  }, [store, selector, compare]);

  // React reads the store again once subscribed, so an update flushed
  // between rendering and subscribing isn't missed.
  const slice = useSyncExternalStore(store.subscribe, getSlice, getSlice);

  useEffect(() => {
    committedSlice.current = { value: slice };
  }, [slice]);

  useDebugValue(slice);

  return slice;
}

export function useSelectorKey<T, K extends keyof T>(
  store: Store<T>,
  key: K,
  compare?: (a: T[K], b: T[K]) => boolean,
) {
  const selector = useCallback((state: T) => state[key], [key]);

  return useSelector(store, selector, compare);
}
