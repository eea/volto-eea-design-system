/**
 * Tests for Header utility functions
 */

import {
  findBestMatchingMenuItem,
  isMenuItemActive,
  numberToColumnString,
  numbersToMenuItemColumns,
  getRandomItems,
  normalizeTopics,
  readCachedQuestions,
  loadCachedQuestions,
  saveCachedQuestions,
  prefetchHeaderSeedQuestions,
  resetHeaderSeedQuestionsStore,
  subscribeHeaderSeedQuestions,
  HEADER_SEED_QUESTIONS_FAILURE_COOLDOWN_MS,
  DEFAULT_HEADER_SEED_QUESTIONS_CACHE_MINUTES,
} from './utils';

describe('Header utils', () => {
  describe('findBestMatchingMenuItem', () => {
    test('finds exact match over prefix match', () => {
      const menuItems = [
        { url: '/topics', items: [] },
        { url: '/topics/climate', items: [] },
      ];

      const result = findBestMatchingMenuItem(menuItems, '/topics/climate');
      expect(result.bestMatchUrl).toBe('/topics/climate');
      expect(result.bestScore).toBe('/topics/climate'.length + 1);
    });

    test('finds parent match when no exact match', () => {
      const menuItems = [
        { url: '/topics', items: [] },
        { url: '/countries', items: [] },
      ];

      const result = findBestMatchingMenuItem(
        menuItems,
        '/topics/climate/overview',
      );
      expect(result.bestMatchUrl).toBe('/topics');
      expect(result.bestScore).toBe('/topics'.length);
    });

    test('handles @id property', () => {
      const menuItems = [{ '@id': '/topics', url: '/topics', items: [] }];

      const result = findBestMatchingMenuItem(menuItems, '/topics');
      expect(result.bestMatchUrl).toBe('/topics');
    });

    test('returns null for no match', () => {
      const menuItems = [{ url: '/topics', items: [] }];

      const result = findBestMatchingMenuItem(
        menuItems,
        '/completely-different',
      );
      expect(result.bestMatchUrl).toBe(null);
      expect(result.bestScore).toBe(-1);
    });

    test('handles menu items with empty/null urls', () => {
      const menuItems = [
        { url: '', items: [] },
        { url: null, items: [] },
        { '@id': null, url: undefined, items: [] },
        { url: '/valid', items: [] },
      ];

      const result = findBestMatchingMenuItem(menuItems, '/valid');
      expect(result.bestMatchUrl).toBe('/valid');
      expect(result.bestScore).toBe('/valid'.length + 1);
    });

    test('handles empty menuItems array', () => {
      const result = findBestMatchingMenuItem([], '/test');
      expect(result.bestMatchUrl).toBe(null);
      expect(result.bestScore).toBe(-1);
    });

    test('handles null/undefined menuItems', () => {
      const result1 = findBestMatchingMenuItem(null, '/test');
      expect(result1.bestMatchUrl).toBe(null);
      expect(result1.bestScore).toBe(-1);

      const result2 = findBestMatchingMenuItem(undefined, '/test');
      expect(result2.bestMatchUrl).toBe(null);
      expect(result2.bestScore).toBe(-1);
    });

    test('handles empty/null activeItem', () => {
      const menuItems = [{ url: '/topics', items: [] }];

      const result1 = findBestMatchingMenuItem(menuItems, '');
      expect(result1.bestMatchUrl).toBe(null);
      expect(result1.bestScore).toBe(-1);

      const result2 = findBestMatchingMenuItem(menuItems, null);
      expect(result2.bestMatchUrl).toBe(null);
      expect(result2.bestScore).toBe(-1);

      const result3 = findBestMatchingMenuItem(menuItems, undefined);
      expect(result3.bestMatchUrl).toBe(null);
      expect(result3.bestScore).toBe(-1);
    });

    test('handles trailing slashes in URLs correctly', () => {
      const menuItems = [
        { url: '/topics/', items: [] },
        { url: '/topics/climate/', items: [] },
      ];

      // Active item with trailing slash should match menu item without
      const result1 = findBestMatchingMenuItem(menuItems, '/topics/');
      expect(result1.bestMatchUrl).toBe('/topics');

      // Active item without trailing slash should match menu item with
      const result2 = findBestMatchingMenuItem(menuItems, '/topics/climate');
      expect(result2.bestMatchUrl).toBe('/topics/climate');

      // Exact match with both having trailing slashes
      const result3 = findBestMatchingMenuItem(menuItems, '/topics/climate/');
      expect(result3.bestMatchUrl).toBe('/topics/climate');
    });

    test('handles multiple trailing slashes', () => {
      const menuItems = [{ url: '/topics///', items: [] }];

      const result = findBestMatchingMenuItem(menuItems, '/topics');
      expect(result.bestMatchUrl).toBe('/topics');
      expect(result.bestScore).toBe('/topics'.length + 1);
    });

    test('prevents sibling collision with similar URLs', () => {
      // This is the key test for the megamenu fix
      const menuItems = [
        { url: '/topics', items: [] },
        { url: '/topics-archive', items: [] },
        { url: '/topics/climate', items: [] },
      ];

      // Should match /topics/climate (most specific parent), not /topics-archive
      const result1 = findBestMatchingMenuItem(
        menuItems,
        '/topics/climate/overview',
      );
      expect(result1.bestMatchUrl).toBe('/topics/climate');

      // Should match /topics-archive exactly, not /topics
      const result2 = findBestMatchingMenuItem(menuItems, '/topics-archive');
      expect(result2.bestMatchUrl).toBe('/topics-archive');

      // Should match /topics-archive when on /topics-archive/page (parent-child relationship)
      const result3 = findBestMatchingMenuItem(
        menuItems,
        '/topics-archive/page',
      );
      expect(result3.bestMatchUrl).toBe('/topics-archive');
    });

    test('root path ("/") handling', () => {
      const menuItems = [
        { url: '/', items: [] },
        { url: '/topics', items: [] },
      ];

      const result1 = findBestMatchingMenuItem(menuItems, '/');
      expect(result1.bestMatchUrl).toBe('/');

      // Root should not match other paths
      const result2 = findBestMatchingMenuItem(menuItems, '/topics');
      expect(result2.bestMatchUrl).toBe('/topics');
      expect(result2.bestScore).toBe('/topics'.length + 1);
    });
  });

  describe('isMenuItemActive', () => {
    test('returns true when item matches best match', () => {
      const menuItem = { url: '/topics/climate', items: [] };
      const result = isMenuItemActive(menuItem, '/topics/climate', 10);
      expect(result).toBe(true);
    });

    test('returns false when item does not match best match', () => {
      const menuItem = { url: '/topics', items: [] };
      const result = isMenuItemActive(menuItem, '/topics/climate', 10);
      expect(result).toBe(false);
    });

    test('returns false when no valid match (score < 0)', () => {
      const menuItem = { url: '/topics', items: [] };
      const result = isMenuItemActive(menuItem, null, -1);
      expect(result).toBe(false);
    });

    test('handles @id property', () => {
      const menuItem = { '@id': '/topics', url: '/topics', items: [] };
      const result = isMenuItemActive(menuItem, '/topics', 10);
      expect(result).toBe(true);
    });
  });

  describe('numberToColumnString', () => {
    test('converts number 1 to "one wide column"', () => {
      expect(numberToColumnString(1)).toBe('one wide column');
    });

    test('converts number 2 to "two wide column"', () => {
      expect(numberToColumnString(2)).toBe('two wide column');
    });

    test('converts number 3 to "three wide column"', () => {
      expect(numberToColumnString(3)).toBe('three wide column');
    });

    test('converts number 4 to "four wide column"', () => {
      expect(numberToColumnString(4)).toBe('four wide column');
    });

    test('converts number 5 to "five wide column"', () => {
      expect(numberToColumnString(5)).toBe('five wide column');
    });

    test('converts number 6 to "six wide column"', () => {
      expect(numberToColumnString(6)).toBe('six wide column');
    });

    test('converts number 7 to "seven wide column"', () => {
      expect(numberToColumnString(7)).toBe('seven wide column');
    });

    test('converts number 8 to "eight wide column"', () => {
      expect(numberToColumnString(8)).toBe('eight wide column');
    });

    test('converts number 9 to "nine wide column"', () => {
      expect(numberToColumnString(9)).toBe('nine wide column');
    });

    test('returns empty string for number 0', () => {
      expect(numberToColumnString(0)).toBe('');
    });

    test('returns empty string for numbers > 9', () => {
      expect(numberToColumnString(10)).toBe('');
      expect(numberToColumnString(100)).toBe('');
    });

    test('returns empty string for negative numbers', () => {
      expect(numberToColumnString(-1)).toBe('');
    });
  });

  describe('numbersToMenuItemColumns', () => {
    test('converts array of numbers to column strings', () => {
      const result = numbersToMenuItemColumns([1, 2, 3]);
      expect(result).toEqual([
        'one wide column',
        'two wide column',
        'three wide column',
      ]);
    });

    test('filters out invalid numbers (0, negative, > 9)', () => {
      const result = numbersToMenuItemColumns([0, 1, 2, 10, -1, 3]);
      expect(result).toEqual([
        'one wide column',
        'two wide column',
        'three wide column',
      ]);
    });

    test('handles string numbers by parsing them', () => {
      const result = numbersToMenuItemColumns(['1', '2', '3']);
      expect(result).toEqual([
        'one wide column',
        'two wide column',
        'three wide column',
      ]);
    });

    test('handles empty array', () => {
      const result = numbersToMenuItemColumns([]);
      expect(result).toEqual([]);
    });

    test('handles array with all invalid numbers', () => {
      const result = numbersToMenuItemColumns([0, 10, -1, 100]);
      expect(result).toEqual([]);
    });

    test('handles single number input (non-array)', () => {
      expect(numbersToMenuItemColumns(3)).toBe('three wide column');
      expect(numbersToMenuItemColumns(5)).toBe('five wide column');
      expect(numbersToMenuItemColumns(0)).toBe('');
      expect(numbersToMenuItemColumns(10)).toBe('');
    });

    test('handles pre-formatted string input', () => {
      const result = numbersToMenuItemColumns('at-a-glance three wide column');
      expect(result).toBe('at-a-glance three wide column');
    });

    test('handles array with pre-formatted strings', () => {
      const result = numbersToMenuItemColumns([
        'custom one wide column',
        2,
        'another three wide column',
      ]);
      expect(result).toEqual([
        'custom one wide column',
        'two wide column',
        'another three wide column',
      ]);
    });

    test('handles mixed array with numbers, strings, and pre-formatted strings', () => {
      const result = numbersToMenuItemColumns([
        1,
        'special four wide column',
        '3',
        0,
        'another five wide column',
      ]);
      expect(result).toEqual([
        'one wide column',
        'special four wide column',
        'three wide column',
        'another five wide column',
      ]);
    });
  });

  describe('getRandomItems', () => {
    test('returns empty array when input is empty or null', () => {
      expect(getRandomItems(null, 5)).toEqual([]);
      expect(getRandomItems([], 5)).toEqual([]);
    });

    test('returns at most max items', () => {
      const items = ['a', 'b', 'c', 'd', 'e'];
      const result = getRandomItems(items, 3);
      expect(result).toHaveLength(3);
    });

    test('returns every item when max is not a positive number', () => {
      const items = ['a', 'b', 'c'];
      expect(getRandomItems(items)).toHaveLength(3);
      expect(getRandomItems(items, 0)).toHaveLength(3);
      expect(getRandomItems(items, undefined)).toHaveLength(3);
    });

    test('does not mutate the input array', () => {
      const items = ['a', 'b', 'c'];
      getRandomItems(items, 2);
      expect(items).toEqual(['a', 'b', 'c']);
    });
  });

  describe('normalizeTopics', () => {
    test('normalizes array of strings', () => {
      expect(normalizeTopics(['Topic A', ' Topic B '])).toEqual([
        'Topic A',
        'Topic B',
      ]);
    });

    test('normalizes array of topic objects', () => {
      expect(
        normalizeTopics([{ topic: 'Climate' }, { name: 'Water' }]),
      ).toEqual(['Climate', 'Water']);
    });

    test('normalizes newline-separated string', () => {
      expect(normalizeTopics('Topic 1\n\nTopic 2\n')).toEqual([
        'Topic 1',
        'Topic 2',
      ]);
    });

    test('returns empty array for empty inputs', () => {
      expect(normalizeTopics(null)).toEqual([]);
      expect(normalizeTopics('')).toEqual([]);
    });
  });

  describe('loadCachedQuestions and saveCachedQuestions', () => {
    let mockStorage = {};

    beforeEach(() => {
      mockStorage = {};
      Object.defineProperty(window, 'localStorage', {
        value: {
          getItem: jest.fn((key) => mockStorage[key] || null),
          setItem: jest.fn((key, val) => {
            mockStorage[key] = val;
          }),
          removeItem: jest.fn((key) => {
            delete mockStorage[key];
          }),
        },
        writable: true,
      });
    });

    test('saves and loads questions within default cache minutes', () => {
      expect(DEFAULT_HEADER_SEED_QUESTIONS_CACHE_MINUTES).toBe(10);
      const questions = ['Q1?', 'Q2?'];
      saveCachedQuestions('header-cache-key', questions);

      const loaded = loadCachedQuestions('header-cache-key');
      expect(loaded).toEqual(questions);
    });

    test('returns null when cached questions expired based on cacheMinutes', () => {
      mockStorage['expired-header-key'] = JSON.stringify({
        timestamp: Date.now() - 11 * 60 * 1000,
        questions: ['Old Q'],
      });

      expect(loadCachedQuestions('expired-header-key')).toBeNull();
    });

    test('returns null when cache entry is invalid JSON or empty array', () => {
      mockStorage['corrupt-key'] = 'not-json';
      expect(loadCachedQuestions('corrupt-key')).toBeNull();

      mockStorage['empty-questions'] = JSON.stringify({ questions: [] });
      expect(loadCachedQuestions('empty-questions')).toBeNull();
    });

    test('dedupes questions when saving', () => {
      saveCachedQuestions('dedupe-key', ['Q1?', 'Q1?', 'Q2?']);
      expect(loadCachedQuestions('dedupe-key')).toEqual(['Q1?', 'Q2?']);
    });
  });

  describe('readCachedQuestions', () => {
    let mockStorage = {};

    beforeEach(() => {
      mockStorage = {};
      Object.defineProperty(window, 'localStorage', {
        value: {
          getItem: jest.fn((key) => mockStorage[key] || null),
          setItem: jest.fn((key, val) => {
            mockStorage[key] = val;
          }),
          removeItem: jest.fn((key) => {
            delete mockStorage[key];
          }),
        },
        writable: true,
      });
    });

    test('returns null when there is no entry', () => {
      expect(readCachedQuestions('missing-key')).toBeNull();
    });

    test('reports a fresh entry as not expired', () => {
      saveCachedQuestions('fresh-key', ['Q1?']);
      const entry = readCachedQuestions('fresh-key');
      expect(entry.questions).toEqual(['Q1?']);
      expect(entry.isExpired).toBe(false);
      expect(entry.ageMs).toBeGreaterThanOrEqual(0);
    });

    test('returns expired entries instead of discarding them', () => {
      mockStorage['stale-key'] = JSON.stringify({
        timestamp: Date.now() - 120 * 60 * 1000,
        questions: ['Stale Q?'],
      });

      const entry = readCachedQuestions('stale-key', 60);
      expect(entry.questions).toEqual(['Stale Q?']);
      expect(entry.isExpired).toBe(true);
    });

    test('treats the TTL boundary as expired', () => {
      const timestamp = Date.now() - 60 * 60 * 1000;
      mockStorage['boundary-key'] = JSON.stringify({
        timestamp,
        questions: ['Boundary Q?'],
      });

      expect(readCachedQuestions('boundary-key', 60).isExpired).toBe(true);
    });

    test('returns null when localStorage throws', () => {
      const previous = Object.getOwnPropertyDescriptor(window, 'localStorage');
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('storage disabled');
        },
        configurable: true,
      });

      expect(readCachedQuestions('throwing-key')).toBeNull();

      Object.defineProperty(window, 'localStorage', previous);
    });

    test('drops non-string and empty questions on read', () => {
      mockStorage['dirty-key'] = JSON.stringify({
        timestamp: Date.now(),
        questions: ['Q1?', '', null, 42, 'Q1?'],
      });
      expect(readCachedQuestions('dirty-key').questions).toEqual(['Q1?']);
    });
  });

  describe('prefetchHeaderSeedQuestions', () => {
    let mockStorage = {};
    let originalFetch;

    const searchInput = {
      path: '/search',
      enableGeneratedSeedQuestions: true,
      topics: ['Water'],
      maxToShow: 2,
    };
    const cacheKey = 'eea_header_search_seed_questions_/search';

    const seedCache = (questions, ageMinutes = 0) => {
      mockStorage[cacheKey] = JSON.stringify({
        timestamp: Date.now() - ageMinutes * 60 * 1000,
        questions,
      });
    };

    const cachedQuestions = () => {
      const raw = mockStorage[cacheKey];
      return raw ? JSON.parse(raw).questions : null;
    };

    beforeEach(() => {
      mockStorage = {};
      originalFetch = global.fetch;
      resetHeaderSeedQuestionsStore();
      Object.defineProperty(window, 'localStorage', {
        value: {
          getItem: jest.fn((key) => mockStorage[key] || null),
          setItem: jest.fn((key, val) => {
            mockStorage[key] = val;
          }),
          removeItem: jest.fn((key) => {
            delete mockStorage[key];
          }),
        },
        writable: true,
      });
    });

    afterEach(() => {
      global.fetch = originalFetch;
      resetHeaderSeedQuestionsStore();
    });

    test('returns cached questions without fetching when fresh', async () => {
      seedCache(['Cached Q?']);
      global.fetch = jest.fn();

      await expect(prefetchHeaderSeedQuestions(searchInput)).resolves.toEqual([
        'Cached Q?',
      ]);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('fetches and caches for a missing entry', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ questions: ['Q1?', 'Q1?', 'Q2?'] }),
      });

      await expect(prefetchHeaderSeedQuestions(searchInput)).resolves.toEqual([
        'Q1?',
        'Q2?',
      ]);
      expect(global.fetch).toHaveBeenCalledWith(
        '/_rq/questions',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ topics: ['Water'], count: 2 }),
        }),
      );
      expect(cachedQuestions()).toEqual(['Q1?', 'Q2?']);
    });

    test('dedupes concurrent requests', async () => {
      let resolveFetch;
      global.fetch = jest.fn(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          }),
      );

      const first = prefetchHeaderSeedQuestions(searchInput);
      const second = prefetchHeaderSeedQuestions(searchInput);

      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(first).toBe(second);

      resolveFetch({
        ok: true,
        json: () => Promise.resolve({ questions: ['Q1?'] }),
      });
      await expect(first).resolves.toEqual(['Q1?']);
    });

    test('keeps expired questions and does not write on failure', async () => {
      seedCache(['Expired Q?'], 120);
      global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

      await expect(
        prefetchHeaderSeedQuestions({
          ...searchInput,
          seedQuestionsCacheMinutes: 60,
        }),
      ).resolves.toBeNull();
      expect(cachedQuestions()).toEqual(['Expired Q?']);
    });

    test('treats a non-OK response as a failure', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ questions: ['Ignored'] }),
      });

      await expect(
        prefetchHeaderSeedQuestions(searchInput),
      ).resolves.toBeNull();
      expect(cachedQuestions()).toBeNull();
    });

    test('treats an empty response as a failure', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ questions: [] }),
      });

      await expect(
        prefetchHeaderSeedQuestions(searchInput),
      ).resolves.toBeNull();
      expect(cachedQuestions()).toBeNull();
    });

    test('skips the request during the failure cooldown', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

      await prefetchHeaderSeedQuestions(searchInput);
      expect(global.fetch).toHaveBeenCalledTimes(1);

      await prefetchHeaderSeedQuestions(searchInput);
      expect(global.fetch).toHaveBeenCalledTimes(1);

      const realNow = Date.now();
      jest
        .spyOn(Date, 'now')
        .mockReturnValue(
          realNow + HEADER_SEED_QUESTIONS_FAILURE_COOLDOWN_MS + 1,
        );

      await prefetchHeaderSeedQuestions(searchInput);
      expect(global.fetch).toHaveBeenCalledTimes(2);

      Date.now.mockRestore();
    });

    test('never aborts the request on behalf of a caller', async () => {
      let resolveFetch;
      global.fetch = jest.fn(
        (url, options) =>
          new Promise((resolve) => {
            expect(options.signal).toBeDefined();
            resolveFetch = resolve;
          }),
      );

      const promise = prefetchHeaderSeedQuestions(searchInput);
      const signal = global.fetch.mock.calls[0][1].signal;

      resolveFetch({
        ok: true,
        json: () => Promise.resolve({ questions: ['Q1?'] }),
      });
      await promise;

      expect(signal.aborted).toBe(false);
    });

    test('notifies subscribers only on success', async () => {
      const listener = jest.fn();
      const unsubscribe = subscribeHeaderSeedQuestions(cacheKey, listener);

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ questions: ['Q1?'] }),
      });
      await prefetchHeaderSeedQuestions(searchInput);
      expect(listener).toHaveBeenCalledTimes(1);
      unsubscribe();

      resetHeaderSeedQuestionsStore();
      delete mockStorage[cacheKey];
      const failingListener = jest.fn();
      const unsubscribeFailing = subscribeHeaderSeedQuestions(
        cacheKey,
        failingListener,
      );

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ questions: [] }),
      });
      await prefetchHeaderSeedQuestions(searchInput);
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(failingListener).not.toHaveBeenCalled();

      unsubscribeFailing();
    });

    test('ignores a request that settles after the store is reset', async () => {
      const listener = jest.fn();
      subscribeHeaderSeedQuestions(cacheKey, listener);

      let resolveFetch;
      global.fetch = jest.fn(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          }),
      );

      const pending = prefetchHeaderSeedQuestions(searchInput);
      resetHeaderSeedQuestionsStore();

      resolveFetch({
        ok: true,
        json: () => Promise.resolve({ questions: ['Q1?'] }),
      });
      await pending;

      expect(listener).not.toHaveBeenCalled();
      expect(cachedQuestions()).toBeNull();
    });

    test('does nothing when the feature is disabled', async () => {
      global.fetch = jest.fn();

      await expect(
        prefetchHeaderSeedQuestions({ path: '/search' }),
      ).resolves.toBeNull();
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });
});
