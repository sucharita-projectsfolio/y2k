import type { RecentEdit, SavedRecipe } from '../editor/types';

const FAVORITES_KEY = 'afterflash.favorites.v1';
const RECIPES_KEY = 'afterflash.recipes.v1';
const HISTORY_KEY = 'afterflash.recentEdits.v1';

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

export function loadFavoriteIds(): string[] {
  if (typeof window === 'undefined') return [];
  return safeParse<string[]>(window.localStorage.getItem(FAVORITES_KEY), []);
}

export function saveFavoriteIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids)); } catch {}
}

export function loadSavedRecipes(): SavedRecipe[] {
  if (typeof window === 'undefined') return [];
  return safeParse<SavedRecipe[]>(window.localStorage.getItem(RECIPES_KEY), []);
}

export function saveSavedRecipes(recipes: SavedRecipe[]): void {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(RECIPES_KEY, JSON.stringify(recipes)); } catch {}
}

export function loadRecentEdits(): RecentEdit[] {
  if (typeof window === 'undefined') return [];
  return safeParse<RecentEdit[]>(window.localStorage.getItem(HISTORY_KEY), []);
}

export function saveRecentEdits(edits: RecentEdit[]): void {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(HISTORY_KEY, JSON.stringify(edits.slice(0, 24))); } catch {}
}
