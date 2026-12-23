'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getShoeBySlug } from '@/data/categories/running';
import type { RunningShoe } from '@/lib/types';

const STORAGE_KEY = 'saransepatu_compare_slugs_v1';
const MAX_COMPARE = 6;

interface CompareContextValue {
  compareSlugs: string[];
  compareShoes: RunningShoe[];
  maxCompare: number;
  isInCompare: (slug: string) => boolean;
  toggleCompare: (slug: string) => void;
  addCompare: (slug: string) => void;
  removeCompare: (slug: string) => void;
  clearCompare: () => void;
  setCompareList: (slugs: string[]) => void;
  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const valid = parsed
            .filter((s): s is string => typeof s === 'string' && Boolean(getShoeBySlug(s)))
            .slice(0, MAX_COMPARE);
          setCompareSlugs(valid);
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compareSlugs));
    } catch {
      // Ignore storage errors
    }
  }, [compareSlugs, hydrated]);

  // Global keyboard shortcut for search (Cmd/Ctrl+K or /)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if (e.key === '/' && !isInputFocused) {
        e.preventDefault();
        setIsSearchOpen(true);
      } else if (e.key === 'Escape') {
        setIsSearchOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const isInCompare = useCallback(
    (slug: string) => compareSlugs.includes(slug),
    [compareSlugs]
  );

  const addCompare = useCallback((slug: string) => {
    if (!getShoeBySlug(slug)) return;
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev;
      if (prev.length >= MAX_COMPARE) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  }, []);

  const removeCompare = useCallback((slug: string) => {
    setCompareSlugs((prev) => prev.filter((item) => item !== slug));
  }, []);

  const toggleCompare = useCallback((slug: string) => {
    if (!getShoeBySlug(slug)) return;
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((item) => item !== slug);
      if (prev.length >= MAX_COMPARE) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  }, []);

  const clearCompare = useCallback(() => {
    setCompareSlugs([]);
  }, []);

  const setCompareList = useCallback((slugs: string[]) => {
    const valid = Array.from(new Set(slugs))
      .filter((s) => Boolean(getShoeBySlug(s)))
      .slice(0, MAX_COMPARE);
    setCompareSlugs(valid);
  }, []);

  const openSearch = useCallback(() => setIsSearchOpen(true), []);
  const closeSearch = useCallback(() => setIsSearchOpen(false), []);

  const compareShoes = compareSlugs
    .map((slug) => getShoeBySlug(slug))
    .filter((s): s is RunningShoe => Boolean(s));

  return (
    <CompareContext.Provider
      value={{
        compareSlugs,
        compareShoes,
        maxCompare: MAX_COMPARE,
        isInCompare,
        toggleCompare,
        addCompare,
        removeCompare,
        clearCompare,
        setCompareList,
        isSearchOpen,
        openSearch,
        closeSearch,
      }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error('useCompare must be used inside CompareProvider');
  }
  return ctx;
}
