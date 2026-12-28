/**
 * Utility functions for Header component
 */

import { useState, useEffect, useLayoutEffect } from 'react';

// Runs before paint on the client, so static suggestions never flash
const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export const STATIC_SUGGESTIONS_FALLBACK_TIMEOUT_MS = 2000;
export const GENERATED_QUESTIONS_TIMEOUT_MS = 65000;
export const DEFAULT_SEED_QUESTIONS_COUNT = 6;
export const MAX_SUGGESTION_PLACEHOLDERS = 6;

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
 * @param {number} staticSuggestionCount
 * @param {number} [maxToShow]
 * @returns {number}
 */
function getPlaceholderCount(staticSuggestionCount, maxToShow) {
  if (staticSuggestionCount > 0) {
    return Math.min(staticSuggestionCount, MAX_SUGGESTION_PLACEHOLDERS);
  }
  const requestedCount =
    Number(maxToShow) > 0
      ? Math.floor(Number(maxToShow))
      : DEFAULT_SEED_QUESTIONS_COUNT;
  return Math.min(requestedCount, MAX_SUGGESTION_PLACEHOLDERS);
}

/**
 * Shows the site config suggestions, picked at random, or generated seed
 * questions when the option is on. Only the server caches seed questions.
 *
 * @param {Object} searchInput - search-input entry from headerSearchBox
 * @returns {{suggestions: string[], isLoading: boolean, placeholderCount: number, hasStaticSuggestions: boolean}}
 */
export function useHeaderSearchSuggestions(searchInput = {}) {
  const { maxToShow, suggestions, enableGeneratedSeedQuestions, topics } =
    searchInput || {};

  // Scalar deps: a new array identity must not reshuffle the suggestions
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

  const hasStaticSuggestions = staticSuggestions.length > 0;
  const placeholderCount = getPlaceholderCount(
    staticSuggestions.length,
    maxToShow,
  );

  const [generatedQuestions, setGeneratedQuestions] = useState(null);
  const [isLoading, setIsLoading] = useState(
    Boolean(enableGeneratedSeedQuestions),
  );

  useIsomorphicLayoutEffect(() => {
    if (!enableGeneratedSeedQuestions) {
      setGeneratedQuestions(null);
      setIsLoading(false);
      return undefined;
    }

    setIsLoading(true);

    let isMounted = true;
    let isSettled = false;
    let timeoutId = null;
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;

    const clearTimer = () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    // Once something is shown, a later answer never changes the list
    const settle = (questions) => {
      if (!isMounted || isSettled) return;
      isSettled = true;
      clearTimer();
      if (questions.length > 0) {
        setGeneratedQuestions(questions);
      }
      setIsLoading(false);
    };

    timeoutId = setTimeout(
      () => {
        settle([]);
        if (controller) {
          controller.abort();
        }
      },
      hasStaticSuggestions
        ? STATIC_SUGGESTIONS_FALLBACK_TIMEOUT_MS
        : GENERATED_QUESTIONS_TIMEOUT_MS,
    );

    const payload = {
      topics: normalizeTopics(topics),
      count: maxToShow || DEFAULT_SEED_QUESTIONS_COUNT,
    };
    if (hasStaticSuggestions) {
      payload.wait = false;
    }

    fetch('/_rq/questions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      ...(controller ? { signal: controller.signal } : {}),
    })
      .then((res) => (res.ok ? res.json() : { questions: [] }))
      .then((data) => settle(normalizeQuestions(data?.questions)))
      .catch(() => {
        settle([]);
      });

    return () => {
      isMounted = false;
      clearTimer();
      if (controller) {
        controller.abort();
      }
    };
    // One request per popup open: re-renders, even with new array or object
    // identities, do not send another one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enableGeneratedSeedQuestions]);

  const visibleSuggestions =
    enableGeneratedSeedQuestions && generatedQuestions?.length > 0
      ? generatedQuestions
      : staticSuggestions;

  return {
    suggestions: visibleSuggestions,
    isLoading,
    placeholderCount,
    hasStaticSuggestions,
  };
}
