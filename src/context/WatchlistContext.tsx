'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getShoeBySlug } from '@/data/categories/running';
import { getRealPriceRecord } from '@/lib/price-history';
import type { RunningShoe } from '@/lib/types';

const STORAGE_KEY = 'saransepatu_watchlist_v1';
const MAX_WATCHLIST = 25;

export interface WatchlistItem {
  slug: string;
  targetPriceIdr: number;
  addedAt: string;
}

export function getEffectiveShoePrice(shoe: RunningShoe): number {
  const real = getRealPriceRecord(shoe.slug);
  return real?.latest.priceIdr ?? shoe.priceIdr;
}

export function getDefaultWatchTarget(shoe: RunningShoe): number {
  const current = getEffectiveShoePrice(shoe);
  return Math.max(50_000, Math.round((current * 0.9) / 10_000) * 10_000);
}

interface WatchlistContextValue {
  items: WatchlistItem[];
  watchedSlugs: string[];
  reachedCount: number;
  hydrated: boolean;
  isWatched: (slug: string) => boolean;
  getWatchItem: (slug: string) => WatchlistItem | undefined;
  saveWatch: (slug: string, targetPriceIdr?: number) => void;
  toggleWatch: (slug: string, targetPriceIdr?: number) => void;
  updateTargetPrice: (slug: string, targetPriceIdr: number) => void;
  removeWatch: (slug: string) => void;
  clearWatchlist: () => void;
}

const WatchlistContext = createContext<WatchlistContextValue | null>(null);

export function WatchlistProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const seen = new Set<string>();
          const valid: WatchlistItem[] = [];
          for (const entry of parsed) {
            if (!entry || typeof entry.slug !== 'string' || seen.has(entry.slug)) continue;
            const shoe = getShoeBySlug(entry.slug);
            if (!shoe) continue;
            seen.add(entry.slug);
            const target =
              typeof entry.targetPriceIdr === 'number' &&
              Number.isFinite(entry.targetPriceIdr) &&
              entry.targetPriceIdr > 0
                ? Math.round(entry.targetPriceIdr)
                : getDefaultWatchTarget(shoe);
            valid.push({
              slug: entry.slug,
              targetPriceIdr: target,
              addedAt:
                typeof entry.addedAt === 'string' && entry.addedAt.length > 0
                  ? entry.addedAt
                  : new Date().toISOString(),
            });
            if (valid.length >= MAX_WATCHLIST) break;
          }
          setItems(valid);
        }
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage write errors
    }
  }, [items, hydrated]);

  const isWatched = useCallback(
    (slug: string) => items.some((item) => item.slug === slug),
    [items]
  );

  const getWatchItem = useCallback(
    (slug: string) => items.find((item) => item.slug === slug),
    [items]
  );

  const saveWatch = useCallback((slug: string, targetPriceIdr?: number) => {
    const shoe = getShoeBySlug(slug);
    if (!shoe) return;
    const normalizedTarget =
      typeof targetPriceIdr === 'number' && Number.isFinite(targetPriceIdr) && targetPriceIdr > 0
        ? Math.max(50_000, Math.round(targetPriceIdr))
        : getDefaultWatchTarget(shoe);

    setItems((prev) => {
      const existingIdx = prev.findIndex((item) => item.slug === slug);
      if (existingIdx !== -1) {
        const next = [...prev];
        next[existingIdx] = { ...next[existingIdx], targetPriceIdr: normalizedTarget };
        return next;
      }
      const nextItem: WatchlistItem = {
        slug,
        targetPriceIdr: normalizedTarget,
        addedAt: new Date().toISOString(),
      };
      return [nextItem, ...prev].slice(0, MAX_WATCHLIST);
    });
  }, []);

  const toggleWatch = useCallback((slug: string, targetPriceIdr?: number) => {
    const shoe = getShoeBySlug(slug);
    if (!shoe) return;
    setItems((prev) => {
      if (prev.some((item) => item.slug === slug)) {
        return prev.filter((item) => item.slug !== slug);
      }
      const normalizedTarget =
        typeof targetPriceIdr === 'number' && Number.isFinite(targetPriceIdr) && targetPriceIdr > 0
          ? Math.max(50_000, Math.round(targetPriceIdr))
          : getDefaultWatchTarget(shoe);
      const nextItem: WatchlistItem = {
        slug,
        targetPriceIdr: normalizedTarget,
        addedAt: new Date().toISOString(),
      };
      return [nextItem, ...prev].slice(0, MAX_WATCHLIST);
    });
  }, []);

  const updateTargetPrice = useCallback((slug: string, targetPriceIdr: number) => {
    if (!Number.isFinite(targetPriceIdr) || targetPriceIdr <= 0) return;
    const clamped = Math.max(50_000, Math.min(10_000_000, Math.round(targetPriceIdr)));
    setItems((prev) =>
      prev.map((item) =>
        item.slug === slug ? { ...item, targetPriceIdr: clamped } : item
      )
    );
  }, []);

  const removeWatch = useCallback((slug: string) => {
    setItems((prev) => prev.filter((item) => item.slug !== slug));
  }, []);

  const clearWatchlist = useCallback(() => {
    setItems([]);
  }, []);

  const watchedSlugs = useMemo(() => items.map((item) => item.slug), [items]);

  const reachedCount = useMemo(() => {
    let count = 0;
    for (const item of items) {
      const shoe = getShoeBySlug(item.slug);
      if (!shoe) continue;
      if (getEffectiveShoePrice(shoe) <= item.targetPriceIdr) {
        count += 1;
      }
    }
    return count;
  }, [items]);

  return (
    <WatchlistContext.Provider
      value={{
        items,
        watchedSlugs,
        reachedCount,
        hydrated,
        isWatched,
        getWatchItem,
        saveWatch,
        toggleWatch,
        updateTargetPrice,
        removeWatch,
        clearWatchlist,
      }}
    >
      {children}
    </WatchlistContext.Provider>
  );
}

export function useWatchlist(): WatchlistContextValue {
  const ctx = useContext(WatchlistContext);
  if (!ctx) {
    throw new Error('useWatchlist harus digunakan di dalam WatchlistProvider');
  }
  return ctx;
}
