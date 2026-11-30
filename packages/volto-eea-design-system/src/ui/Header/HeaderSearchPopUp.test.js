import React from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from '@testing-library/react';
import { createMemoryHistory } from 'history';
import { Router } from 'react-router-dom';
import { Provider } from 'react-redux';
import HeaderSearchPopUp from './HeaderSearchPopUp';
import { resetHeaderSeedQuestionsStore } from './utils';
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

    // The seed questions cache needs a working localStorage, but the Volto 19
    // test setup stubs it with no-op mocks (see the note at the top). Use an
    // in-memory storage for these tests and restore the setup's one after.
    const createMemoryStorage = () => {
      let store = {};
      return {
        getItem: (key) => (key in store ? store[key] : null),
        setItem: (key, value) => {
          store[key] = String(value);
        },
        removeItem: (key) => {
          delete store[key];
        },
        clear: () => {
          store = {};
        },
      };
    };

    const cacheKey = 'eea_header_search_seed_questions_/search';

    const seedCache = (questions, ageMinutes = 0) => {
      window.localStorage.setItem(
        cacheKey,
        JSON.stringify({
          timestamp: Date.now() - ageMinutes * 60 * 1000,
          questions,
        }),
      );
    };

    const cachedQuestions = () => {
      const raw = window.localStorage.getItem(cacheKey);
      return raw ? JSON.parse(raw).questions : null;
    };

    const renderPopup = (entry = {}) =>
      render(
        <Provider store={mockStore}>
          <Router history={history}>
            <HeaderSearchPopUp
              headerSearchBox={[
                {
                  ...sampleHeaderSearchBox[0],
                  enableGeneratedSeedQuestions: true,
                  ...entry,
                },
              ]}
              onClose={mockOnClose}
              triggerRefs={[]}
            />
          </Router>
        </Provider>,
      );

    beforeEach(() => {
      originalLocalStorage = window.localStorage;
      vi.stubGlobal('localStorage', createMemoryStorage());
      originalFetch = global.fetch;
      resetHeaderSeedQuestionsStore();
    });

    afterEach(() => {
      global.fetch = originalFetch;
      vi.stubGlobal('localStorage', originalLocalStorage);
      resetHeaderSeedQuestionsStore();
    });

    it('does not call fetch when enableGeneratedSeedQuestions is false or omitted', () => {
      global.fetch = vi.fn();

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

      expect(global.fetch).not.toHaveBeenCalled();
      expect(screen.getByText('Suggestions Title')).toBeInTheDocument();
    });

    it('uses fresh cached seed questions without calling fetch', () => {
      global.fetch = vi.fn();
      seedCache(['Cached Question 1', 'Cached Question 2']);

      renderPopup();

      expect(global.fetch).not.toHaveBeenCalled();
      expect(screen.getByText('Cached Question 1')).toBeInTheDocument();
      expect(screen.getByText('Cached Question 2')).toBeInTheDocument();
      // Static suggestions must never be visible alongside a warm cache
      expect(screen.queryByText('suggestion 1')).not.toBeInTheDocument();
    });

    it('shows static suggestions while generating and caches the result without swapping', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            questions: ['Generated Question A', 'Generated Question B'],
          }),
      });

      renderPopup({
        topics: ['Climate change', 'Air pollution'],
        maxToShow: 4,
      });

      expect(screen.getByText('suggestion 1')).toBeInTheDocument();
      expect(document.querySelector('.suggestion-skeleton')).toBeNull();

      expect(global.fetch).toHaveBeenCalledWith(
        '/_rq/questions',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topics: ['Climate change', 'Air pollution'],
            count: 4,
          }),
        }),
      );

      await waitFor(() =>
        expect(cachedQuestions()).toEqual([
          'Generated Question A',
          'Generated Question B',
        ]),
      );

      expect(
        screen.queryByText('Generated Question A'),
      ).not.toBeInTheDocument();
      expect(screen.getByText('suggestion 1')).toBeInTheDocument();
    });

    it('shows generated questions immediately when there is no static fallback', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ questions: ['Only Generated'] }),
      });

      renderPopup({ suggestions: [], maxToShow: 0 });

      expect(await screen.findByText('Only Generated')).toBeInTheDocument();
    });

    it('keeps expired cached questions visible while regenerating', async () => {
      seedCache(['Expired Question'], 120);
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ questions: ['Fresh Question'] }),
      });

      renderPopup({ seedQuestionsCacheMinutes: 60 });

      expect(screen.getByText('Expired Question')).toBeInTheDocument();
      expect(document.querySelector('.suggestion-skeleton')).toBeNull();

      await waitFor(() =>
        expect(cachedQuestions()).toEqual(['Fresh Question']),
      );
      expect(screen.getByText('Expired Question')).toBeInTheDocument();
      expect(screen.queryByText('Fresh Question')).not.toBeInTheDocument();
    });

    it('keeps expired cached questions when generation fails', async () => {
      seedCache(['Expired Question'], 120);
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

      renderPopup({ seedQuestionsCacheMinutes: 60 });

      await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));

      expect(screen.getByText('Expired Question')).toBeInTheDocument();
      expect(cachedQuestions()).toEqual(['Expired Question']);
    });

    it('finishes generation after the popup is closed', async () => {
      let resolveFetch;
      global.fetch = vi.fn(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          }),
      );

      const { unmount } = renderPopup();
      await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
      const signal = global.fetch.mock.calls[0][1].signal;

      unmount();

      resolveFetch({
        ok: true,
        json: () => Promise.resolve({ questions: ['Background Question'] }),
      });

      await waitFor(() =>
        expect(cachedQuestions()).toEqual(['Background Question']),
      );
      expect(signal.aborted).toBe(false);
    });

    it('falls back to static suggestions when fetch fails', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

      renderPopup({ suggestions: ['Static Fallback Question'] });

      expect(screen.getByText('Static Fallback Question')).toBeInTheDocument();
      expect(document.querySelector('.suggestion-skeleton')).toBeNull();
    });

    it('shows the newly cached questions on the next open without fetching again', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ questions: ['Background Question'] }),
      });

      const first = renderPopup();
      await waitFor(() =>
        expect(cachedQuestions()).toEqual(['Background Question']),
      );
      // Not swapped under the current open
      expect(screen.getByText('suggestion 1')).toBeInTheDocument();
      first.unmount();

      global.fetch = vi.fn();
      renderPopup();

      expect(screen.getByText('Background Question')).toBeInTheDocument();
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('aborts the request after 30 seconds', async () => {
      vi.useFakeTimers();
      let signal;
      global.fetch = vi.fn((url, options) => {
        signal = options.signal;
        return new Promise(() => {});
      });

      renderPopup();
      expect(global.fetch).toHaveBeenCalledTimes(1);

      await act(async () => {
        vi.advanceTimersByTime(30000);
      });

      expect(signal.aborted).toBe(true);
      expect(screen.getByText('suggestion 1')).toBeInTheDocument();
      expect(cachedQuestions()).toBeNull();
      vi.useRealTimers();
    });

    it('encodes generated questions in the suggestion link', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ questions: ['What is CO2 & CH4?'] }),
      });

      renderPopup({ suggestions: [], maxToShow: 0 });

      const link = await screen.findByText('What is CO2 & CH4?');
      expect(link.getAttribute('href')).toBe(
        '/search?q=What%20is%20CO2%20%26%20CH4%3F',
      );
    });
  });
});
