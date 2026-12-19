import type { ItemType, UserProgress } from '../types/models';

export type SrsRating = 'again' | 'hard' | 'good';

export function createInitialProgress(
  item_type: ItemType,
  item_id: string
): UserProgress {
  return {
    item_type,
    item_id,
    status: 'new',
    ease_factor: 2.5,
    interval_days: 0,
    next_review_at: new Date(0).toISOString(),
    wrong_count: 0,
    last_studied_at: new Date().toISOString()
  };
}

export function updateSrsProgress(
  prev: UserProgress | undefined,
  item_type: ItemType,
  item_id: string,
  rating: SrsRating
): UserProgress {
  const base = prev ?? createInitialProgress(item_type, item_id);
  const now = new Date();

  let ease = base.ease_factor || 2.5;
  let interval = base.interval_days || 0;
  let wrongCount = base.wrong_count || 0;
  let status = base.status;

  if (rating === 'again') {
    wrongCount += 1;
    interval = 0; // 당일 재복습
    ease = Math.max(1.3, ease - 0.2);
    status = 'learning';
  } else if (rating === 'hard') {
    interval = interval <= 1 ? 1 : Math.round(interval * 1.2);
    ease = Math.max(1.3, ease - 0.08);
    status = 'learning';
  } else {
    if (interval === 0) {
      interval = 1;
    } else if (interval === 1) {
      interval = 3;
    } else {
      interval = Math.round(interval * ease);
    }
    ease = Math.min(3.0, ease + 0.05);
    status = interval >= 3 ? 'mastered' : 'learning';
  }

  const nextReview = new Date(now.getTime() + interval * 24 * 60 * 60 * 1000);

  return {
    item_type,
    item_id,
    status,
    ease_factor: Number(ease.toFixed(2)),
    interval_days: interval,
    next_review_at: nextReview.toISOString(),
    wrong_count: wrongCount,
    last_studied_at: now.toISOString()
  };
}

export function isDueForReview(progress: UserProgress | undefined): boolean {
  if (!progress) return true;
  if (progress.status === 'new') return true;
  return new Date(progress.next_review_at).getTime() <= Date.now();
}
