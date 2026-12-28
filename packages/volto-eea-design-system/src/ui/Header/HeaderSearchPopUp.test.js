import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { createMemoryHistory } from 'history';
import { Router } from 'react-router-dom';
import { Provider } from 'react-redux';
import HeaderSearchPopUp from './HeaderSearchPopUp';
import {
  STATIC_SUGGESTIONS_FALLBACK_TIMEOUT_MS,
  GENERATED_QUESTIONS_TIMEOUT_MS,
  MAX_SUGGESTION_PLACEHOLDERS,
} from './utils';
import '@testing-library/jest-dom';
import searchLineIcon from '@eeacms/volto-eea-design-system/../theme/themes/eea/assets/images/Header/search-line.svg';
import aiSearchIcon from '@eeacms/volto-eea-design-system/../theme/themes/eea/assets/images/Header/ai-search.svg';

// Volto 19.5 test setup stubs localStorage (vi.stubGlobal), so localStorage
// cannot drive the AI summary state in tests. Control the hook instead.
const aiSummaryState = vi.hoisted(() => ({ enabled: true }));

vi.mock('./useAISummaryToggle', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useAISummaryToggle: () => [aiSummaryState.enabled, () => {}],
  };
});

beforeEach(() => {
  aiSummaryState.enabled = true;
});

const mockState = {
  reduxAsyncConnect: {
    headerSettings: {
      useAISearchIcon: false,
    },
  },
};

const mockStore = {
  getState: () => mockState,
  subscribe: () => () => {},
  dispatch: () => {},
};

describe('HeaderSearchPopUp', () => {
  let history;
  const mockOnClose = vi.fn();
  const sampleHeaderSearchBox = [
    {
      type: 'search-input',
      path: '/search',
      placeholder: 'Search',
      suggestionsTitle: 'Suggestions Title',
      suggestions: ['suggestion 1', 'suggestion 2', 'suggestion 3'],
      maxToShow: 3,
    },
    {
      type: 'button-link',
      title: 'Advanced Search',
      url: '/advanced-search',
    },
  ];

  const sampleHeaderSearchBoxWithMatchpath = [
    {
      type: 'search-input',
      matchpath: '/search',
      placeholder: 'Search',
      suggestionsTitle: 'Suggestions Title',
      suggestions: ['suggestion 1', 'suggestion 2', 'suggestion 3'],
      maxToShow: 3,
    },
  ];

  beforeEach(() => {
    history = createMemoryHistory();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should render HeaderSearchPopUp', () => {
    render(
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={sampleHeaderSearchBox}
            onClose={mockOnClose}
            triggerRefs={[]}
          />
        </Router>
      </Provider>,
    );
    expect(screen.getByPlaceholderText('Search')).toBeInTheDocument();
  });

  it('should update search text on change', () => {
    render(
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={sampleHeaderSearchBox}
            onClose={mockOnClose}
            triggerRefs={[]}
          />
        </Router>
      </Provider>,
    );
    const input = screen.getByPlaceholderText('Search');
    fireEvent.change(input, { target: { value: 'New text' } });
    expect(input.value).toBe('New text');
  });

  it('should submit the form with search text', () => {
    window.searchContext = { resetSearch: vi.fn() };

    const { container } = render(
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={sampleHeaderSearchBox}
            onClose={mockOnClose}
            triggerRefs={[]}
          />
        </Router>
      </Provider>,
    );
    const input = screen.getByPlaceholderText('Search');
    fireEvent.change(input, { target: { value: 'Search text' } });
    fireEvent.submit(container.querySelector('form'));
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
    expect(history.location.pathname).toBe('/search');
  });

  const submitText = (headerSearchBox, text) => {
    const searchInputRef = React.createRef();
    const { container } = render(
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={headerSearchBox}
            onClose={mockOnClose}
            searchInputRef={searchInputRef}
            triggerRefs={[]}
          />
        </Router>
      </Provider>,
    );
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: text },
    });
    fireEvent.submit(container.querySelector('form'));
  };

  it('should submit the search text as q by default', () => {
    submitText(sampleHeaderSearchBox, 'plenary');
    expect(history.location.pathname).toBe('/search');
    expect(history.location.search).toBe('?q=plenary');
  });

  it('should submit the search text as the entry queryParam', () => {
    submitText(
      [
        {
          type: 'search-input',
          path: '/en/epanet/site-search',
          queryParam: 'SearchableText',
          placeholder: 'Search',
        },
      ],
      'plenary',
    );
    expect(history.location.pathname).toBe('/en/epanet/site-search');
    expect(history.location.search).toBe('?SearchableText=plenary');
  });

  it('should navigate to the suggestion when a suggestion is clicked', () => {
    window.searchContext = { resetSearch: vi.fn() };

    render(
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={sampleHeaderSearchBoxWithMatchpath}
            onClose={mockOnClose}
          />
        </Router>
      </Provider>,
    );
    fireEvent.click(screen.getByText('suggestion 1'));
    expect(history.location.pathname).toBe('/');
    expect(history.location.search).toBe('?q=suggestion%201');
  });

  it('should handle keydown events on search action button', () => {
    const { container } = render(
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={sampleHeaderSearchBox}
            onClose={mockOnClose}
            triggerRefs={[]}
          />
        </Router>
      </Provider>,
    );

    const searchActionButton = container.querySelector(
      'button[aria-label="Submit search"]',
    );
    expect(searchActionButton).toBeInTheDocument();

    fireEvent.keyDown(searchActionButton, { key: 'Enter', code: 'Enter' });
    fireEvent.keyDown(searchActionButton, { key: 'Tab', code: 'Tab' });
  });

  it('should handle search without searchContext', () => {
    delete window.searchContext;

    const { container } = render(
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={sampleHeaderSearchBox}
            onClose={mockOnClose}
            triggerRefs={[]}
          />
        </Router>
      </Provider>,
    );

    const input = screen.getByPlaceholderText('Search');
    fireEvent.change(input, { target: { value: 'Test search' } });
    fireEvent.submit(container.querySelector('form'));

    expect(history.location.pathname).toBe('/search');
  });

  it('should handle suggestion click without searchContext', () => {
    delete window.searchContext;

    render(
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={sampleHeaderSearchBox}
            onClose={mockOnClose}
          />
        </Router>
      </Provider>,
    );

    fireEvent.click(screen.getByText('suggestion 1'));
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('should render without search suggestions', () => {
    const headerSearchBoxNoSuggestions = [
      {
        type: 'search-input',
        path: '/search',
        placeholder: 'Search',
      },
      {
        type: 'button-link',
        title: 'Advanced Search',
        url: '/advanced-search',
      },
    ];

    render(
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={headerSearchBoxNoSuggestions}
            onClose={mockOnClose}
            triggerRefs={[]}
          />
        </Router>
      </Provider>,
    );

    expect(screen.getByPlaceholderText('Search')).toBeInTheDocument();
    expect(screen.queryByText('Suggestions Title')).not.toBeInTheDocument();
  });

  it('should render with empty suggestions array', () => {
    const headerSearchBoxEmptySuggestions = [
      {
        type: 'search-input',
        path: '/search',
        placeholder: 'Search',
        suggestionsTitle: 'Suggestions Title',
        suggestions: [],
        maxToShow: 3,
      },
    ];

    render(
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={headerSearchBoxEmptySuggestions}
            onClose={mockOnClose}
            triggerRefs={[]}
          />
        </Router>
      </Provider>,
    );

    expect(screen.getByPlaceholderText('Search')).toBeInTheDocument();
    expect(screen.queryByText('Suggestions Title')).not.toBeInTheDocument();
  });

  describe('search icon and AI summary state', () => {
    beforeEach(() => {
      window.localStorage.clear();
      mockState.reduxAsyncConnect.headerSettings.useAISearchIcon = false;
    });

    const renderPopup = () =>
      render(
        <Provider store={mockStore}>
          <Router history={history}>
            <HeaderSearchPopUp
              headerSearchBox={sampleHeaderSearchBox}
              onClose={mockOnClose}
              triggerRefs={[]}
            />
          </Router>
        </Provider>,
      );

    it('shows the plain magnifier when useAISearchIcon is false', () => {
      const { container } = renderPopup();
      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        searchLineIcon,
      );
    });

    it('shows the AI sparkle when useAISearchIcon is true and AI summaries are enabled', () => {
      mockState.reduxAsyncConnect.headerSettings.useAISearchIcon = true;

      const { container } = renderPopup();
      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        aiSearchIcon,
      );
    });

    it('shows the plain magnifier when useAISearchIcon is true but AI summaries are disabled', () => {
      mockState.reduxAsyncConnect.headerSettings.useAISearchIcon = true;
      aiSummaryState.enabled = false;

      const { container } = renderPopup();
      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        searchLineIcon,
      );
    });
  });

  describe('search box useAISearchIcon override', () => {
    beforeEach(() => {
      window.localStorage.clear();
    });

    const renderWithEntry = (entry) =>
      render(
        <Provider store={mockStore}>
          <Router history={history}>
            <HeaderSearchPopUp
              headerSearchBox={[{ ...sampleHeaderSearchBox[0], ...entry }]}
              onClose={mockOnClose}
              triggerRefs={[]}
            />
          </Router>
        </Provider>,
      );

    it('shows the plain magnifier when the search box turns the AI icon off', () => {
      mockState.reduxAsyncConnect.headerSettings.useAISearchIcon = true;

      const { container } = renderWithEntry({ useAISearchIcon: false });
      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        searchLineIcon,
      );
    });
  });

  describe('hideActions', () => {
    const renderWith = (headerSearchBox) =>
      render(
        <Provider store={mockStore}>
          <Router history={history}>
            <HeaderSearchPopUp
              headerSearchBox={headerSearchBox}
              onClose={mockOnClose}
              triggerRefs={[]}
            />
          </Router>
        </Provider>,
      );

    it('shows the actions by default', () => {
      renderWith(sampleHeaderSearchBox);
      expect(screen.getByText('Advanced Search')).toBeInTheDocument();
    });

    it('hides the actions when the matched search input has hideActions', () => {
      renderWith([
        { ...sampleHeaderSearchBox[0], hideActions: true },
        ...sampleHeaderSearchBox.slice(1),
      ]);
      expect(screen.queryByText('Advanced Search')).toBeNull();
      expect(screen.getByPlaceholderText('Search')).toBeInTheDocument();
    });
  });

  describe('enableGeneratedSeedQuestions in searchInput', () => {
    let originalFetch;
    let originalLocalStorage;

    const flushPromises = async () => {
      for (let i = 0; i < 6; i += 1) {
        await Promise.resolve();
      }
    };

    const controllableFetch = ({ rejectOnAbort = false } = {}) => {
      let resolveFetch;
      let rejectFetch;
      const promise = new Promise((resolve, reject) => {
        resolveFetch = resolve;
        rejectFetch = reject;
      });
      const fetchMock = vi.fn((url, options) => {
        if (rejectOnAbort && options?.signal) {
          options.signal.addEventListener('abort', () => {
            const error = new Error('The operation was aborted.');
            error.name = 'AbortError';
            rejectFetch(error);
          });
        }
        return promise;
      });
      global.fetch = fetchMock;
      return {
        fetchMock,
        signal: () => fetchMock.mock.calls[0][1]?.signal,
        body: () => JSON.parse(fetchMock.mock.calls[0][1].body),
        resolveWith: (data, { ok = true } = {}) =>
          resolveFetch({
            ok,
            json: () => Promise.resolve(data),
          }),
        rejectWith: (error) => rejectFetch(error),
      };
    };

    const popupTree = (headerSearchBox) => (
      <Provider store={mockStore}>
        <Router history={history}>
          <HeaderSearchPopUp
            headerSearchBox={headerSearchBox}
            onClose={mockOnClose}
            triggerRefs={[]}
          />
        </Router>
      </Provider>
    );

    const searchInputEntry = (entry = {}) => ({
      ...sampleHeaderSearchBox[0],
      enableGeneratedSeedQuestions: true,
      ...entry,
    });

    const renderPopup = (entry = {}) =>
      render(popupTree([searchInputEntry(entry)]));

    const isListBusy = (root) =>
      root
        .querySelector('.search-suggestions .ui.list')
        ?.getAttribute('aria-busy') === 'true';

    const skeletonRows = (root) =>
      root.querySelectorAll('.suggestion-skeleton');

    const SEED_QUESTION_CACHE_PREFIX = 'eea_header_search_seed_questions_';

    const installLocalStorageSpy = (initial = {}) => {
      const store = { ...initial };
      const getItem = vi.fn((key) => (key in store ? store[key] : null));
      const setItem = vi.fn((key, value) => {
        store[key] = String(value);
      });
      const removeItem = vi.fn((key) => {
        delete store[key];
      });
      const clear = vi.fn(() => {
        Object.keys(store).forEach((key) => delete store[key]);
      });
      const storage = { getItem, setItem, removeItem, clear };
      let accesses = 0;
      Object.defineProperty(window, 'localStorage', {
        get() {
          accesses += 1;
          return storage;
        },
        configurable: true,
      });
      const seedCalls = () =>
        [...getItem.mock.calls, ...setItem.mock.calls, ...removeItem.mock.calls]
          .map(([key]) => key)
          .filter((key) => String(key).startsWith(SEED_QUESTION_CACHE_PREFIX));
      return {
        getItem,
        setItem,
        removeItem,
        clear,
        accesses: () => accesses,
        seedCalls,
      };
    };

    beforeEach(() => {
      originalFetch = global.fetch;
      originalLocalStorage = Object.getOwnPropertyDescriptor(
        window,
        'localStorage',
      );
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
      global.fetch = originalFetch;
      if (originalLocalStorage) {
        Object.defineProperty(window, 'localStorage', originalLocalStorage);
      }
    });

    it('shows loading placeholders with wait:false and then the generated questions when static suggestions exist', async () => {
      const fetch = controllableFetch();
      const { container } = renderPopup({
        topics: ['Climate change', 'Air pollution'],
        maxToShow: 4,
      });

      expect(fetch.fetchMock).toHaveBeenCalledTimes(1);
      expect(fetch.body()).toEqual({
        topics: ['Climate change', 'Air pollution'],
        count: 4,
        wait: false,
      });

      const skeletons = skeletonRows(container);
      expect(skeletons).toHaveLength(3);
      skeletons.forEach((row) => {
        expect(row).toHaveAttribute('aria-hidden', 'true');
      });
      expect(screen.getByText('Suggestions Title')).toBeInTheDocument();
      expect(screen.queryByText('suggestion 1')).not.toBeInTheDocument();
      expect(isListBusy(container)).toBe(true);

      await act(async () => {
        fetch.resolveWith({
          questions: ['Generated Question A', 'Generated Question B'],
        });
        await flushPromises();
      });

      expect(screen.getByText('Generated Question A')).toBeInTheDocument();
      expect(screen.getByText('Generated Question B')).toBeInTheDocument();
      expect(screen.queryByText('suggestion 1')).not.toBeInTheDocument();
      expect(skeletonRows(container)).toHaveLength(0);
      expect(isListBusy(container)).toBe(false);
      expect(screen.getByText('Suggestions Title')).toBeInTheDocument();
    });

    it('does not read or write localStorage and keeps working with the removed seedQuestionsCacheMinutes option', async () => {
      const storage = installLocalStorageSpy();

      const fetch = controllableFetch();
      renderPopup({
        seedQuestionsCacheMinutes: 60,
        suggestions: [],
        maxToShow: 2,
      });

      expect(fetch.body()).toEqual({ topics: [], count: 2 });

      await act(async () => {
        fetch.resolveWith({ questions: ['Generated Q1'] });
        await flushPromises();
      });

      expect(screen.getByText('Generated Q1')).toBeInTheDocument();
      expect(storage.seedCalls()).toEqual([]);
      expect(storage.accesses()).toBe(0);
    });

    it('ignores old cached entries in localStorage', async () => {
      const storage = installLocalStorageSpy({
        [`${SEED_QUESTION_CACHE_PREFIX}/search`]: JSON.stringify({
          timestamp: Date.now(),
          questions: ['Old Cached Question'],
        }),
      });

      const fetch = controllableFetch();
      renderPopup();

      expect(fetch.fetchMock).toHaveBeenCalledTimes(1);
      expect(fetch.body().wait).toBe(false);
      expect(screen.queryByText('Old Cached Question')).not.toBeInTheDocument();

      await act(async () => {
        fetch.resolveWith({ questions: ['Fresh Generated Question'] });
        await flushPromises();
      });

      expect(screen.getByText('Fresh Generated Question')).toBeInTheDocument();
      expect(screen.queryByText('Old Cached Question')).not.toBeInTheDocument();
      expect(storage.seedCalls()).toEqual([]);
      expect(storage.getItem).not.toHaveBeenCalled();
      expect(storage.setItem).not.toHaveBeenCalled();
    });

    it('uses the static suggestions count for placeholders, capped at 6', () => {
      const fetch = controllableFetch();
      const { container, unmount } = renderPopup({
        suggestions: Array.from({ length: 9 }, (_, index) => `Static ${index}`),
        maxToShow: 9,
      });
      expect(skeletonRows(container)).toHaveLength(MAX_SUGGESTION_PLACEHOLDERS);
      unmount();

      const fetchTwo = controllableFetch();
      const { container: twoContainer } = renderPopup({
        suggestions: ['Static A', 'Static B'],
        maxToShow: 8,
      });
      expect(skeletonRows(twoContainer)).toHaveLength(2);
      expect(fetchTwo.fetchMock).toHaveBeenCalledTimes(1);
      expect(fetch.fetchMock).toHaveBeenCalledTimes(1);
    });

    it('shows the title during loading only if static suggestions exist', async () => {
      const fetch = controllableFetch();
      const first = renderPopup({ suggestionsTitle: 'Suggestions Title' });
      expect(screen.getByText('Suggestions Title')).toBeInTheDocument();

      await act(async () => {
        fetch.resolveWith({ questions: ['Generated Q1'] });
        await flushPromises();
      });
      expect(screen.getByText('Suggestions Title')).toBeInTheDocument();
      first.unmount();

      const noStaticFetch = controllableFetch();
      render(popupTree([searchInputEntry({ suggestions: [], maxToShow: 2 })]));
      expect(screen.queryByText('Suggestions Title')).not.toBeInTheDocument();

      await act(async () => {
        noStaticFetch.resolveWith({ questions: ['Generated Q2'] });
        await flushPromises();
      });
      expect(screen.getByText('Suggestions Title')).toBeInTheDocument();
    });

    it('shows the static suggestions at once on an empty or pending answer', async () => {
      vi.useFakeTimers();
      const pendingFetch = controllableFetch();
      const { container: pendingContainer } = renderPopup({
        suggestions: ['Pending Fallback'],
        maxToShow: 1,
      });

      await act(async () => {
        pendingFetch.resolveWith({ questions: [], pending: true });
        await flushPromises();
      });

      expect(screen.getByText('Pending Fallback')).toBeInTheDocument();
      expect(skeletonRows(pendingContainer)).toHaveLength(0);
      expect(isListBusy(pendingContainer)).toBe(false);
      expect(vi.getTimerCount()).toBe(0);

      const emptyFetch = controllableFetch();
      const { container: emptyContainer } = renderPopup({
        suggestions: ['Empty Fallback'],
        maxToShow: 1,
      });

      await act(async () => {
        emptyFetch.resolveWith({ questions: [] });
        await flushPromises();
      });

      expect(screen.getByText('Empty Fallback')).toBeInTheDocument();
      expect(skeletonRows(emptyContainer)).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('shows the static suggestions at once when the request fails', async () => {
      vi.useFakeTimers();
      const rejectingFetch = controllableFetch();
      const { container: rejectingContainer } = renderPopup({
        suggestions: ['Network Fallback'],
        maxToShow: 1,
      });

      await act(async () => {
        rejectingFetch.rejectWith(new Error('Network error'));
        await flushPromises();
      });

      expect(screen.getByText('Network Fallback')).toBeInTheDocument();
      expect(skeletonRows(rejectingContainer)).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);

      const nonOkFetch = controllableFetch();
      const { container: nonOkContainer } = renderPopup({
        suggestions: ['Non-ok Fallback'],
        maxToShow: 1,
      });

      await act(async () => {
        nonOkFetch.resolveWith({ questions: ['Ignored Q'] }, { ok: false });
        await flushPromises();
      });

      expect(screen.getByText('Non-ok Fallback')).toBeInTheDocument();
      expect(screen.queryByText('Ignored Q')).not.toBeInTheDocument();
      expect(skeletonRows(nonOkContainer)).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('aborts and shows the static suggestions after 2 s and not before', () => {
      vi.useFakeTimers();
      const fetch = controllableFetch();
      const { container } = renderPopup({
        suggestions: ['Timeout Fallback'],
        maxToShow: 1,
      });
      const signal = fetch.signal();
      expect(signal).toBeDefined();
      expect(signal.aborted).toBe(false);

      act(() => {
        vi.advanceTimersByTime(STATIC_SUGGESTIONS_FALLBACK_TIMEOUT_MS - 1);
      });
      expect(skeletonRows(container)).toHaveLength(1);
      expect(screen.queryByText('Timeout Fallback')).not.toBeInTheDocument();
      expect(isListBusy(container)).toBe(true);
      expect(signal.aborted).toBe(false);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(signal.aborted).toBe(true);
      expect(screen.getByText('Timeout Fallback')).toBeInTheDocument();
      expect(skeletonRows(container)).toHaveLength(0);
      expect(isListBusy(container)).toBe(false);
    });

    it('ignores a late answer after the 2 s fallback is shown', async () => {
      vi.useFakeTimers();
      const fetch = controllableFetch();
      renderPopup({ suggestions: ['Kept Fallback'], maxToShow: 1 });

      act(() => {
        vi.advanceTimersByTime(STATIC_SUGGESTIONS_FALLBACK_TIMEOUT_MS);
      });
      expect(screen.getByText('Kept Fallback')).toBeInTheDocument();

      await act(async () => {
        fetch.resolveWith({ questions: ['Late Generated Q'] });
        await flushPromises();
      });

      expect(screen.getByText('Kept Fallback')).toBeInTheDocument();
      expect(screen.queryByText('Late Generated Q')).not.toBeInTheDocument();
    });

    it('does not send wait and keeps loading until the answer when there are no static suggestions', async () => {
      const fetch = controllableFetch();
      const { container } = renderPopup({
        suggestions: [],
        maxToShow: 4,
        topics: ['Water'],
        suggestionsTitle: 'Suggestions Title',
      });

      expect(fetch.fetchMock).toHaveBeenCalledTimes(1);
      expect(fetch.body()).toEqual({ topics: ['Water'], count: 4 });
      expect('wait' in fetch.body()).toBe(false);
      expect(skeletonRows(container)).toHaveLength(4);
      expect(isListBusy(container)).toBe(true);
      expect(screen.queryByText('Suggestions Title')).not.toBeInTheDocument();

      await act(async () => {
        fetch.resolveWith({ questions: ['Generated Q1'] });
        await flushPromises();
      });

      expect(screen.getByText('Generated Q1')).toBeInTheDocument();
      expect(skeletonRows(container)).toHaveLength(0);
      expect(isListBusy(container)).toBe(false);
      expect(screen.getByText('Suggestions Title')).toBeInTheDocument();
    });

    it('uses maxToShow for placeholders when there are no static suggestions, capped at 6', () => {
      const fetch = controllableFetch();
      const { container, unmount } = renderPopup({
        suggestions: [],
        maxToShow: 8,
      });
      expect(skeletonRows(container)).toHaveLength(MAX_SUGGESTION_PLACEHOLDERS);
      expect(fetch.body().count).toBe(8);
      unmount();

      const defaultedFetch = controllableFetch();
      const { container: defaultedContainer } = renderPopup({
        suggestions: [],
        maxToShow: undefined,
      });
      expect(skeletonRows(defaultedContainer)).toHaveLength(
        MAX_SUGGESTION_PLACEHOLDERS,
      );
      expect(defaultedFetch.body().count).toBe(6);
    });

    it('shows nothing and stops loading when there are no static suggestions and the answer is empty or an error', async () => {
      const emptyFetch = controllableFetch();
      const { container: emptyContainer } = renderPopup({
        suggestions: [],
        maxToShow: 2,
        suggestionsTitle: 'Suggestions Title',
      });

      await act(async () => {
        emptyFetch.resolveWith({ questions: [] });
        await flushPromises();
      });

      expect(emptyContainer.querySelector('.search-suggestions')).toBeNull();
      expect(skeletonRows(emptyContainer)).toHaveLength(0);
      expect(screen.queryByText('Suggestions Title')).not.toBeInTheDocument();

      const failingFetch = controllableFetch();
      const { container: failingContainer } = renderPopup({
        suggestions: [],
        maxToShow: 2,
      });

      await act(async () => {
        failingFetch.rejectWith(new Error('Network error'));
        await flushPromises();
      });

      expect(failingContainer.querySelector('.search-suggestions')).toBeNull();
      expect(skeletonRows(failingContainer)).toHaveLength(0);

      const nonOkFetch = controllableFetch();
      const { container: nonOkContainer } = renderPopup({
        suggestions: [],
        maxToShow: 2,
      });

      await act(async () => {
        nonOkFetch.resolveWith({ questions: ['Ignored Q'] }, { ok: false });
        await flushPromises();
      });

      expect(nonOkContainer.querySelector('.search-suggestions')).toBeNull();
      expect(screen.queryByText('Ignored Q')).not.toBeInTheDocument();
    });

    it('gives up after 65 s and not before when there are no static suggestions, showing nothing and aborting the request', () => {
      vi.useFakeTimers();
      const fetch = controllableFetch();
      const { container } = renderPopup({
        suggestions: [],
        maxToShow: 2,
        suggestionsTitle: 'Suggestions Title',
      });
      const signal = fetch.signal();
      expect(signal).toBeDefined();

      act(() => {
        vi.advanceTimersByTime(GENERATED_QUESTIONS_TIMEOUT_MS - 1);
      });
      expect(skeletonRows(container)).toHaveLength(2);
      expect(isListBusy(container)).toBe(true);
      expect(screen.queryByText('Suggestions Title')).not.toBeInTheDocument();
      expect(signal.aborted).toBe(false);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(signal.aborted).toBe(true);
      expect(container.querySelector('.search-suggestions')).toBeNull();
      expect(skeletonRows(container)).toHaveLength(0);
      expect(screen.queryByText('Suggestions Title')).not.toBeInTheDocument();
    });

    it('ignores a late answer after giving up at 65 s', async () => {
      vi.useFakeTimers();
      const fetch = controllableFetch();
      const { container } = renderPopup({ suggestions: [], maxToShow: 2 });

      act(() => {
        vi.advanceTimersByTime(GENERATED_QUESTIONS_TIMEOUT_MS);
      });
      expect(container.querySelector('.search-suggestions')).toBeNull();

      await act(async () => {
        fetch.resolveWith({ questions: ['Too Late Q'] });
        await flushPromises();
      });

      expect(screen.queryByText('Too Late Q')).not.toBeInTheDocument();
      expect(container.querySelector('.search-suggestions')).toBeNull();
    });

    it('encodes generated questions in the suggestion link', async () => {
      const fetch = controllableFetch();
      renderPopup({ suggestions: [], maxToShow: 0 });

      await act(async () => {
        fetch.resolveWith({ questions: ['What is CO2 & CH4?'] });
        await flushPromises();
      });

      const link = screen.getByText('What is CO2 & CH4?');
      expect(link.getAttribute('href')).toBe(
        '/search?q=What%20is%20CO2%20%26%20CH4%3F',
      );
    });

    it('aborts the request and clears timers on unmount without updating state afterwards', async () => {
      vi.useFakeTimers();
      const fetch = controllableFetch({ rejectOnAbort: true });
      const { unmount } = renderPopup({
        suggestions: ['Unmount Fallback'],
        maxToShow: 1,
      });
      const signal = fetch.signal();

      unmount();
      expect(signal.aborted).toBe(true);
      expect(vi.getTimerCount()).toBe(0);

      await act(async () => {
        await flushPromises();
      });
      expect(vi.getTimerCount()).toBe(0);

      act(() => {
        vi.advanceTimersByTime(GENERATED_QUESTIONS_TIMEOUT_MS);
      });
      expect(vi.getTimerCount()).toBe(0);
    });

    it('aborts the request and clears timers on unmount when the fetch does not reject on abort', async () => {
      vi.useFakeTimers();
      const fetch = controllableFetch();
      const { unmount, container } = renderPopup({
        suggestions: [],
        maxToShow: 2,
      });
      const signal = fetch.signal();

      unmount();
      expect(signal.aborted).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
      expect(container.querySelector('.search-suggestions')).toBeNull();

      await act(async () => {
        fetch.resolveWith({ questions: ['After Unmount Q'] });
        await flushPromises();
      });

      expect(vi.getTimerCount()).toBe(0);
      expect(container.querySelector('.search-suggestions')).toBeNull();
      expect(screen.queryByText('After Unmount Q')).not.toBeInTheDocument();
    });

    it('does not send a new request on re-render with new array or object identities and keeps what is shown', async () => {
      const fetch = controllableFetch();
      const entry = {
        suggestions: ['suggestion 1', 'suggestion 2', 'suggestion 3'],
        maxToShow: 3,
        topics: ['Water'],
      };
      const { rerender, container } = render(
        popupTree([searchInputEntry(entry)]),
      );

      expect(fetch.fetchMock).toHaveBeenCalledTimes(1);
      expect(fetch.body().wait).toBe(false);

      // New array and object identities while loading must not resend
      rerender(
        popupTree([
          searchInputEntry({
            suggestions: ['suggestion 1', 'suggestion 2', 'suggestion 3'],
            maxToShow: 3,
            topics: ['Water'],
          }),
        ]),
      );
      expect(fetch.fetchMock).toHaveBeenCalledTimes(1);
      expect(skeletonRows(container)).toHaveLength(3);

      await act(async () => {
        fetch.resolveWith({ questions: ['Generated Q1'] });
        await flushPromises();
      });
      expect(screen.getByText('Generated Q1')).toBeInTheDocument();

      // New identities and other settings after the answer change neither the
      // request count nor the shown questions
      rerender(
        popupTree([
          searchInputEntry({
            suggestions: ['other suggestion'],
            maxToShow: 1,
            topics: ['Soil'],
            suggestionsTitle: 'Updated Title',
          }),
        ]),
      );
      expect(fetch.fetchMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Generated Q1')).toBeInTheDocument();
      expect(screen.queryByText('other suggestion')).not.toBeInTheDocument();
    });

    it('keeps the static fallback order on re-render with new arrays of equal content', () => {
      vi.useFakeTimers();
      let randomValue = 0;
      vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
        array[0] = randomValue;
        return array;
      });
      const fetch = controllableFetch();
      const { rerender, container } = render(
        popupTree([
          searchInputEntry({
            suggestions: ['Alpha', 'Beta', 'Gamma'],
            maxToShow: 3,
            topics: ['Water'],
          }),
        ]),
      );

      act(() => {
        vi.advanceTimersByTime(STATIC_SUGGESTIONS_FALLBACK_TIMEOUT_MS);
      });

      const shownOrder = () =>
        Array.from(
          container.querySelectorAll('.search-suggestions .ui.list a'),
        ).map((link) => link.textContent);
      const initialOrder = shownOrder();
      expect(initialOrder).toEqual(['Alpha', 'Beta', 'Gamma']);
      expect(fetch.fetchMock).toHaveBeenCalledTimes(1);

      randomValue = 1;
      rerender(
        popupTree([
          searchInputEntry({
            suggestions: ['Alpha', 'Beta', 'Gamma'],
            maxToShow: 3,
            topics: ['Water'],
          }),
        ]),
      );

      expect(fetch.fetchMock).toHaveBeenCalledTimes(1);
      expect(shownOrder()).toEqual(initialOrder);
    });

    it('does not call fetch, shows no loading state and keeps the same markup when the option is off', () => {
      const storage = installLocalStorageSpy();
      const fetchMock = vi.fn();
      global.fetch = fetchMock;

      const { container } = render(popupTree(sampleHeaderSearchBox));

      expect(fetchMock).not.toHaveBeenCalled();
      expect(storage.seedCalls()).toEqual([]);
      expect(storage.accesses()).toBe(0);
      expect(screen.getByText('Suggestions Title')).toBeInTheDocument();
      expect(screen.getByText('suggestion 1')).toBeInTheDocument();
      expect(skeletonRows(container)).toHaveLength(0);
      expect(isListBusy(container)).toBe(false);
    });

    it('turning generation off while open shows the usual suggestions without loading state, and turning it back on aborts and ignores the stale request', async () => {
      for (const staleOutcome of ['questions', 'abortError']) {
        const calls = [];
        const fetchMock = vi.fn((url, options) => {
          let resolve;
          let reject;
          const promise = new Promise((res, rej) => {
            resolve = res;
            reject = rej;
          });
          calls.push({ resolve, reject, signal: options?.signal });
          return promise;
        });
        global.fetch = fetchMock;

        const { rerender, container, unmount } = render(
          popupTree([
            searchInputEntry({ suggestions: ['Static A'], maxToShow: 1 }),
          ]),
        );
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(skeletonRows(container)).toHaveLength(1);

        rerender(
          popupTree([
            searchInputEntry({
              enableGeneratedSeedQuestions: false,
              suggestions: ['Static A'],
              maxToShow: 1,
            }),
          ]),
        );

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(calls[0].signal.aborted).toBe(true);
        expect(screen.getByText('Static A')).toBeInTheDocument();
        expect(skeletonRows(container)).toHaveLength(0);
        expect(isListBusy(container)).toBe(false);

        rerender(
          popupTree([
            searchInputEntry({ suggestions: ['Static A'], maxToShow: 1 }),
          ]),
        );
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(skeletonRows(container)).toHaveLength(1);

        await act(async () => {
          if (staleOutcome === 'questions') {
            calls[0].resolve({
              ok: true,
              json: () => Promise.resolve({ questions: ['Stale Q'] }),
            });
          } else {
            const error = new Error('The operation was aborted.');
            error.name = 'AbortError';
            calls[0].reject(error);
          }
          await flushPromises();
        });

        expect(skeletonRows(container)).toHaveLength(1);
        expect(isListBusy(container)).toBe(true);
        expect(screen.queryByText('Stale Q')).not.toBeInTheDocument();

        await act(async () => {
          calls[1].resolve({
            ok: true,
            json: () => Promise.resolve({ questions: ['Second Q'] }),
          });
          await flushPromises();
        });

        expect(screen.getByText('Second Q')).toBeInTheDocument();
        expect(skeletonRows(container)).toHaveLength(0);
        expect(isListBusy(container)).toBe(false);

        unmount();
      }
    });

    it('normalizes topics and defaults the count in the POST body', () => {
      const fetch = controllableFetch();
      renderPopup({
        topics: 'Topic A\n\nTopic B\n',
        maxToShow: undefined,
      });

      expect(fetch.body()).toEqual({
        topics: ['Topic A', 'Topic B'],
        count: 6,
        wait: false,
      });
    });

    it('navigates to a generated question when clicked', async () => {
      window.searchContext = { resetSearch: vi.fn() };
      const fetch = controllableFetch();
      renderPopup({ suggestions: [], maxToShow: 2 });

      await act(async () => {
        fetch.resolveWith({ questions: ['Generated Q'] });
        await flushPromises();
      });

      fireEvent.click(screen.getByText('Generated Q'));
      expect(history.location.pathname).toBe('/search');
      expect(history.location.search).toBe('?q=Generated%20Q');
      expect(mockOnClose).toHaveBeenCalled();
    });
  });
});
