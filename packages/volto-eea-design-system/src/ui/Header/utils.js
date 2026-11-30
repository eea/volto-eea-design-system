/**
 * Utility functions for Header component
 */

import { useState, useEffect, useLayoutEffect } from 'react';

// Runs before paint on the client, so cached questions never flash a fallback
const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export const DEFAULT_HEADER_SEED_QUESTIONS_CACHE_MINUTES = 10;
export const HEADER_SEED_QUESTIONS_REQUEST_TIMEOUT_MS = 30000;
export const HEADER_SEED_QUESTIONS_FAILURE_COOLDOWN_MS = 30000;

/**
 * Finds the best-matching menu item for the current active path.
 * Uses longest-prefix matching with exact match preference to avoid
 * sibling collision issues where multiple items share URL prefixes.
 *
 * @param {Array} menuItems - Array of menu item objects with url/@id properties
 * @param {string} activeItem - Current active path/URL
 * @returns {Object} Object with bestMatchUrl and bestScore properties
 */
export function findBestMatchingMenuItem(menuItems, activeItem) {
  const stripSlash = (p) => (p && p !== '/' ? p.replace(/\/+$/, '') : p);
  const normalizedActiveItem = stripSlash(activeItem);
  let bestMatchUrl = null;
  let bestScore = -1;
  if (menuItems && normalizedActiveItem) {
    menuItems.forEach((item) => {
      const url = stripSlash(item.url || item['@id']);
      if (!url) return;

      let score = -1;
      if (normalizedActiveItem === url) {
        // Exact match gets highest priority
        score = url.length + 1;
      } else if ((normalizedActiveItem || '').indexOf(url + '/') === 0) {
        // Parent-child relationship: current path starts with menu item URL + '/'
        score = url.length;
      }

      if (score > bestScore) {
        bestScore = score;
        bestMatchUrl = url;
      }
    });
  }

  return { bestMatchUrl, bestScore };
}

/**
 * Determines if a menu item should be marked as active based on the best match logic.
 *
 * @param {Object} menuItem - Menu item object with url/@id properties
 * @param {string} bestMatchUrl - The URL of the best-matching menu item
 * @param {number} bestScore - The score of the best match (-1 if no match)
 * @returns {boolean} Whether this menu item should be active
 */
export function isMenuItemActive(menuItem, bestMatchUrl, bestScore) {
  if (bestScore < 0) return false;
  const itemUrl = menuItem['@id'] || menuItem.url;
  return itemUrl === bestMatchUrl;
}

// Helper functions for menuItemColumns conversion (numbers to semantic UI format)
export const numberToColumnString = (num) => {
  const numbers = [
    '',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
  ];
  return numbers[num] ? `${numbers[num]} wide column` : '';
};

export const numbersToMenuItemColumns = (numbers) => {
  // Handle both single number and array of numbers for column dimensions
  // Also handle pre-formatted strings (e.g., 'at-a-glance three wide column')
  if (!Array.isArray(numbers)) {
    // If it's already a string containing 'wide column', return it as-is
    if (typeof numbers === 'string' && numbers.includes('wide column')) {
      return numbers;
    }
    return numberToColumnString(numbers);
  }
  return numbers
    .map((num) => {
      // If array element is already a formatted string, return it as-is
      if (typeof num === 'string' && num.includes('wide column')) {
        return num;
      }
      return numberToColumnString(parseInt(num));
    })
    .filter((col) => col !== '');
};

/**
 * Finds the search-input entry of the header search box config that matches
 * the current path (its matchpath, else its path), falling back to the first
 * search-input entry.
 *
 * @param {Array} config - headerSearchBox entries
 * @param {Object} location - object with a pathname
 * @returns {Object} The matched search-input entry, or {}
 */
export const getSearchInput = (config, location) => {
  return (
    config.filter(
      (v) =>
        v.type === 'search-input' &&
        location.pathname.match(v.matchpath ? v.matchpath : v.path),
    )[0] ||
    config.filter((v) => v.type === 'search-input')[0] ||
    {}
  );
};

function getSecureRandomIndex(length) {
  if (length <= 0) return 0;
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  ) {
    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    return array[0] % length;
  }
  return Math.floor(Math.random() * length);
}

/**
 * @param {Array} arr
 * @param {number} [max] - every item is returned when not a positive number
 * @returns {Array}
 */
export function getRandomItems(arr, max) {
  if (!arr || !Array.isArray(arr) || arr.length === 0) {
    return [];
  }
  const limit =
    typeof max === 'number' && Number.isFinite(max) && max > 0
      ? Math.min(arr.length, max)
      : arr.length;
  const copy = arr.slice();
  const result = [];
  for (let i = 0; i < limit; i += 1) {
    const randIdx = getSecureRandomIndex(copy.length);
    result.push(copy.splice(randIdx, 1)[0]);
  }
  return result;
}

export function normalizeTopics(topics) {
  if (!topics) return [];
  if (Array.isArray(topics)) {
    return topics
      .map((t) =>
        (typeof t === 'string' ? t.trim() : t?.topic || t?.name || '').trim(),
      )
      .filter(Boolean);
  }
  if (typeof topics === 'string') {
    return topics
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * @param {Array} questions
 * @returns {string[]}
 */
function normalizeQuestions(questions) {
  if (!Array.isArray(questions)) return [];
  return [
    ...new Set(
      questions.filter((q) => typeof q === 'string' && Boolean(q.trim())),
    ),
  ];
}

/**
 * Includes expired entries, so callers can show them while regenerating.
 *
 * @param {string} cacheKey
 * @param {number} [cacheMinutes]
 * @returns {{questions: string[], timestamp: number, ageMs: number, isExpired: boolean}|null}
 */
export function readCachedQuestions(
  cacheKey,
  cacheMinutes = DEFAULT_HEADER_SEED_QUESTIONS_CACHE_MINUTES,
) {
  if (typeof window === 'undefined' || !cacheKey) {
    return null;
  }
  try {
    // The getter itself can throw, hence inside try
    if (!window.localStorage) return null;
    const raw = window.localStorage.getItem(cacheKey);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (
      !entry ||
      !Array.isArray(entry.questions) ||
      entry.questions.length === 0
    ) {
      return null;
    }
    const questions = normalizeQuestions(entry.questions);
    if (questions.length === 0) return null;

    const maxAgeMs =
      (Number(cacheMinutes) > 0
        ? Number(cacheMinutes)
        : DEFAULT_HEADER_SEED_QUESTIONS_CACHE_MINUTES) *
      60 *
      1000;
    const timestamp = Number(entry.timestamp) || 0;
    const ageMs = Math.max(0, Date.now() - timestamp);

    return {
      questions,
      timestamp,
      ageMs,
      isExpired: ageMs >= maxAgeMs,
    };
  } catch {
    return null;
  }
}

export function loadCachedQuestions(
  cacheKey,
  cacheMinutes = DEFAULT_HEADER_SEED_QUESTIONS_CACHE_MINUTES,
) {
  const entry = readCachedQuestions(cacheKey, cacheMinutes);
  return entry && !entry.isExpired ? entry.questions : null;
}

export function saveCachedQuestions(cacheKey, questions) {
  if (!cacheKey || !Array.isArray(questions)) {
    return;
  }
  const unique = normalizeQuestions(questions);
  if (unique.length === 0) return;

  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const entry = {
      timestamp: Date.now(),
      questions: unique,
    };
    window.localStorage.setItem(cacheKey, JSON.stringify(entry));
  } catch {
    // Ignore quota or security errors
  }
}

/**
 * @param {Object} [searchInput]
 * @returns {string}
 */
export function getHeaderSeedQuestionsCacheKey(searchInput = {}) {
  return `eea_header_search_seed_questions_${searchInput?.path || 'default'}`;
}

/*
 * Generation lives outside React so it survives the popup closing and dedupes
 * concurrent requests for the same cache key. Client-only state.
 */

/** @type {Map<string, Promise<string[]|null>>} */
const inFlightRequests = new Map();
/** @type {Map<string, Set<Function>>} */
const listeners = new Map();
/** @type {Map<string, number>} */
const failedAt = new Map();
/** @type {Set<ReturnType<typeof setTimeout>>} */
const timers = new Set();
/** @type {Set<Function>} */
const storageListeners = new Set();
let epoch = 0;

/** Test helper: also stops timers and invalidates settling requests. */
export function resetHeaderSeedQuestionsStore() {
  timers.forEach((id) => clearTimeout(id));
  timers.clear();
  if (typeof window !== 'undefined') {
    storageListeners.forEach((handler) => {
      window.removeEventListener('storage', handler);
    });
  }
  storageListeners.clear();
  inFlightRequests.clear();
  listeners.clear();
  failedAt.clear();
  epoch += 1;
}

function notify(cacheKey) {
  const set = listeners.get(cacheKey);
  if (set) {
    set.forEach((listener) => listener());
  }
}

/**
 * @param {string} cacheKey
 * @param {Function} listener
 * @returns {Function} unsubscribe
 */
export function subscribeHeaderSeedQuestions(cacheKey, listener) {
  if (!cacheKey || typeof listener !== 'function') {
    return () => {};
  }
  let set = listeners.get(cacheKey);
  if (!set) {
    set = new Set();
    listeners.set(cacheKey, set);
  }
  set.add(listener);

  let onStorage;
  if (typeof window !== 'undefined' && window.addEventListener) {
    onStorage = (event) => {
      if (event.key === cacheKey) listener();
    };
    window.addEventListener('storage', onStorage);
    storageListeners.add(onStorage);
  }

  return () => {
    set.delete(listener);
    if (set.size === 0 && listeners.get(cacheKey) === set) {
      listeners.delete(cacheKey);
    }
    if (onStorage && typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
      storageListeners.delete(onStorage);
    }
  };
}

/**
 * Resolves with the questions (fresh from cache, or generated), or `null` on
 * cooldown or failure. An in-flight promise is returned as-is. Never aborted by
 * a caller.
 *
 * @param {Object} searchInput
 * @returns {Promise<string[]|null>}
 */
export function prefetchHeaderSeedQuestions(searchInput = {}) {
  if (
    typeof window === 'undefined' ||
    !searchInput?.enableGeneratedSeedQuestions
  ) {
    return Promise.resolve(null);
  }

  const cacheKey = getHeaderSeedQuestionsCacheKey(searchInput);
  const { maxToShow, topics, seedQuestionsCacheMinutes } = searchInput;

  const entry = readCachedQuestions(cacheKey, seedQuestionsCacheMinutes);
  if (entry && !entry.isExpired) {
    return Promise.resolve(entry.questions);
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const lastFailure = failedAt.get(cacheKey);
  if (
    lastFailure &&
    Date.now() - lastFailure < HEADER_SEED_QUESTIONS_FAILURE_COOLDOWN_MS
  ) {
    return Promise.resolve(null);
  }

  const requestEpoch = epoch;
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timeoutId = null;
  if (controller) {
    timeoutId = setTimeout(
      () => controller.abort(),
      HEADER_SEED_QUESTIONS_REQUEST_TIMEOUT_MS,
    );
    timers.add(timeoutId);
  }

  const request = fetch('/_rq/questions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      topics: normalizeTopics(topics),
      count: maxToShow || 6,
    }),
    ...(controller ? { signal: controller.signal } : {}),
  })
    .then((res) => (res.ok ? res.json() : { questions: [] }))
    .then((data) => {
      if (requestEpoch !== epoch) return null;
      const questions = normalizeQuestions(data?.questions);
      if (questions.length > 0) {
        failedAt.delete(cacheKey);
        saveCachedQuestions(cacheKey, questions);
        return questions;
      }
      failedAt.set(cacheKey, Date.now());
      return null;
    })
    .catch(() => {
      if (requestEpoch !== epoch) return null;
      failedAt.set(cacheKey, Date.now());
      return null;
    })
    .then((questions) => {
      if (requestEpoch !== epoch) return questions;
      if (timeoutId) {
        clearTimeout(timeoutId);
        timers.delete(timeoutId);
      }
      inFlightRequests.delete(cacheKey);
      if (questions && questions.length > 0) {
        notify(cacheKey);
      }
      return questions;
    });

  inFlightRequests.set(cacheKey, request);
  return request;
}

/**
 * Shows cached questions (fresh or expired) or static suggestions, and fills
 * the cache in the background. The generated list replaces what is on screen
 * only when there is nothing else to show.
 *
 * @param {Object} searchInput - search-input entry from headerSearchBox
 * @returns {{suggestions: Array}}
 */
export function useHeaderSearchSuggestions(searchInput = {}) {
  const {
    maxToShow,
    suggestions,
    enableGeneratedSeedQuestions,
    topics,
    seedQuestionsCacheMinutes,
  } = searchInput || {};

  const cacheKey = getHeaderSeedQuestionsCacheKey(searchInput);

  // Scalar deps: a new array identity must not restart the request or reshuffle
  const topicsKey = normalizeTopics(topics).join('\n');
  const suggestionsKey = Array.isArray(suggestions)
    ? suggestions.join('\n')
    : '';

  // Deterministic first render, randomised right after mount
  const [staticSuggestions, setStaticSuggestions] = useState(() => {
    const list = Array.isArray(suggestions) ? suggestions : [];
    const limit =
      typeof maxToShow === 'number' && maxToShow > 0 ? maxToShow : list.length;
    return list.slice(0, limit);
  });

  useIsomorphicLayoutEffect(() => {
    setStaticSuggestions(getRandomItems(suggestions, maxToShow));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestionsKey, maxToShow]);

  const hasStaticFallback = staticSuggestions.length > 0;

  // Reading storage during render would break hydration
  const [generatedQuestions, setGeneratedQuestions] = useState(null);

  useIsomorphicLayoutEffect(() => {
    if (!enableGeneratedSeedQuestions) {
      setGeneratedQuestions(null);
      return undefined;
    }

    let isMounted = true;

    // Expired entries are shown too, while regeneration runs in the background
    const entry = readCachedQuestions(cacheKey, seedQuestionsCacheMinutes);
    setGeneratedQuestions(entry ? entry.questions : null);

    if (entry && !entry.isExpired) {
      return undefined;
    }

    // Generated questions may replace what is on screen only when there is
    // nothing else to show, and only once, so the list never changes under the
    // user's cursor afterwards
    let allowReplace = !hasStaticFallback && !entry;
    const canReplace = () => allowReplace;

    const unsubscribe = subscribeHeaderSeedQuestions(cacheKey, () => {
      if (!isMounted || !canReplace()) return;
      const cached = readCachedQuestions(cacheKey, seedQuestionsCacheMinutes);
      if (!cached?.questions?.length) return;
      allowReplace = false;
      setGeneratedQuestions(cached.questions);
    });

    prefetchHeaderSeedQuestions(searchInput).then((questions) => {
      if (isMounted && canReplace() && questions?.length > 0) {
        allowReplace = false;
        setGeneratedQuestions(questions);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    enableGeneratedSeedQuestions,
    cacheKey,
    seedQuestionsCacheMinutes,
    maxToShow,
    topicsKey,
    hasStaticFallback,
  ]);

  const visibleSuggestions =
    enableGeneratedSeedQuestions && generatedQuestions?.length > 0
      ? generatedQuestions
      : staticSuggestions;

  return { suggestions: visibleSuggestions };
}
