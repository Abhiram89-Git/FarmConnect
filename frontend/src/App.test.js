import { act, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { useEffect, useState } from 'react';
import FarmConnect, { createAppRouter } from './App';
import { api } from './Farm';

function App() {
  const [router] = useState(createAppRouter);
  useEffect(() => () => router.dispose(), [router]);
  return <FarmConnect router={router} />;
}

jest.mock('firebase/app', () => ({ getApps: () => [], initializeApp: jest.fn() }));
jest.mock('firebase/auth', () => ({
  getAuth: () => ({ signOut: jest.fn() }),
  setPersistence: jest.fn(),
  GoogleAuthProvider: class {},
  signInWithPopup: jest.fn(),
  RecaptchaVerifier: class {
    constructor(auth, element) {
      if (element.dataset.rendered) throw new Error('reCAPTCHA has already been rendered in this element');
      element.dataset.rendered = 'true';
    }
    clear() {}
  },
  signInWithPhoneNumber: jest.fn()
}));

function json(data) {
  return { ok: true, headers: { get: () => 'application/json' }, json: async () => data };
}

const areas = [
  { district: 'Salem', state: 'Tamil Nadu', stock: [1], tractor: 1400, tiller: 650 },
  { district: 'Pune', state: 'Maharashtra', stock: [2], tractor: 1600, tiller: 780 }
];
const geolocationDescriptor = Object.getOwnPropertyDescriptor(navigator, 'geolocation');

beforeEach(() => {
  window.history.replaceState({}, '', '/crops');
  global.fetch = jest.fn(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    throw new Error(`Unexpected request: ${url}`);
  });
  window.scrollTo = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
  localStorage.clear();
  document.body.classList.remove('dark-mode');
});

afterEach(() => {
  delete Element.prototype.scrollIntoView;
  if (geolocationDescriptor) Object.defineProperty(navigator, 'geolocation', geolocationDescriptor);
  else delete navigator.geolocation;
  delete global.fetch;
  sessionStorage.clear();
  localStorage.clear();
  document.body.classList.remove('dark-mode');
});

test.each(['/offline', '/offline/'])('the offline library at %s switches guides and languages without loading accounts or APIs', path => {
  window.history.replaceState({}, '', path);
  render(<App />);
  expect(screen.getByText(/Sample calendar only/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Loan calculator' }));
  expect(screen.getByLabelText('Months')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'hi' } });
  expect(screen.getByLabelText('महीने')).toBeVisible();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('trailing slashes preserve crop headings, search and canonical metadata', async () => {
  window.history.replaceState({}, '', '/crops/?q=Cotton#guide');
  render(<App />);
  expect(await screen.findByRole('heading', { level: 1, name: 'Crop guide' })).toBeVisible();
  expect(screen.getByRole('searchbox')).toHaveValue('Cotton');
  expect(document.title).toBe('Indian Crop Guide | FarmConnect');
  expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute('href', 'https://farm-connect-oybh.vercel.app/crops');
  expect(window.location.search).toBe('?q=Cotton');
  expect(window.location.hash).toBe('#guide');
});

test('trailing slashes keep equipment location controls and page title', async () => {
  window.history.replaceState({}, '', '/tools/');
  const api = global.fetch;
  global.fetch = jest.fn(url => url.startsWith('/api/listings?') ? json([]) : api(url));
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Equipment hire' })).toBeVisible();
  await waitFor(() => expect(screen.getByLabelText('Farm location')).toBeEnabled());
  expect(document.title).toBe('Farm Equipment and Tractor Hire | FarmConnect');
});

test('unknown links show a localized recovery page and a working way home', async () => {
  window.history.replaceState({}, '', '/missing-feature?source=share');
  localStorage.setItem('farmLanguage', 'hi');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'पेज नहीं मिला' })).toBeVisible();
  expect(document.title).toBe('पेज नहीं मिला | FarmConnect');
  expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  expect(document.querySelector('link[rel="canonical"]')).toBeNull();
  fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'होम' }));
  expect(await screen.findByRole('heading', { name: 'आपका खेत, एक ही जगह' })).toBeVisible();
});

test.each(['invalid-json', 'null', '{"1":"2"}'])('damaged saved cart %s recovers without hiding the application', async saved => {
  sessionStorage.setItem('farmCart', saved);
  const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Crop guide' })).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('Saved cart was damaged and has been reset. Your orders are unchanged.');
    expect(screen.getByRole('link', { name: 'Cart (0)' })).toBeVisible();
    await waitFor(() => expect(sessionStorage.getItem('farmCart')).toBe('{}'));
    expect(warning).toHaveBeenCalledWith('Cannot read saved cart', expect.any(Error));
  } finally {
    warning.mockRestore();
  }
});

test('valid saved quantities remain in the cart when opening another feature', async () => {
  sessionStorage.setItem('farmCart', '{"1":2,"2":3}');
  render(<App />);
  expect(await screen.findByRole('link', { name: 'Cart (5)' })).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(sessionStorage.getItem('farmCart')).toBe('{"1":2,"2":3}');
});

test('failed account checks stop loading and retry without clearing the saved cart', async () => {
  window.history.replaceState({}, '', '/fertilizers');
  sessionStorage.setItem('farmCartUser', '41');
  sessionStorage.setItem('farmCart', '{"1":2}');
  let connect;
  let attempts = 0;
  global.fetch.mockImplementation(url => {
    if (url === '/api/session') {
      if (++attempts === 1) return Promise.reject(new Error('Failed to fetch'));
      return new Promise(resolve => { connect = resolve; });
    }
    if (url === '/api/areas') return json(areas);
    if (url === '/api/products' || url === '/api/favourites' || url === '/api/recent-purchases' || url === '/api/notifications') return json([]);
    throw new Error(url);
  });
  render(<App />);
  const failure = await screen.findByRole('alert');
  expect(failure).toHaveTextContent('Could not connect to your account.');
  expect(screen.queryByRole('status', { name: 'Loading products' })).not.toBeInTheDocument();
  expect(sessionStorage.getItem('farmCart')).toBe('{"1":2}');
  fireEvent.click(within(failure).getByRole('button', { name: 'Retry account' }));
  expect(screen.getByRole('status', { name: 'Loading products' })).toBeVisible();
  await act(async () => connect(json({ mode: 'local', user: { id: 41, name: 'Test grower', phone: '+919000000000' } })));
  expect(await screen.findByRole('heading', { name: 'Fertilizers & pesticides' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Cart (2)' })).toBeVisible();
  expect(sessionStorage.getItem('farmCartUser')).toBe('41');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(global.fetch.mock.calls.filter(([url]) => url === '/api/areas')).toHaveLength(1);
});

test('district retry preserves page inputs and does not reload the account', async () => {
  window.history.replaceState({}, '', '/planner');
  let attempts = 0;
  global.fetch.mockImplementation(url => {
    if (url === '/api/session') return json({ mode: 'local', user: null });
    if (url === '/api/areas') return ++attempts === 1 ? Promise.reject(new Error('Failed to fetch')) : json(areas);
    throw new Error(url);
  });
  render(<App />);
  fireEvent.change(await screen.findByLabelText('pH'), { target: { value: '6.2' } });
  const failure = await screen.findByRole('alert');
  expect(failure).toHaveTextContent('Districts unavailable.');
  fireEvent.click(within(failure).getByRole('button', { name: 'Retry districts' }));
  await waitFor(() => expect(screen.getByLabelText('Farm location')).toBeEnabled());
  expect(screen.getByLabelText('pH')).toHaveValue(6.2);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(global.fetch.mock.calls.filter(([url]) => url === '/api/session')).toHaveLength(1);
});

test('stock checks show pending feedback and allow retry after a failed request', async () => {
  window.history.replaceState({}, '', '/fertilizers');
  let rejectStock;
  let finishStock;
  let attempts = 0;
  const baseFetch = global.fetch;
  global.fetch = jest.fn(url => {
    if (url === '/api/products') return json([]);
    if (url === '/api/dealer-products?pin=600001') {
      return ++attempts === 1 ? new Promise((resolve, reject) => { rejectStock = reject; })
        : new Promise(resolve => { finishStock = resolve; });
    }
    return baseFetch(url);
  });
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Delivery PIN code'), { target: { value: '600001' } });
  fireEvent.click(screen.getByRole('button', { name: 'Check stock' }));
  expect(screen.getByRole('button', { name: 'Checking stock…' })).toBeDisabled();
  expect(screen.getByRole('status', { name: 'Loading dealer stock…' })).toBeVisible();
  await waitFor(() => expect(rejectStock).toBeDefined());
  await act(async () => rejectStock(new Error('Failed to fetch')));
  fireEvent.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'Retry' }));
  expect(screen.getByRole('button', { name: 'Checking stock…' })).toBeDisabled();
  await waitFor(() => expect(finishStock).toBeDefined());
  await act(async () => finishStock(json([])));
  expect(await screen.findByText('No approved dealer stock for this PIN code.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Check stock' })).toBeEnabled();
  expect(screen.getByLabelText('Delivery PIN code')).toHaveValue('600001');
  expect(attempts).toBe(2);
});

test('slow loading explains the delay without blocking the rest of the page', async () => {
  jest.useFakeTimers();
  window.history.replaceState({}, '', '/account');
  const baseFetch = global.fetch;
  global.fetch = jest.fn(url => url === '/api/session' ? new Promise(() => {}) : baseFetch(url));
  const view = render(<App />);
  try {
    expect(await screen.findByRole('status', { name: 'Checking session…' })).toBeVisible();
    expect(screen.queryByText(/Taking longer than usual/)).not.toBeInTheDocument();
    await act(async () => jest.advanceTimersByTime(10000));
    expect(screen.getByText('Taking longer than usual. The server may be starting up.')).toBeVisible();
    expect(screen.getByRole('link', { name: /Browse crops without signing in/ })).toBeVisible();
  } finally {
    view.unmount();
    jest.useRealTimers();
  }
});

test.each(['success', 'failure'])('switching to Home shows pending supplies and clears loading on %s', async outcome => {
  let finish;
  let fail;
  const baseFetch = global.fetch;
  global.fetch = jest.fn((url, options) => url === '/api/products'
    ? new Promise((resolve, reject) => { finish = resolve; fail = reject; }) : baseFetch(url, options));
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Crop guide', level: 1 })).toBeVisible();
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: 'Home', exact: true }));
  expect(await screen.findByRole('status', { name: 'Loading farm supplies…' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Your farm, in one place' })).toBeVisible();
  await act(async () => outcome === 'success' ? finish(json([])) : fail(new Error('Failed to fetch')));
  expect(screen.queryByRole('status', { name: 'Loading farm supplies…' })).not.toBeInTheDocument();
  if (outcome === 'failure') {
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading supplies' }));
    expect(await screen.findByRole('status', { name: 'Loading farm supplies…' })).toBeVisible();
    await waitFor(() => expect(global.fetch.mock.calls.filter(([url]) => url === '/api/products')).toHaveLength(2));
    await act(async () => finish(json([])));
    expect(screen.queryByRole('status', { name: 'Loading farm supplies…' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry loading supplies' })).not.toBeInTheDocument();
  }
});

test('read requests time out and cancel the underlying fetch', async () => {
  jest.useFakeTimers();
  let requestSignal;
  global.fetch = jest.fn((url, { signal }) => new Promise((resolve, reject) => {
    requestSignal = signal;
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  }));
  try {
    const request = expect(api('/session')).rejects.toThrow('Request timed out. Please try again.');
    jest.advanceTimersByTime(89999);
    expect(requestSignal.aborted).toBe(false);
    jest.advanceTimersByTime(1);
    await request;
    expect(requestSignal.aborted).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});

test('navigation cancellation stays an abort and clears the read timeout', async () => {
  jest.useFakeTimers();
  const controller = new AbortController();
  global.fetch = jest.fn((url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  }));
  try {
    const request = expect(api('/products', { signal: controller.signal })).rejects.toHaveProperty('name', 'AbortError');
    controller.abort();
    await request;
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});

test('write requests are not timed out or retried automatically', async () => {
  jest.useFakeTimers();
  let finish;
  let requestSignal;
  global.fetch = jest.fn((url, { signal }) => new Promise(resolve => { finish = resolve; requestSignal = signal; }));
  try {
    const request = api('/orders', { method: 'POST', body: { items: [] } });
    jest.advanceTimersByTime(90000);
    expect(requestSignal.aborted).toBe(false);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    finish(json({ id: 1 }));
    await expect(request).resolves.toEqual({ id: 1 });
  } finally {
    jest.useRealTimers();
  }
});

test('season calculator accounts for acreage, rounds break-even up and clears outdated results', async () => {
  window.history.replaceState({}, '', '/planner');
  render(<App />);
  await screen.findByText('Crop profitability calculator');
  const enter = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  enter('Area (acres)', '1.5');
  enter('Expected yield (kg/acre)', '200');
  enter('Total season costs (₹)', '4000');
  enter('Selling price (₹/kg)', '12');
  fireEvent.click(screen.getByText('Estimate profit'));
  expect(screen.getByText('Estimated loss: ₹400')).toBeVisible();
  expect(screen.getByText('Break-even price: ₹13.34/kg')).toBeVisible();
  enter('Selling price (₹/kg)', '15');
  expect(screen.queryByText(/Estimated loss/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Estimate profit'));
  expect(screen.getByText('Estimated profit: ₹500')).toBeVisible();
});

test('planner distinguishes guide examples from local matches and keeps soil results on device', async () => {
  window.history.replaceState({}, '', '/planner?source=share');
  const api = global.fetch;
  global.fetch = jest.fn(url => url.startsWith('/api/weather?') ? json({
    stale: true, forecast: [{ date: '2026-12-27', low: 20, high: 32, rain: 90 }]
  }) : api(url));
  render(<App />);
  await screen.findByText('Compare crops');
  const cropLinks = () => document.querySelectorAll('a[href^="/crops?q="]');
  expect(cropLinks()).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Show all crops (8)' }));
  expect(cropLinks()).toHaveLength(8);
  fireEvent.click(screen.getByRole('button', { name: 'Show fewer crops' }));
  expect(cropLinks()).toHaveLength(3);
  expect(document.querySelector('link[rel="canonical"]').href).toBe('https://farm-connect-oybh.vercel.app/planner');
  fireEvent.change(screen.getByLabelText('Farm location'), { target: { value: '0' } });
  expect(await screen.findByText(/No fresh forecast/)).toBeVisible();
  expect(screen.queryByText(/Rain likely/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Soil type'), { target: { value: 'Clay' } });
  expect(screen.getByRole('link', { name: /Rice.*Tamil Nadu/ })).toHaveAttribute('href', '/crops?q=Rice');
  fireEvent.change(screen.getByLabelText('Growing season'), { target: { value: 'Rabi' } });
  expect(screen.getByText(/No exact guide match/)).toBeVisible();
  fireEvent.click(screen.getByText('Show all crops'));
  expect(screen.getByRole('link', { name: /Rice.*Tamil Nadu/ })).toBeVisible();
  const before = global.fetch.mock.calls.length;
  fireEvent.change(screen.getByLabelText('pH'), { target: { value: '15' } });
  expect(screen.getByText(/Enter pH/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('pH'), { target: { value: '5.8' } });
  expect(screen.getByText(/5.8 · Acidic/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('Nitrogen (N)'), { target: { value: 'low' } });
  expect(screen.getByText(/N · Low:/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('What do you need?'), { target: { value: 'insurance' } });
  expect(screen.getByRole('link', { name: /Apply via Farmer Corner/ })).toHaveAttribute('href', 'https://pmfby.gov.in/');
  expect(global.fetch).toHaveBeenCalledTimes(before);
  fireEvent.click(screen.getByRole('link', { name: 'Sign in' }));
  await screen.findByRole('heading', { name: 'Sign in or register' });
  expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  expect(document.querySelector('link[rel="canonical"]')).toBeNull();
});

test('home keeps shopping one tap away and moves My Farm into the main navigation', async () => {
  window.history.replaceState({}, '', '/');
  render(<App />);
  await screen.findByRole('link', { name: 'Sign in' });
  expect(screen.queryByText('Mandi prices')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'AI assistant' })).not.toBeInTheDocument();
  expect(global.fetch.mock.calls.some(([url]) => url.startsWith('/api/prices'))).toBe(false);
  expect(screen.queryByRole('link', { name: /^(More|Sell crops|Buy crops|Rent equipment|Fertilizers & pesticides)$/ })).not.toBeInTheDocument();
  const tabs = within(screen.getByRole('navigation')).getAllByRole('link');
  expect(tabs.map(tab => tab.textContent)).toEqual(['Home', 'Market', 'My Farm', 'Tools']);
  expect(screen.getByRole('link', { name: 'Shop' })).toHaveAttribute('href', '/fertilizers');
  expect(screen.getByRole('link', { name: 'Smart farm planner' })).toHaveAttribute('href', '/planner');
  const weather = screen.getByRole('heading', { level: 2, name: 'Local weather' });
  expect(weather.compareDocumentPosition(screen.getByRole('link', { name: 'Community' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Dark mode' }));
  expect(document.body).toHaveClass('dark-mode');
  expect(localStorage.getItem('darkMode')).toBe('true');
  const schemes = screen.getByRole('button', { name: 'Government schemes' });
  expect(schemes).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(schemes);
  expect(schemes).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('region', { name: 'Government schemes' })).toHaveAttribute('id', schemes.getAttribute('aria-controls'));
  expect(screen.getByText('Soil Health Card')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /New farmer registration/ })).toHaveAttribute('href', 'https://pmkisan.gov.in/RegistrationFormupdated.aspx');
  expect(screen.getByRole('link', { name: /KCC application/ })).toHaveAttribute('href', 'https://pmkisan.gov.in/Documents/Kcc.pdf');
  expect(document.querySelectorAll('.scheme-action[target="_blank"]')).toHaveLength(4);
  fireEvent.click(schemes);
  expect(schemes).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('region', { name: 'Government schemes' })).not.toBeInTheDocument();
});

test('home personalizes farm tasks and dated market highlights without requesting the private ledger or live prices', async () => {
  window.history.replaceState({}, '', '/');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ mode: 'local', user: { id: 4, name: 'Reva', ...areas[0] }, aiProvider: 'Gemini', aiConfigured: true });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/products' || url === '/api/notifications') return json([]);
    if (url === '/api/my-farm/summary') return json({ name: 'River field', acres: 3, active: 1, pending: 1,
      today: '2026-12-29', overdue: 1, harvests: [{ crop: 'cotton', harvest: '2027-01-03' }],
      tasks: [{ id: 2, label: 'Check the pump', date: '2026-12-28' }] });
    if (url === '/api/market-highlights?state=Tamil+Nadu&district=Salem') return json([
      { commodity: 'Cotton', market: 'East', date: '2026-12-26', modal: 4230 }
    ]);
    throw new Error(url);
  });
  render(<App />);
  expect(await screen.findByRole('heading', { name: /Reva/ })).toBeVisible();
  expect(await screen.findByRole('link', { name: /Check the pump/ })).toHaveAttribute('href', '/my-farm');
  expect(screen.getByText('Overdue tasks: 1')).toBeVisible();
  expect(screen.getByText('5 days')).toBeVisible();
  expect(screen.getByText('Find buyers')).toHaveAttribute('href', '/marketplace?tab=requirements');
  expect(await screen.findByText('₹4,230')).toBeVisible();
  expect(screen.getByText('26 Dec')).toHaveAttribute('datetime', '2026-12-26');
  expect(global.fetch.mock.calls.some(([url]) => url === '/api/my-farm' || url.startsWith('/api/prices'))).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Scan crop' }));
  fireEvent.change(screen.getByLabelText('Choose a crop to check'), { target: { value: 'paddy' } });
  expect(screen.getByLabelText(/Choose a clear close-up/)).toBeVisible();
  expect(global.fetch.mock.calls.some(([url]) => url === '/api/crop-check')).toBe(false);
});

test('My Farm shows personal totals and opens crop chat without sending records', async () => {
  window.history.replaceState({}, '', '/my-farm');
  const farm = { name: 'River plot', acres: 2, revision: 4, tasks: [],
    crops: [{ id: 2, crop: 'paddy', sowing: '2024-01-01', harvest: '2024-05-01' }],
    ledger: [
      { id: 3, type: 'income', label: 'Sale', paise: 25025, date: '2024-05-02' },
      { id: 4, type: 'expense', label: 'Fuel', paise: 5010, date: '2024-04-01' }
    ] };
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 1, phone: null }, mode: 'firebase', aiConfigured: true, aiProvider: 'Gemini' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/notifications') return json([]);
    if (url === '/api/my-farm') return json(farm);
    if (url === '/api/chat') return json({ reply: 'Check actual crop growth.' });
    throw new Error(url);
  });
  render(<App />);
  await screen.findByText('River plot');
  expect(screen.getByText('₹200.15')).toBeInTheDocument();
  expect(screen.getByText('Fuel')).not.toBeVisible();
  fireEvent.click(screen.getByText('Farm transactions (2)'));
  expect(screen.getByText('Fuel')).toBeVisible();
  expect(screen.getByRole('progressbar')).toHaveAttribute('value', '100');
  const dialog = document.querySelector('dialog');
  dialog.showModal = () => dialog.setAttribute('open', '');
  fireEvent.click(screen.getByRole('button', { name: 'Ask assistant' }));
  expect(screen.getByLabelText('Chat crop')).toHaveValue('paddy');
  fireEvent.click(screen.getByText('Add details (optional)'));
  const progress = screen.getByRole('checkbox', { name: /Planned time elapsed, not observed growth: 100%/ });
  expect(progress).not.toBeChecked();
  fireEvent.click(progress);
  expect(global.fetch.mock.calls.some(([url]) => url === '/api/chat')).toBe(false);
  fireEvent.change(screen.getByLabelText('Ask a farming question'), { target: { value: 'Ready to harvest?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent('Check actual crop growth.'));
  const request = global.fetch.mock.calls.find(([url]) => url === '/api/chat')[1];
  expect(JSON.parse(request.body)).toEqual({
    message: `Ready to harvest?\n${progress.value}`, crop: 'paddy', history: [], lang: 'en'
  });
  expect(request.body).not.toMatch(/River plot|ledger|25025|Fuel|2024-01-01/);
  fireEvent.click(screen.getByText('Add details (optional)'));
  expect(screen.getByRole('checkbox', { name: /Planned time/ })).not.toBeChecked();
});

test('chat previews district weather and statewide quotes but sends only selected details', async () => {
  window.history.replaceState({}, '', '/');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 1, state: 'Tamil Nadu', district: 'Salem' }, mode: 'firebase', aiConfigured: true, aiProvider: 'Gemini' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/weather?location=Salem&state=Tamil+Nadu') return json({
      location: 'Salem', temperature: 28, time: '2026-12-27T09:00', forecast: [{ date: '2026-12-27', rain: 65, low: 21, high: 30 }]
    });
    if (url === '/api/market-highlights?state=Tamil+Nadu') return json([
      { district: 'Erode', commodity: 'Onion', market: 'Town', date: '2026-12-26', modal: 2100 }
    ]);
    if (url === '/api/chat') return json({ reply: 'Check soil moisture.' });
    return json([]);
  });
  render(<App />);
  const dialog = document.querySelector('dialog');
  dialog.showModal = () => dialog.setAttribute('open', '');
  fireEvent.click(await screen.findByRole('button', { name: 'Open farm chat' }));
  fireEvent.click(await screen.findByText('Add details (optional)'));
  const weather = await screen.findByRole('checkbox', { name: /Salem.*Rain chance 65%/ });
  expect(await screen.findByRole('checkbox', { name: /Erode.*2026-12-26.*2100/ })).not.toBeChecked();
  fireEvent.click(weather);
  fireEvent.change(screen.getByLabelText('Ask a farming question'), { target: { value: 'Should I water?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent('Check soil moisture.'));
  const request = global.fetch.mock.calls.find(([url]) => url === '/api/chat')[1];
  expect(JSON.parse(request.body).message).toBe(`Should I water?\n${weather.value}`);
});

test('farm analytics separates unassigned costs and compares January with December', async () => {
  window.history.replaceState({}, '', '/my-farm');
  const farm = { name: 'Field', acres: 1, revision: 5, crops: [], tasks: [], ledger: [
    { id: 2, type: 'income', label: 'Sale', crop: 'paddy', paise: 50055, date: '2025-12-31' },
    { id: 3, type: 'expense', label: 'Fuel', paise: 2000, date: '2026-01-02' },
    { id: 4, type: 'expense', label: 'Sowing', crop: 'paddy', category: 'seeds', paise: 6000, date: '2026-01-03' },
    { id: 5, type: 'income', label: 'Sale', crop: 'paddy', paise: 10005, date: '2026-02-01' }
  ] };
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 1 } });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/notifications') return json([]);
    if (url === '/api/my-farm') return json(farm);
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Farm analytics' }));
  const report = within(screen.getByRole('region', { name: 'Farm analytics' }));
  expect(report.getByText('₹20.05')).toBeVisible();
  expect(report.getByText('₹40.05')).toBeVisible();
  expect(report.getByText('₹60 · 75.0%')).toBeVisible();
  expect(report.getAllByText('Unassigned')).toHaveLength(2);
  fireEvent.click(report.getByRole('button', { name: 'January 2026' }));
  expect(report.getByLabelText('Month')).toHaveValue('01');
  expect(report.getByText('Previous period · December 2025')).toBeVisible();
  expect(report.getByText('-₹80')).toBeVisible();
  expect(report.queryByText('₹100.05')).not.toBeInTheDocument();
  expect(report.getAllByText('₹500.55')).toHaveLength(2);
});

test('farm bell opens the matching calendar day and date selection prefills a new activity', async () => {
  window.history.replaceState({}, '', '/notifications');
  const task = { id: '2:harvest', crop: 'paddy', activity: 'harvest', date: '2028-02-29', done: false };
  const farm = { name: 'Field', acres: 1, revision: 2, crops: [], ledger: [],
    tasks: [task, { id: 1, label: 'Repair pump', date: '2028-03-01', done: false }] };
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 1 } });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/notifications') return json([{ ...task, audience: 'farm', stage: 'upcoming' }]);
    if (url === '/api/my-farm') return json(farm);
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('link', { name: /Paddy · Check harvest readiness/ }));
  expect(await screen.findByRole('checkbox', { name: /Check harvest readiness/ })).toBeVisible();
  expect(screen.queryByText('Repair pump')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
  fireEvent.click(screen.getByRole('button', { name: /1 March 2028,/ }));
  expect(screen.getByText('Repair pump')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Add for/ }));
  expect(screen.getByLabelText('Date')).toHaveValue('2028-03-01');
});

test('Gemini carries the selected crop across follow-ups and keeps local guide questions private', async () => {
  window.history.replaceState({}, '', '/');
  const requests = [];
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ user: { id: 1 }, mode: 'local', aiConfigured: true, aiProvider: 'Gemini' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/notifications') return json([]);
    if (url === '/api/chat') {
      requests.push(JSON.parse(options.body));
      return json({ reply: `Reply ${requests.length}` });
    }
    throw new Error(url);
  });
  render(<App />);
  await screen.findByRole('link', { name: 'Profile' });
  const dialog = document.querySelector('dialog');
  dialog.showModal = () => dialog.setAttribute('open', '');
  fireEvent.click(screen.getByRole('button', { name: 'Open farm chat' }));
  fireEvent.change(screen.getByLabelText('Chat crop'), { target: { value: 'cotton' } });
  function send(value) {
    fireEvent.change(screen.getByLabelText('Ask a farming question'), { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  }
  expect(within(dialog).getByRole('button', { name: 'Why are my leaves turning yellow?' })).toBeVisible();
  send('How to water?');
  await screen.findByText('Reply 1');
  expect(within(dialog).queryByRole('button', { name: 'Why are my leaves turning yellow?' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Ask a farming question'), { target: { value: 'trac' } });
  expect(within(dialog).getByRole('button', { name: 'How do I rent a tractor?' })).toBeVisible();
  send('How often?');
  await screen.findByText('Reply 2');
  expect(requests[1]).toEqual({ lang: 'en', crop: 'cotton', message: 'How often?', history: [
    { role: 'user', content: 'How to water?' }, { role: 'assistant', content: 'Reply 1' }
  ] });
  fireEvent.click(screen.getByText('Built-in guides'));
  send('PM-Kisan');
  await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent('Guide: PM-Kisan'));
  expect(requests).toHaveLength(2);
  fireEvent.click(screen.getByText('Gemini'));
  expect(screen.getByLabelText('Chat crop')).toHaveValue('');
  expect(screen.getByRole('log')).toBeEmptyDOMElement();
});

test.each([true, false])('home chat distinguishes AI replies from local guides (configured: %s)', async configured => {
  window.history.replaceState({}, '', '/');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 1 }, mode: 'local', aiConfigured: configured, aiProvider: configured ? 'Gemini' : null });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/chat') return json({ reply: 'Test AI reply' });
    throw new Error(url);
  });
  render(<App />);
  await screen.findByRole('link', { name: 'Profile' });
  const dialog = document.querySelector('dialog');
  dialog.showModal = () => dialog.setAttribute('open', '');
  fireEvent.click(screen.getByRole('button', { name: 'Open farm chat' }));
  fireEvent.change(screen.getByLabelText('Ask a farming question'), { target: { value: 'PM-Kisan' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent(configured ? 'AI: Test AI reply' : 'Guide: PM-Kisan Samman Nidhi'));
  expect(global.fetch.mock.calls.some(([url]) => url === '/api/chat')).toBe(configured);
  fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
  expect(screen.getByRole('log')).toBeEmptyDOMElement();
  fireEvent.change(screen.getByLabelText('Ask a farming question'), { target: { value: 'trac' } });
  fireEvent.click(screen.getByRole('button', { name: 'How do I rent a tractor?' }));
  await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent(configured ? 'Test AI reply' : 'Compare per-acre rates'));
  fireEvent.change(screen.getByLabelText('Ask a farming question'), { target: { value: 'What fertilizer is good for rice?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent(configured ? 'Test AI reply' : 'Start with a soil test'));
});

test('home search opens an active equipment suggestion using the keyboard', async () => {
  window.history.replaceState({}, '', '/');
  global.fetch = jest.fn(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/suggestions?q=tra') return json([{ title: 'Tractor 45 HP', kind: 'equipment' }]);
    if (url === '/api/products') return json([]);
    throw new Error(url);
  });
  render(<App />);
  const input = screen.getByRole('searchbox', { name: /Search farm supplies/ });
  fireEvent.change(input, { target: { value: 'tra' } });
  await screen.findByRole('option', { name: /Tractor 45 HP/ });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(await screen.findByRole('searchbox', { name: 'Search equipment' })).toHaveValue('Tractor 45 HP');
});

test('shared navigation changes the page and identifies the current route', async () => {
  window.history.replaceState({}, '', '/plants');
  render(<App />);

  await screen.findByRole('link', { name: 'Sign in' });
  const navigation = screen.getByRole('navigation', { name: 'Main navigation' });
  fireEvent.click(within(navigation).getByRole('link', { name: 'Home' }));
  fireEvent.click(screen.getByRole('link', { name: 'Crop guide' }));

  expect(screen.getByRole('heading', { level: 1, name: 'Crop guide' })).toBeInTheDocument();
  expect(within(navigation).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  expect(screen.getAllByRole('navigation')).toHaveLength(1);
});

test('weather warnings use local dates and thresholds, and one bell reminder follows the checked location', async () => {
  window.history.replaceState({}, '', '/');
  const report = {
    location: 'Salem', time: '2026-12-25T10:00', temperature: 35, wind: 20, humidity: 86, precipitation: 0,
    forecast: [
      { date: '2026-12-25', low: 18, high: 35, rain: 60, wind: 20 },
      { date: '2026-12-26', low: 19, high: 30, rain: 20, wind: 19 }
    ]
  };
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 1, ...areas[0] }, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/notifications') return json([]);
    if (url === '/api/weather?location=Salem&state=Tamil+Nadu') return json(report);
    if (url === '/api/weather?location=Pune&state=Maharashtra') return json({
      ...report, location: 'Pune', temperature: 34, wind: 19, humidity: 85,
      forecast: [{ date: '2026-12-26', low: 17, high: 36, rain: 90 }]
    });
    throw new Error(url);
  });
  render(<App />);
  const reminders = within((await screen.findByText('Farm reminders')).parentElement);
  expect(reminders.getByText(/High heat/)).toBeVisible();
  expect(reminders.getByText(/High humidity/)).toBeVisible();
  expect(reminders.getByText(/Rain likely/)).toBeVisible();
  expect(reminders.getByText(/Strong wind/)).toBeVisible();
  fireEvent.click(screen.getByText('Forecast · rain chance'));
  expect(screen.getByText(/Low rain chance/)).toBeVisible();
  fireEvent.click(await screen.findByRole('link', { name: 'Notifications (1)' }));
  expect(screen.getByText('Weather reminders · Salem')).toBeVisible();
  fireEvent.click(screen.getByText('Mark all as read'));
  expect(await screen.findByRole('link', { name: 'Notifications (0)' })).toBeInTheDocument();
  expect(global.fetch.mock.calls.some(([url]) => url === '/api/notifications/read')).toBe(false);
  fireEvent.click(screen.getByRole('link', { name: 'Home' }));
  await screen.findByText('Farm reminders');
  expect(screen.getByRole('link', { name: 'Notifications (0)' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Farm location'), { target: { value: '1' } });
  await screen.findByText('Pune · 34°C');
  expect(screen.queryByText('Farm reminders')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Notifications (0)' }));
  expect(await screen.findByText('No notifications yet.')).toBeVisible();
});

test('saved backup weather shows the timestamp without provider branding or fresh farm advice', async () => {
  window.history.replaceState({}, '', '/');
  const cachedAt = Date.now() - 3600000;
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/weather?location=Pune&state=') return json({
      location: 'Pune', source: 'WeatherAPI.com', stale: true, cachedAt,
      temperature: 40, humidity: 70, wind: 25, precipitation: 0, time: '2026-01-02T12:00',
      forecast: [{ date: '2026-01-02', low: 22, high: 40, rain: 90 }]
    });
    throw new Error(url);
  });
  render(<App />);
  fireEvent.change(screen.getByLabelText('Town in India'), { target: { value: 'Pune' } });
  fireEvent.click(screen.getByRole('button', { name: 'Check' }));
  expect(await screen.findByText(/Saved forecast from/)).toHaveTextContent(new Date(cachedAt).toLocaleString('en'));
  expect(screen.queryByText(/WeatherAPI\.com/i)).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Forecast · rain chance'));
  expect(screen.getByRole('link', { name: 'Data sources' })).toHaveAttribute('href', '/weather-sources.txt');
  expect(screen.queryByText('Farm reminders')).not.toBeInTheDocument();
});

test('a new town can be checked while the previous forecast is loading', async () => {
  window.history.replaceState({}, '', '/');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/weather?location=Pune&state=') return new Promise(() => {});
    if (url === '/api/weather?location=Salem&state=') return json({ location: 'Salem', time: '2026-12-22T14:00', temperature: 25, forecast: [] });
    throw new Error(url);
  });
  render(<App />);
  const input = screen.getByLabelText('Town in India');
  const check = screen.getByRole('button', { name: 'Check' });
  fireEvent.click(check);
  expect(input).toHaveFocus();
  expect(screen.getByText(/Type at least 2 letters/)).toBeInTheDocument();
  fireEvent.change(input, { target: { value: ' P ' } });
  fireEvent.click(check);
  expect(global.fetch.mock.calls.some(([url]) => url.startsWith('/api/weather?'))).toBe(false);
  fireEvent.change(input, { target: { value: 'Pune' } });
  expect(screen.queryByText(/Type at least 2 letters/)).not.toBeInTheDocument();
  fireEvent.click(check);
  expect(check).toBeDisabled();
  expect(check).toHaveTextContent('Checking');
  fireEvent.change(input, { target: { value: 'Salem' } });
  expect(check).toBeEnabled();
  fireEvent.click(check);
  expect(await screen.findByText(/Salem · 25°C/)).toBeInTheDocument();
});

test('choosing a weather suggestion keeps the forecast collapsed and does not change the farm district', async () => {
  window.history.replaceState({}, '', '/');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/weather/towns?q=Pun') return json([{ label: 'Pune', detail: 'Maharashtra', latitude: 18, longitude: 73 }]);
    if (url === '/api/weather?latitude=18&longitude=73') return json({
      time: '2026-12-22T14:00', temperature: 25,
      forecast: [{ date: '2026-12-22', low: 18, high: 28, rain: 10 }]
    });
    throw new Error(url);
  });
  render(<App />);
  fireEvent.change(screen.getByLabelText('Town in India'), { target: { value: 'Pun' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Pune Maharashtra' }));
  expect(await screen.findByText(/Pune, Maharashtra · 25°C/)).toBeInTheDocument();
  expect(screen.getByLabelText('Farm location')).toHaveValue('');
  const forecast = screen.getByText('Forecast · rain chance').closest('details');
  expect(forecast).not.toHaveAttribute('open');
  fireEvent.click(screen.getByText('Forecast · rain chance'));
  expect(forecast).toHaveAttribute('open');
  expect(within(forecast).getByText('18–28°C · 10%')).toBeVisible();
});

test('district detection stays local until confirmation and empty district prices show labelled state results', async () => {
  window.history.replaceState({}, '', '/');
  const getCurrentPosition = jest.fn(success => success({ coords: { latitude: 18.672, longitude: 78.099 } }));
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } });
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/areas') return json([{ district: 'Nizamabad', state: 'Telangana', stock: [] }, ...areas]);
    if (url === '/api/products' || url === '/api/market-highlights?state=Telangana&district=Nizamabad') return json([]);
    if (url === '/api/market-highlights?state=Telangana') return json([
      { commodity: 'Onion', market: 'Town', district: 'Hyderabad', date: '2026-12-26', modal: 2500 }
    ]);
    if (url === '/api/weather?location=Nizamabad&state=Telangana') return json({
      location: 'Nizamabad', time: '2026-12-26T14:00', temperature: 25, forecast: []
    });
    throw new Error(url);
  });
  render(<App />);
  await screen.findByRole('option', { name: 'Nizamabad, Telangana' });
  expect(getCurrentPosition).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Find nearby districts' }));
  const suggestion = await screen.findByRole('button', { name: 'Nizamabad, Telangana' });
  expect(screen.getByLabelText('Farm location')).toHaveValue('');
  expect(global.fetch.mock.calls.some(([url]) => url.includes('latitude') || url.includes('market-highlights'))).toBe(false);
  fireEvent.click(suggestion);
  expect(await screen.findByText(/Showing saved prices from other districts/)).toBeVisible();
  expect(screen.getByText('Town · Hyderabad')).toBeVisible();
  const services = screen.getByText(/Local farm services/);
  expect(services.closest('details')).not.toHaveAttribute('open');
  fireEvent.click(services);
  expect(screen.getByRole('link', { name: /Soil testing/ })).toHaveAttribute('href', 'https://nizamabad.telangana.gov.in/departments/agriculture/');
  expect(decodeURIComponent(screen.getByRole('link', { name: /Farm supply shops/ }).href)).toContain('Nizamabad, Telangana, India');
  expect(global.fetch.mock.calls.some(([url]) => url.includes('latitude') || url.startsWith('/api/prices'))).toBe(false);
});

test('distant positions do not replace a manually chosen district', async () => {
  window.history.replaceState({}, '', '/');
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
    getCurrentPosition: success => success({ coords: { latitude: 28.6, longitude: 77.2 } })
  } });
  render(<App />);
  await screen.findByRole('option', { name: 'Salem, Tamil Nadu' });
  fireEvent.change(screen.getByLabelText('Farm location'), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Find nearby districts' }));
  expect(await screen.findByText(/No supported town within 60 km/)).toBeVisible();
  expect(screen.getByLabelText('Farm location')).toHaveValue('0');
});

test('device location shows progress and requests weather only after coordinates arrive', async () => {
  window.history.replaceState({}, '', '/');
  let located;
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: jest.fn(success => { located = success; }) }
  });
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/weather?latitude=18.12&longitude=73.99') return json({
      location: '18.12, 73.99', time: '2026-12-22T14:00', temperature: 25, forecast: []
    });
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Use my location' }));
  expect(screen.getByRole('button', { name: 'Locating…' })).toBeDisabled();
  expect(global.fetch.mock.calls.some(([url]) => url.startsWith('/api/weather?'))).toBe(false);
  await act(async () => located({ coords: { latitude: 18.12345, longitude: 73.98765 } }));
  expect(await screen.findByText('18.12, 73.99 · 25°C')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Use my location' })).toBeEnabled();
});

test.each([
  [1, /Location permission is blocked/],
  [2, /Your device could not determine its location/],
  [3, /Finding your location timed out/],
  [null, /Device location is not supported/]
])('device location failure %s explains recovery without requesting weather', async (code, message) => {
  window.history.replaceState({}, '', '/');
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: code === null ? undefined : { getCurrentPosition: jest.fn((success, failure) => failure({ code })) }
  });
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Use my location' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.getByRole('button', { name: 'Use my location' })).toBeEnabled();
  expect(global.fetch.mock.calls.some(([url]) => url.startsWith('/api/weather?'))).toBe(false);
});

describe('Firebase phone sign-in', () => {
  const originalEnv = process.env;
  beforeEach(() => {
    process.env = { ...originalEnv, REACT_APP_FIREBASE_API_KEY: 'test', REACT_APP_FIREBASE_APP_ID: 'test',
      REACT_APP_FIREBASE_AUTH_DOMAIN: 'example.test', REACT_APP_FIREBASE_PROJECT_ID: 'farm-test' };
    global.fetch.mockImplementation(async url => {
      if (url === '/api/session') return json({ mode: 'firebase', googleEnabled: true, user: null });
      if (url === '/api/areas') return json(areas);
      if (url === '/api/auth/firebase') return json({ id: 1, name: '', phone: '+919000000000' });
      throw new Error(url);
    });
    window.history.replaceState({}, '', '/account');
  });
  afterEach(() => { process.env = originalEnv; });

  test('Google sign-in handles a blocked popup and exchanges a Firebase token without SMS', async () => {
    const { signInWithPopup, signInWithPhoneNumber } = await import('firebase/auth');
    signInWithPopup.mockRejectedValueOnce({ code: 'auth/popup-blocked' })
      .mockResolvedValueOnce({ user: { getIdToken: async () => 'google-token' } });
    render(<App />);
    const google = await screen.findByRole('button', { name: 'Continue with Google' });
    fireEvent.click(google);
    expect(await screen.findByRole('alert')).toHaveTextContent('Allow pop-ups');
    global.fetch.mockResolvedValueOnce(json({ id: 2, name: '', phone: null }));
    fireEvent.click(google);
    expect(await screen.findByText('Signed in with Google')).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith('/api/auth/firebase', expect.objectContaining({
      body: JSON.stringify({ token: 'google-token' })
    }));
    expect(signInWithPhoneNumber).not.toHaveBeenCalled();
  });

  test('incomplete web settings prevent a phone prompt', async () => {
    delete process.env.REACT_APP_FIREBASE_APP_ID;
    render(<App />);
    expect(await screen.findByText(/Phone login is not configured/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Mobile number/)).not.toBeInTheDocument();
  });

  test.each([
    ['auth/operation-not-allowed', 'SMS region policy for India (+91)'],
    ['auth/billing-not-enabled', 'Firebase billing is off']
  ])('a blocked SMS request explains %s without asking for a code', async (code, message) => {
    const { signInWithPhoneNumber } = await import('firebase/auth');
    signInWithPhoneNumber.mockRejectedValueOnce({ code });
    render(<App />);
    fireEvent.change(await screen.findByLabelText(/Mobile number/), { target: { value: '9000000000' } });
    fireEvent.click(screen.getByText('Send code'));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByLabelText('Six-digit code')).not.toBeInTheDocument();
    expect(screen.getByText('Send code')).toBeEnabled();
  });

  test('retrying a failed SMS request can show the code prompt without reloading', async () => {
    const { signInWithPhoneNumber } = await import('firebase/auth');
    signInWithPhoneNumber.mockRejectedValueOnce(new Error('Request failed')).mockResolvedValueOnce({ confirm: jest.fn() });
    render(<App />);
    fireEvent.change(await screen.findByLabelText(/Mobile number/), { target: { value: '9000000000' } });
    fireEvent.click(screen.getByText('Send code'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed');
    fireEvent.click(screen.getByText('Send code'));
    expect(await screen.findByLabelText('Six-digit code')).toHaveFocus();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Start again'));
    expect(screen.getByLabelText(/Mobile number/)).not.toHaveAttribute('readonly');
    expect(screen.getByText('Sign in or register')).toBeVisible();
  });

  test('an incorrect code can be corrected before exchanging the Firebase token', async () => {
    const { signInWithPhoneNumber } = await import('firebase/auth');
    const confirm = jest.fn().mockRejectedValueOnce({ code: 'auth/invalid-verification-code' })
      .mockResolvedValueOnce({ user: { getIdToken: async () => 'test-token' } });
    signInWithPhoneNumber.mockResolvedValueOnce({ confirm });
    render(<App />);
    fireEvent.change(await screen.findByLabelText(/Mobile number/), { target: { value: '9000000000' } });
    fireEvent.click(screen.getByText('Send code'));
    const code = await screen.findByLabelText('Six-digit code');
    expect(signInWithPhoneNumber).toHaveBeenCalledWith(expect.anything(), '+919000000000', expect.anything());
    fireEvent.change(code, { target: { value: '111111' } });
    fireEvent.click(screen.getByText('Verify code'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect code');
    expect(global.fetch).not.toHaveBeenCalledWith('/api/auth/firebase', expect.anything());
    fireEvent.change(code, { target: { value: '222222' } });
    fireEvent.click(screen.getByText('Verify code'));
    expect(await screen.findByLabelText('Name')).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith('/api/auth/firebase', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ token: 'test-token' })
    }));
  });
});

test('phone verification creates an account and saves a profile', async () => {
  window.history.replaceState({}, '', '/account');
  const user = { id: 1, phone: '+919000000000', name: '', state: '', district: '' };
  global.fetch.mockResolvedValueOnce(json({ mode: 'local', user: null }))
    .mockResolvedValueOnce(json(areas))
    .mockResolvedValueOnce(json({ id: 'challenge' }))
    .mockResolvedValueOnce(json(user))
    .mockResolvedValueOnce(json([]))
    .mockResolvedValueOnce(json({ ...user, name: 'Test Grower', state: 'Tamil Nadu', district: 'Salem' }));
  render(<App />);
  fireEvent.change(await screen.findByLabelText(/Mobile number/), { target: { value: '9000000000' } });
  fireEvent.click(screen.getByText('Send code'));
  fireEvent.change(await screen.findByLabelText('Six-digit code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByText('Verify code'));
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Test Grower' } });
  expect(screen.getByText('Still needed: State, District')).toBeVisible();
  fireEvent.click(screen.getByText('Continue'));
  fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Tamil Nadu' } });
  fireEvent.change(screen.getByLabelText('District'), { target: { value: 'Salem' } });
  expect(screen.getByText('Save your profile to continue.')).toBeVisible();
  fireEvent.click(screen.getByText('Continue'));
  fireEvent.click(screen.getByText('Save profile'));
  expect(await screen.findByText('Profile saved')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Sell a crop' })).toHaveAttribute('href', '/marketplace?sell=1');
  expect(screen.getByText('Save profile')).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: '   ' } });
  expect(screen.getByText('Save profile')).toBeDisabled();
  expect(screen.queryByText('Profile saved')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Maharashtra' } });
  expect(screen.getByLabelText('District').list.options[0].value).toBe('Pune');
  fireEvent.click(screen.getByText('Discard changes'));
  expect(screen.getByLabelText('Name')).toHaveValue('Test Grower');
  expect(screen.getByLabelText('State')).toHaveValue('Tamil Nadu');
  expect(screen.getByLabelText('District')).toHaveValue('Salem');
  expect(global.fetch).toHaveBeenCalledWith('/api/profile', expect.objectContaining({
    method: 'PUT', body: JSON.stringify({ name: 'Test Grower', state: 'Tamil Nadu', district: 'Salem' })
  }));
});

test('profile photo removal can be discarded and is only submitted on save', async () => {
  window.history.replaceState({}, '', '/account');
  const user = { id: 1, phone: null, name: 'Farmer', state: 'Tamil Nadu', district: 'Salem', hasProfilePhoto: 1 };
  const updates = [];
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ mode: 'firebase', user });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/notifications') return json([]);
    if (url === '/api/profile') {
      updates.push(JSON.parse(options.body));
      return json({ ...user, hasProfilePhoto: 0 });
    }
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByText('Remove photo'));
  expect(screen.queryByAltText('Profile photo')).toBeNull();
  fireEvent.click(screen.getByText('Discard changes'));
  expect(screen.getByAltText('Profile photo')).toHaveAttribute('src', '/api/profile/photo');
  expect(updates).toHaveLength(0);
  fireEvent.click(screen.getByText('Remove photo'));
  fireEvent.click(screen.getByText('Save profile'));
  await screen.findByText('Profile saved');
  expect(updates).toEqual([{ name: 'Farmer', state: 'Tamil Nadu', district: 'Salem', photo: null }]);
  expect(screen.queryByAltText('Profile photo')).toBeNull();
});

describe('unsaved form protection', () => {
  let user;
  let publishingFails;
  let previousBitmap;
  let canvas;
  let encode;
  let drawImage;
  beforeEach(() => {
    previousBitmap = global.createImageBitmap;
    global.createImageBitmap = jest.fn(async () => ({ width: 640, height: 480, close: jest.fn() }));
    drawImage = jest.fn();
    canvas = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage, fillRect: jest.fn() });
    encode = jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,/9j/YQ==');
    user = { id: 71, phone: '+919000000000', name: 'Test grower', state: 'Tamil Nadu', district: 'Salem' };
    publishingFails = false;
    window.history.replaceState({}, '', '/account');
    global.fetch.mockImplementation(async (url, options = {}) => {
      if (url === '/api/session') return json({ mode: 'local', user });
      if (url === '/api/areas') return json(areas);
      if (url === '/api/prices/states') return json({ states: [], configured: true });
      if (url === '/api/notifications' || url === '/api/bookings' || url.startsWith('/api/listings?')) return json([]);
      if (url === '/api/profile/photo') return { ok: true, headers: { get: () => 'image/jpeg' },
        blob: async () => new Blob(['saved'], { type: 'image/jpeg' }) };
      if (url === '/api/profile') {
        user = { ...user, ...JSON.parse(options.body) };
        return json(user);
      }
      if (url === '/api/logout') return json({ ok: true });
      if (url === '/api/listings') {
        if (publishingFails) throw new Error('Publishing failed. Please retry.');
        return json({ id: 3 });
      }
      throw new Error(url);
    });
  });
  afterEach(() => {
    global.createImageBitmap = previousBitmap;
    canvas.mockRestore();
    encode.mockRestore();
  });

  test('saved profile photos can be cropped without choosing a new file', async () => {
    user.hasProfilePhoto = 1;
    render(<App />);
    fireEvent.click(await screen.findByText('Crop / zoom'));
    fireEvent.change(await screen.findByLabelText('Zoom'), { target: { value: '2' } });
    fireEvent.click(screen.getByText('Apply crop'));
    expect(await screen.findByAltText('Photo preview')).toBeVisible();
    expect(drawImage.mock.calls[0].slice(1, 5)).toEqual([160, 120, 320, 240]);
    expect(global.fetch.mock.calls.some(([url]) => url === '/api/profile')).toBe(false);
  });

  test('profile photo cropping previews changes and uploads only on Save profile', async () => {
    render(<App />);
    fireEvent.change(await screen.findByLabelText(/Profile photo ·/), { target: { files: [new File(['photo'], 'profile.jpg', { type: 'image/jpeg' })] } });
    expect(await screen.findByAltText('Photo preview')).toHaveAttribute('src', 'data:image/jpeg;base64,/9j/YQ==');
    expect(screen.getByText(/Photo changes are not saved yet/)).toBeVisible();
    expect(global.fetch.mock.calls.some(([url]) => url === '/api/profile')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Crop / zoom' }));
    expect(screen.getByRole('button', { name: 'Save profile' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Crop shape'), { target: { value: 'square' } });
    fireEvent.change(screen.getByLabelText('Zoom'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Horizontal position'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Vertical position'), { target: { value: '0' } });
    encode.mockReturnValue('data:image/jpeg;base64,/9j/Yg==');
    fireEvent.click(screen.getByRole('button', { name: 'Apply crop' }));
    await waitFor(() => expect(screen.getByAltText('Photo preview')).toHaveAttribute('src', 'data:image/jpeg;base64,/9j/Yg=='));
    expect(drawImage).toHaveBeenLastCalledWith(expect.anything(), 400, 0, 240, 240, 0, 0, 240, 240);
    fireEvent.click(screen.getByRole('button', { name: 'Crop / zoom' }));
    fireEvent.change(screen.getByLabelText('Zoom'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel crop' }));
    expect(screen.getByAltText('Photo preview')).toHaveAttribute('src', 'data:image/jpeg;base64,/9j/Yg==');
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByText('Profile saved')).toBeVisible();
    expect(global.fetch).toHaveBeenCalledWith('/api/profile', expect.objectContaining({ method: 'PUT',
      body: JSON.stringify({ name: 'Test grower', state: 'Tamil Nadu', district: 'Salem', photo: '/9j/Yg==' }) }));
    expect(screen.queryByText(/Photo changes are not saved yet/)).not.toBeInTheDocument();
  });

  test.each([['crop', '/marketplace?sell=1', 'Crop name', 'Crop photo', 'Sell a crop'],
    ['equipment', '/tools?sell=1', 'Service name', 'Equipment photo', 'Offer a service']])(
    '%s photos are retained only with opt-in, restored on reopening, and removed on opt-out or discard',
    async (kind, path, title, label, reopen) => {
      window.history.replaceState({}, '', path);
      render(<App />);
      fireEvent.change(await screen.findByLabelText(title), { target: { value: 'Photo draft' } });
      if (kind === 'crop') fireEvent.click(screen.getByText('Show all fields'));
      const select = () => fireEvent.change(screen.getByLabelText(new RegExp(`${label} \\(`)), {
        target: { files: [new File(['photo'], 'listing.jpg', { type: 'image/jpeg' })] }
      });
      select();
      await screen.findByAltText('Photo preview');
      const key = `farmListingDraft:71:${kind}`;
      const retention = /Keep this photo in my draft/;
      expect(screen.getByLabelText(retention)).not.toBeChecked();
      expect(JSON.parse(sessionStorage.getItem(key))).not.toHaveProperty('photo');
      fireEvent.click(screen.getByLabelText(retention));
      expect(JSON.parse(sessionStorage.getItem(key)).photo).toBe('/9j/YQ==');
      fireEvent.click(screen.getByRole('button', { name: 'Close form' }));
      fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Leave without saving' }));
      fireEvent.click(screen.getByRole('button', { name: reopen }));
      if (kind === 'crop') fireEvent.click(screen.getByText('Show all fields'));
      expect(await screen.findByAltText('Photo preview')).toHaveAttribute('src', 'data:image/jpeg;base64,/9j/YQ==');
      expect(screen.getByLabelText(retention)).toBeChecked();
      fireEvent.click(screen.getByLabelText(retention));
      expect(JSON.parse(sessionStorage.getItem(key))).not.toHaveProperty('photo');
      fireEvent.click(screen.getByLabelText(retention));
      fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
      expect(JSON.parse(sessionStorage.getItem(key))).not.toHaveProperty('photo');
      select();
      await screen.findByAltText('Photo preview');
      expect(screen.getByLabelText(retention)).not.toBeChecked();
      fireEvent.click(screen.getByLabelText(retention));
      fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }));
      expect(sessionStorage.getItem(key)).toBeNull();
      expect(screen.queryByAltText('Photo preview')).not.toBeInTheDocument();
    });

  test('photo draft storage failure preserves text and the current preview without claiming it was retained', async () => {
    window.history.replaceState({}, '', '/marketplace?sell=1');
    const setItem = Storage.prototype.setItem;
    const storage = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
      if (key.startsWith('farmListingDraft:') && JSON.parse(value).photo) throw new DOMException('Full', 'QuotaExceededError');
      return setItem.call(this, key, value);
    });
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(<App />);
      fireEvent.change(await screen.findByLabelText('Crop name'), { target: { value: 'Keep text' } });
      fireEvent.click(screen.getByText('Show all fields'));
      fireEvent.change(screen.getByLabelText(/Crop photo \(/), { target: { files: [new File(['photo'], 'crop.jpg', { type: 'image/jpeg' })] } });
      await screen.findByAltText('Photo preview');
      fireEvent.click(screen.getByLabelText(/Keep this photo in my draft/));
      expect(await within(screen.getByRole('form', { name: 'New listing' })).findByRole('alert')).toHaveTextContent('Draft could not be saved');
      expect(screen.queryByText(/Photo kept in this tab/)).not.toBeInTheDocument();
      expect(JSON.parse(sessionStorage.getItem('farmListingDraft:71:crop'))).toMatchObject({ values: { title: 'Keep text' } });
      expect(JSON.parse(sessionStorage.getItem('farmListingDraft:71:crop'))).not.toHaveProperty('photo');
      expect(screen.getByAltText('Photo preview')).toBeVisible();
    } finally {
      storage.mockRestore();
      warning.mockRestore();
    }
  });

  test('invalid photo replacement keeps the previous preview and opt-in draft intact', async () => {
      window.history.replaceState({}, '', '/marketplace?sell=1');
      const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        render(<App />);
        const input = await screen.findByLabelText(/Crop photo \(/);
        fireEvent.click(screen.getByText('Show all fields'));
        fireEvent.change(input, { target: { files: [new File(['photo'], 'crop.jpg', { type: 'image/jpeg' })] } });
        await screen.findByAltText('Photo preview');
        fireEvent.click(screen.getByLabelText(/Keep this photo in my draft/));
        fireEvent.change(input, { target: { files: [new File(['text'], 'invalid.txt', { type: 'text/plain' })] } });
        expect(await within(screen.getByRole('form', { name: 'New listing' })).findByRole('alert')).toHaveTextContent('Could not prepare this photo');
        expect(screen.getByAltText('Photo preview')).toHaveAttribute('src', 'data:image/jpeg;base64,/9j/YQ==');
        expect(JSON.parse(sessionStorage.getItem('farmListingDraft:71:crop')).photo).toBe('/9j/YQ==');
        expect(screen.getByRole('button', { name: 'Publish listing' })).toBeEnabled();
      } finally {
        warning.mockRestore();
      }
    });

  test('damaged retained photos restore listing text with a warning, not a broken image', async () => {
      window.history.replaceState({}, '', '/marketplace?sell=1');
      const first = render(<App />);
      fireEvent.change(await screen.findByLabelText('Crop name'), { target: { value: 'Recover this listing' } });
      const key = 'farmListingDraft:71:crop';
      sessionStorage.setItem(key, JSON.stringify({ ...JSON.parse(sessionStorage.getItem(key)), photo: 'invalid image' }));
      first.unmount();
      const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        render(<App />);
        expect(await within(await screen.findByRole('form', { name: 'New listing' })).findByRole('alert')).toHaveTextContent('Saved listing draft could not be restored');
        expect(screen.getByLabelText('Crop name')).toHaveValue('Recover this listing');
        expect(screen.queryByAltText('Photo preview')).not.toBeInTheDocument();
        expect(JSON.parse(sessionStorage.getItem(key))).not.toHaveProperty('photo');
        expect(warning).toHaveBeenCalledWith('Cannot restore listing photo', expect.any(Error));
      } finally {
        warning.mockRestore();
      }
  });

  test('profile edits warn on navigation and reload, and Stay or Escape preserves the entered values', async () => {
    render(<App />);
    const name = await screen.findByLabelText('Name');
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    fireEvent.change(name, { target: { value: 'Unsaved name' } });
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
    const tools = within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: 'Tools' });
    fireEvent.click(tools);
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Stay on page' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Unsaved name');
    expect(window.location.pathname).toBe('/account');
    expect(sessionStorage.getItem('farmListingDraft:71:crop')).toBeNull();
    expect(sessionStorage.getItem('farmListingDraft:71:equipment')).toBeNull();
    fireEvent.click(tools);
    fireEvent.keyDown(await screen.findByRole('alertdialog'), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Unsaved name');
    fireEvent.click(tools);
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Leave without saving' }));
    expect(await screen.findByRole('heading', { name: 'Equipment hire' })).toBeVisible();
    const left = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(left);
    expect(left.defaultPrevented).toBe(false);
  });

  test('retained photos are isolated between accounts and crop/equipment drafts', async () => {
    window.history.replaceState({}, '', '/marketplace?sell=1');
    const first = render(<App />);
    fireEvent.change(await screen.findByLabelText(/Crop photo \(/), { target: { files: [new File(['photo'], 'crop.jpg', { type: 'image/jpeg' })] } });
    await screen.findByAltText('Photo preview');
    fireEvent.click(screen.getByLabelText(/Keep this photo in my draft/));
    first.unmount();
    user = { ...user, id: 72 };
    const other = render(<App />);
    await screen.findByLabelText('Crop name');
    expect(screen.queryByAltText('Photo preview')).not.toBeInTheDocument();
    expect(sessionStorage.getItem('farmListingDraft:72:crop')).toBeNull();
    other.unmount();
    user = { ...user, id: 71 };
    window.history.replaceState({}, '', '/tools?sell=1');
    render(<App />);
    await screen.findByLabelText('Service name');
    expect(screen.queryByAltText('Photo preview')).not.toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem('farmListingDraft:71:crop')).photo).toBe('/9j/YQ==');
    expect(sessionStorage.getItem('farmListingDraft:71:equipment')).toBeNull();
  });

  test('saved and discarded profile changes no longer block navigation', async () => {
    render(<App />);
    fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Saved grower' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByText('Profile saved')).toBeVisible();
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: 'Tools' }));
    expect(await screen.findByRole('heading', { name: 'Equipment hire' })).toBeVisible();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Profile', exact: true }));
    fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Discard this' } });
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Saved grower');
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: 'Tools' }));
    expect(await screen.findByRole('heading', { name: 'Equipment hire' })).toBeVisible();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('sign-out asks before dropping edits and clears only this account’s listing drafts', async () => {
    sessionStorage.setItem('farmListingDraft:71:crop', 'current crop');
    sessionStorage.setItem('farmListingDraft:71:equipment', JSON.stringify({ photo: '/9j/YQ==' }));
    sessionStorage.setItem('farmListingDraft:72:crop', 'other account');
    render(<App />);
    fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Unsaved name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Stay on page' }));
    expect(global.fetch.mock.calls.some(([url]) => url === '/api/logout')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Leave without saving' }));
    expect(await screen.findByRole('heading', { name: 'Sign in or register' })).toBeVisible();
    expect(sessionStorage.getItem('farmListingDraft:71:crop')).toBeNull();
    expect(sessionStorage.getItem('farmListingDraft:71:equipment')).toBeNull();
    expect(sessionStorage.getItem('farmListingDraft:72:crop')).toBe('other account');
  });

  test('closing a service form preserves public text but never restores consent, and Discard clears it', async () => {
    window.history.replaceState({}, '', '/tools?sell=1');
    render(<App />);
    fireEvent.change(await screen.findByLabelText('Service name'), { target: { value: 'Tractor work draft' } });
    fireEvent.change(screen.getByLabelText('Tool or attachment'), { target: { value: 'tractor' } });
    fireEvent.change(screen.getByLabelText('Charge by'), { target: { value: 'hour' } });
    fireEvent.change(screen.getByLabelText('₹ per hour including operator'), { target: { value: '750' } });
    fireEvent.click(screen.getByLabelText(/Register me as an operator/));
    fireEvent.click(screen.getByRole('button', { name: 'Close form' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Leave without saving' }));
    expect(screen.queryByRole('form', { name: 'New listing' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Offer a service' }));
    expect(await screen.findByText('Listing draft restored for this account.')).toBeVisible();
    expect(screen.getByLabelText('Service name')).toHaveValue('Tractor work draft');
    expect(screen.getByLabelText('Tool or attachment')).toHaveValue('tractor');
    expect(screen.getByLabelText('Charge by')).toHaveValue('hour');
    expect(screen.getByLabelText('₹ per hour including operator')).toHaveValue(750);
    expect(screen.getByLabelText(/Register me as an operator/)).not.toBeChecked();
    const saved = JSON.parse(sessionStorage.getItem('farmListingDraft:71:equipment'));
    expect(saved.values).not.toHaveProperty('consent');
    expect(saved.values).not.toHaveProperty('operatorConsent');
    expect(saved.values).not.toHaveProperty('equipmentPhoto');
    fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }));
    expect(screen.getByLabelText('Service name')).toHaveValue('');
    expect(sessionStorage.getItem('farmListingDraft:71:equipment')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close form' }));
    expect(screen.queryByRole('form', { name: 'New listing' })).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('failed publishing keeps the listing draft and successful publishing clears it', async () => {
    window.history.replaceState({}, '', '/marketplace?sell=1');
    publishingFails = true;
    render(<App />);
    fireEvent.change(await screen.findByLabelText('Crop name'), { target: { value: 'Rice draft' } });
    fireEvent.change(screen.getByLabelText('Crop type'), { target: { value: 'paddy' } });
    fireEvent.click(screen.getByText('Continue'));
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText('₹ per unit'), { target: { value: '35' } });
    fireEvent.click(screen.getByText('Continue'));
    fireEvent.change(screen.getByLabelText(/Crop photo \(/), { target: { files: [new File(['photo'], 'crop.jpg', { type: 'image/jpeg' })] } });
    await screen.findByAltText('Photo preview');
    fireEvent.click(screen.getByLabelText(/Keep this photo in my draft/));
    fireEvent.click(screen.getByRole('button', { name: 'Publish listing' }));
    expect(await within(screen.getByRole('form', { name: 'New listing' })).findByRole('alert')).toHaveTextContent('Publishing failed. Please retry.');
    expect(JSON.parse(sessionStorage.getItem('farmListingDraft:71:crop')).values.title).toBe('Rice draft');
    expect(JSON.parse(sessionStorage.getItem('farmListingDraft:71:crop')).photo).toBe('/9j/YQ==');
    publishingFails = false;
    fireEvent.click(screen.getByRole('button', { name: 'Publish listing' }));
    expect(await screen.findByText('Listing published.')).toBeVisible();
    expect(sessionStorage.getItem('farmListingDraft:71:crop')).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Profile', exact: true }));
    expect(await screen.findByLabelText('Name')).toBeVisible();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('listing drafts survive remounts without photos and are isolated between accounts and listing kinds', async () => {
    window.history.replaceState({}, '', '/marketplace?sell=1');
    const first = render(<App />);
    fireEvent.change(await screen.findByLabelText('Crop name'), { target: { value: 'Crop draft' } });
    fireEvent.change(screen.getByLabelText(/Crop photo/), { target: { files: [new File(['image'], 'crop.jpg', { type: 'image/jpeg' })] } });
    expect(sessionStorage.getItem('farmListingDraft:71:equipment')).toBeNull();
    expect(sessionStorage.getItem('farmListingDraft:71:crop')).not.toContain('image/jpeg');
    first.unmount();
    const restored = render(<App />);
    expect(await screen.findByText('Listing draft restored for this account.')).toBeVisible();
    expect(screen.getByLabelText('Crop name')).toHaveValue('Crop draft');
    expect(screen.getByLabelText(/Crop photo/).files).toHaveLength(0);
    restored.unmount();
    user = { ...user, id: 72 };
    render(<App />);
    expect(await screen.findByLabelText('Crop name')).toHaveValue('');
    expect(screen.queryByText('Listing draft restored for this account.')).not.toBeInTheDocument();
  });

  test('damaged listing drafts show recovery feedback instead of breaking the form', async () => {
    window.history.replaceState({}, '', '/marketplace?sell=1');
    sessionStorage.setItem('farmListingDraft:71:crop', '{"version":1,"values":null}');
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(<App />);
      expect(await screen.findByRole('alert')).toHaveTextContent('Saved listing draft could not be restored.');
      expect(screen.getByLabelText('Crop name')).toHaveValue('');
      expect(sessionStorage.getItem('farmListingDraft:71:crop')).toBeNull();
      expect(warning).toHaveBeenCalledWith('Cannot restore listing draft', expect.any(Error));
    } finally {
      warning.mockRestore();
    }
  });

  test('unavailable draft storage warns without losing the current form edits', async () => {
    window.history.replaceState({}, '', '/marketplace?sell=1');
    const setItem = Storage.prototype.setItem;
    const storage = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
      if (key.startsWith('farmListingDraft:')) throw new DOMException('Storage full', 'QuotaExceededError');
      return setItem.call(this, key, value);
    });
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(<App />);
      fireEvent.change(await screen.findByLabelText('Crop name'), { target: { value: 'Keep this draft open' } });
      expect(await within(screen.getByRole('form', { name: 'New listing' })).findByRole('alert')).toHaveTextContent('Draft could not be saved in this browser.');
      fireEvent.click(screen.getByRole('link', { name: 'Profile', exact: true }));
      fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Stay on page' }));
      expect(screen.getByLabelText('Crop name')).toHaveValue('Keep this draft open');
      expect(warning).toHaveBeenCalledWith('Cannot save listing draft', expect.any(Error));
    } finally {
      storage.mockRestore();
      warning.mockRestore();
    }
  });
});

test('a saved theme applies when opening a catalog page directly', async () => {
  localStorage.setItem('darkMode', 'true');
  window.history.replaceState({}, '', '/crops');

  render(<App />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());

  expect(document.body).toHaveClass('dark-mode');
  expect(screen.getByRole('heading', { name: 'Crop guide' })).toBeInTheDocument();
});

test('admin previews an announcement and explicitly confirms before publishing', async () => {
  window.history.replaceState({}, '', '/admin');
  Object.defineProperty(window, 'crypto', { configurable: true, value: { randomUUID: () => '00000000-0000-4000-8000-000000000001' } });
  const sends = [];
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ user: { id: 1, admin: true, phone: null }, mode: 'firebase' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/admin/announcements') {
      sends.push(JSON.parse(options.body));
      return json({ recipients: 8 });
    }
    if (url === '/api/admin/overview') return json({});
    if (url.startsWith('/api/admin/analytics?')) return json({ daily: [] });
    if (url.startsWith('/api/admin/orders?')) return json({ orders: [] });
    if (url.startsWith('/api/admin/users?')) return json({ users: [] });
    return json([]);
  });
  render(<App />);
  const input = await screen.findByLabelText('Announcement message');
  fireEvent.change(input, { target: { value: 'Market opening' } });
  fireEvent.click(screen.getByText('Preview announcement'));
  expect(screen.getByText('Market opening')).toBeVisible();
  expect(sends).toHaveLength(0);
  fireEvent.click(screen.getByText('Confirm and send to all'));
  expect(await screen.findByText('Accounts notified: 8')).toBeVisible();
  expect(sends).toEqual([{ message: 'Market opening', confirmed: true, requestId: expect.any(String) }]);
});

test('notifications pause offline and refresh on reconnect', async () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'onLine');
  let online = false;
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online });
  try {
    global.fetch.mockImplementation(async url => {
      if (url === '/api/session') return json({ mode: 'local', user: { id: 3 } });
      if (url === '/api/areas' || url === '/api/notifications') return json([]);
      throw new Error(url);
    });
    render(<App />);
    await screen.findByRole('link', { name: /Notifications/ });
    expect(global.fetch.mock.calls.some(([url]) => url === '/api/notifications')).toBe(false);
    online = true;
    fireEvent(window, new Event('online'));
    await screen.findByRole('link', { name: 'Notifications (0)' });
    expect(global.fetch.mock.calls.filter(([url]) => url === '/api/notifications')).toHaveLength(1);
  } finally {
    if (original) Object.defineProperty(navigator, 'onLine', original);
    else delete navigator.onLine;
  }
});

test('the bell shows unread orders and marks only the displayed notifications read', async () => {
  const rows = [
    { id: 9, audience: 'announcement', announcement: 'Market opening', createdAt: 2500, readAt: null },
    { id: 8, audience: 'seller', stage: 'placed', orderId: 2, createdAt: 2000, readAt: null },
    { id: 7, audience: 'buyer', stage: 'dispatched', orderId: 1, createdAt: 1000, readAt: null },
    { id: 6, audience: 'demo', stage: 'cancelled', orderId: 1, createdAt: 500, readAt: 600 }
  ];
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ mode: 'firebase', user: { id: 3 } });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/notifications') return json(rows.map(row => ({ ...row })));
    if (url === '/api/notifications/read' && options.method === 'PATCH') {
      rows.unshift({ id: 10, audience: 'buyer', stage: 'delivered', orderId: 1, createdAt: 3000, readAt: null });
      for (const row of rows) if (row.id <= JSON.parse(options.body).through) row.readAt = 4000;
      return json({ ok: true });
    }
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('link', { name: 'Notifications (3)' }));
  expect(screen.getByText('Market opening').closest('a')).toBeNull();
  expect(screen.getByRole('link', { name: /New customer order #2/ })).toHaveAttribute('href', '/dealer');
  expect(screen.getByRole('link', { name: /Order dispatched #1/ })).toHaveAttribute('href', '/orders');
  expect(screen.getByText('Test · Order cancelled #1')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Mark all as read'));
  expect(await screen.findByRole('link', { name: 'Notifications (1)' })).toBeInTheDocument();
  expect(screen.getByText('Order delivered #1')).toBeInTheDocument();
});

test('dealer COD requires consent, opens buyer tracking and allows cancellation before dispatch', async () => {
  const original = Object.getOwnPropertyDescriptor(window, 'crypto');
  Object.defineProperty(window, 'crypto', { configurable: true, value: { randomUUID: () => '00000000-0000-4000-8000-000000000001' } });
  try {
    window.history.replaceState({}, '', '/fertilizers');
    sessionStorage.setItem('dealerPin', '507001');
    const item = { id: 2, dealerId: 7, name: 'Compost', pack: '5 kg', shop: 'Dealer A', kind: 'fertilizer',
      price: 180, quantity: 5, updatedAt: Date.now(), checkoutEnabled: true };
    let order;
    global.fetch.mockImplementation(async (url, options) => {
      if (url === '/api/session') return json({ user: { id: 9 }, mode: 'firebase' });
      if (url === '/api/areas') return json(areas);
      if (['/api/orders', '/api/favourites', '/api/products', '/api/recent-purchases'].includes(url)) return json([]);
      if (url === '/api/dealer-products?pin=507001') return json([item]);
      if (url === '/api/dealer-orders' && options.method === 'POST') {
        order = { ...JSON.parse(options.body), id: 11, status: 'placed', placedAt: Date.now(), total: 360, shop: item.shop };
        return json({ id: order.id });
      }
      if (url === '/api/dealer-orders') return json([order]);
      if (url === '/api/dealer-orders/11' && JSON.parse(options.body).status === 'cancelled') {
        order = { ...order, status: 'cancelled', cancelledAt: Date.now() };
        return json({ status: order.status });
      }
      throw new Error(url);
    });
    render(<App />);
    fireEvent.click(await screen.findByText(/Buy now/));
    fireEvent.change(screen.getByLabelText('Packs'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Delivery address'), { target: { value: 'Test farm' } });
    fireEvent.click(screen.getByText(/Place COD order.*360/));
    expect(order).toBeUndefined();
    fireEvent.click(screen.getByLabelText(/Share my phone/));
    fireEvent.click(screen.getByText(/Place COD order.*360/));
    expect(await screen.findByText('Order placed')).toBeInTheDocument();
    expect(screen.getByText(/Test farm · 507001/)).not.toBeVisible();
    fireEvent.click(screen.getByText('Delivery address'));
    expect(screen.getByText(/Test farm · 507001/)).toBeVisible();
    expect(order).toMatchObject({ productId: 2, quantity: 2, consent: true, address: 'Test farm', pin: '507001' });
    expect(screen.queryByText('Confirm order')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Cancel order'));
    fireEvent.click(screen.getByText('Confirm'));
    expect(await screen.findByText('Cancelled')).toHaveAttribute('role', 'status');
    expect(screen.queryByText('Cancel order')).not.toBeInTheDocument();
  } finally {
    if (original) Object.defineProperty(window, 'crypto', original);
    else delete window.crypto;
  }
});

test('dealer dashboard advances confirmed orders and removes cancellation after dispatch', async () => {
  window.history.replaceState({}, '', '/dealer');
  let order = { id: 11, status: 'confirmed', placedAt: 1000, confirmedAt: 2000, shop: 'Farm', name: 'Compost',
    pack: '1 kg', quantity: 2, total: 200, address: 'Test farm', pin: '507001', phone: '+919000000000' };
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ user: { id: 7 }, mode: 'firebase' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/dealer') return json({ dealer: { active: true, pins: ['507001'], shop: 'Farm', kind: 'fertilizer' },
      orders: [order], stock: [], reviewEnabled: true });
    if (url === '/api/dealer-orders/11' && JSON.parse(options.body).status === 'dispatched') {
      order = { ...order, status: 'dispatched', dispatchedAt: 3000 };
      return json({ status: order.status });
    }
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByText('Mark dispatched'));
  fireEvent.click(screen.getByText('Confirm'));
  expect(await screen.findByText('Mark delivered')).toBeInTheDocument();
  expect(screen.queryByText('Cancel order')).not.toBeInTheDocument();
});

test('shared dealer products require a recipient PIN and do not substitute unrelated stock', async () => {
  window.history.replaceState({}, '', '/fertilizers?stock=3');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/products') return json([]);
    if (url === '/api/dealer-products?pin=507001') return json([{ id: 2, name: 'Other' }]);
    if (url === '/api/dealer-products?pin=507002') return json([
      { id: 3, dealerId: 7, name: 'Compost', pack: '5 kg', shop: 'Dealer A', kind: 'fertilizer', price: 180, quantity: 5, updatedAt: Date.now() }
    ]);
    throw new Error(url);
  });
  render(<App />);
  const pin = await screen.findByLabelText('Delivery PIN code');
  expect(pin).toHaveValue('');
  fireEvent.change(pin, { target: { value: '507001' } });
  fireEvent.click(screen.getByText('Check stock'));
  expect(await screen.findByText(/Shared product unavailable/)).toBeVisible();
  fireEvent.change(pin, { target: { value: '507002' } });
  fireEvent.click(screen.getByText('Check stock'));
  expect(await screen.findByText('Compost · 5 kg')).toBeVisible();
  expect(screen.getByText('Sign in to contact dealer')).toHaveAttribute('href', '/account?next=fertilizers&stock=3');
});

test('PIN search keeps dealer contact separate from the demo cart', async () => {
  window.history.replaceState({}, '', '/fertilizers');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 9 }, mode: 'firebase' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/favourites' || url === '/api/products' || url === '/api/recent-purchases') return json([]);
    if (url === '/api/dealer-products?pin=507001') return json([{
      id: 2, dealerId: 7, name: 'Compost', pack: '5 kg', shop: 'Dealer A', kind: 'fertilizer', price: 180, quantity: 5, updatedAt: Date.now(), hasPhoto: 1, crops: ['cotton']
    }]);
    if (url === '/api/dealer-products/2/contact?pin=507001') return json({ phone: '+919000000001' });
    if (url === '/api/dealer-products?pin=507002') return json([]);
    throw new Error(url);
  });
  render(<App />);
  const pin = await screen.findByLabelText('Delivery PIN code');
  fireEvent.change(pin, { target: { value: '507001' } });
  fireEvent.click(screen.getByRole('button', { name: 'Check stock' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Contact dealer' }));
  expect(screen.getByAltText('Compost')).toHaveAttribute('src', '/api/dealer-products/2/photo?pin=507001');
  expect(screen.getByText('Licence manually reviewed')).toBeInTheDocument();
  expect(screen.queryByText(/Buy now/)).not.toBeInTheDocument();
  expect(screen.getByText('Matching products: 1 · PIN 507001')).toBeInTheDocument();
  fireEvent.click(screen.getByText(/Crop input guide/));
  expect(screen.getByRole('group', { name: /Crop input guide/ })).toHaveAttribute('tabindex', '0');
  fireEvent.click(screen.getByText(/Crop input guide/));
  fireEvent.click(screen.getByRole('button', { name: 'Chilli' }));
  expect(screen.getByText(/Crop input guide/).closest('details')).toHaveAttribute('open');
  expect(screen.getByRole('group', { name: /Crop input guide/ })).not.toHaveAttribute('tabindex');
  expect(screen.getByRole('img', { name: 'Spinetoram 11.7% SC' })).toBeInTheDocument();
  expect(screen.queryByText('TNAU Cotton Plus')).toBeNull();
  expect(screen.queryByAltText('Compost')).toBeNull();
  expect(screen.queryByText('Demo shop')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Show all stock for this PIN' }));
  expect(screen.getByAltText('Compost')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Cotton' }));
  expect(screen.getByRole('img', { name: 'TNAU Cotton Plus' })).toBeInTheDocument();
  expect(screen.queryByText('Spinetoram 11.7% SC')).toBeNull();
  expect(screen.getByText(/Label crops reported by dealer: Cotton/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Contact dealer' }));
  expect(screen.getByRole('link', { name: /View shop/ })).toHaveAttribute('href', '/dealers/7?pin=507001');
  expect(await screen.findByRole('link', { name: /919000000001/ })).toHaveAttribute('href', 'tel:+919000000001');
  expect(screen.queryByRole('button', { name: /Add Compost/ })).toBeNull();
  fireEvent.change(pin, { target: { value: '507002' } });
  expect(screen.queryByText(/Dealer A/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Check stock' }));
  expect(await screen.findByRole('link', { name: /Explore seeds and supplies/ })).toHaveAttribute('href', '/plants');
  sessionStorage.removeItem('dealerPin');
});

test('editing an approved rating hides it from the dealer profile until moderated again', async () => {
  window.history.replaceState({}, '', '/dealers/7?pin=507001');
  let pending = false;
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ user: { id: 9 }, mode: 'firebase' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/dealers/7?pin=507001') return json({
      shop: 'Example shop', kind: 'fertilizer', products: [{ id: 2, shop: 'Example shop', kind: 'fertilizer',
        name: 'Compost', pack: '5 kg', price: 180, quantity: 4, rating: 5, reviewCount: 1, updatedAt: Date.now() }]
    });
    if (url === '/api/dealer-products/2/reviews?pin=507001') {
      if (options.method === 'PUT') {
        pending = JSON.parse(options.body).rating === 3;
        return json({ status: 'pending' });
      }
      const mine = { rating: pending ? 3 : 5, comment: 'Good pack', status: pending ? 'pending' : 'approved', updatedAt: Date.now() };
      return json({ reviews: pending ? [] : [mine], mine, canReview: true, reviewEnabled: true });
    }
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: /Reviews \(1\)/ }));
  expect(await screen.findByText('Purchase unverified')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Rating'), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
  expect(await screen.findByText('Awaiting approval')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reviews (0)' }));
  expect(screen.getByRole('button', { name: 'Reviews (0)', expanded: false })).toBeInTheDocument();
});

test('dealer reviews distinguish delivery records and keep ratings attached when sorted', async () => {
  window.history.replaceState({}, '', '/dealers/7?pin=507001');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/dealers/7?pin=507001') return json({
      shop: 'Example shop', kind: 'fertilizer', products: [{ id: 2, kind: 'fertilizer',
        name: 'Compost', pack: '5 kg', price: 180, quantity: 4, rating: 3, reviewCount: 2, updatedAt: 1000 }]
    });
    if (url === '/api/dealer-products/2/reviews?pin=507001') return json({ reviews: [
      { rating: 5, comment: 'Good pack', updatedAt: 2000, deliveryMatched: 0 },
      { rating: 1, comment: 'Damaged pack', updatedAt: 1000, deliveryMatched: 1 }
    ] });
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: /Reviews \(2\)/ }));
  fireEvent.change(await screen.findByLabelText('Sort reviews'), { target: { value: 'low' } });
  const reviews = document.querySelectorAll('.dealer-review');
  expect(reviews[0]).toHaveTextContent('Damaged pack');
  expect(reviews[0]).toHaveTextContent('Delivered order matched');
  expect(reviews[1]).toHaveTextContent('Purchase unverified');
});

test('dealer registration sends affirmative contact consent and individual delivery PINs', async () => {
  window.history.replaceState({}, '', '/dealer');
  const applications = [];
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ mode: 'local', user: { id: 1, name: 'Test dealer' } });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/dealer' && options.method === 'POST') {
      applications.push(JSON.parse(options.body));
      return json({ status: 'pending' });
    }
    if (url === '/api/dealer') return json({ dealer: applications.length ? { ...applications[0], status: 'pending' } : null, stock: [] });
    throw new Error(url);
  });
  render(<App />);
  await screen.findByText('Register your shop');
  for (const [label, value] of [['Shop name', 'Test'], ['Registered shop address', 'Test address'],
    ['Licence number', 'TEST'], ['Issuing authority', 'Test issuer'], ['Licence expiry', '2099-01-01'],
    ['Delivery PIN codes, separated by commas', '507001, 507002']]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByLabelText(/Signed-in farmers may call me/));
  fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
  expect(await screen.findByText('Awaiting licence review')).toBeInTheDocument();
  expect(screen.getByText('Delivery PIN codes: 507001, 507002')).toBeInTheDocument();
  expect(applications[0]).toMatchObject({ contactConsent: true, pins: ['507001', '507002'] });
});

test('suspended accounts retain orders, bookings and sign-out without publishing or shopping controls', async () => {
  window.history.replaceState({}, '', '/tools');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 9, name: 'Operator', phone: '+919000000001', suspendedAt: 1000 }, mode: 'firebase' });
    if (url === '/api/areas') return json(areas);
    if (['/api/notifications', '/api/bookings', '/api/orders', '/api/dealer-orders'].includes(url)) return json([]);
    throw new Error(url);
  });
  render(<App />);
  expect(await screen.findByText(/Account suspended/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Refresh bookings' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Fertilizers' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Orders' }));
  expect(await screen.findByRole('heading', { name: 'My orders' })).toBeVisible();
  fireEvent.click(screen.getByRole('link', { name: 'Profile' }));
  expect(await screen.findByRole('button', { name: 'Sign out' })).toBeEnabled();
  expect(screen.getByRole('textbox', { name: 'Name' })).toBeDisabled();
});

test('Google admin can open the overview and review queues from their profile', async () => {
  window.history.replaceState({}, '', '/account');
  const changes = [];
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ user: { id: 9, phone: null, name: 'Reviewer', admin: true }, mode: 'firebase' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/admin/overview') return json({ accounts: 27, pendingDealers: 0, activeDealers: 2, dealerOrders: 4, demoOrders: 18 });
    if (url === '/api/admin/launch') return json({
      checkoutEnabled: false, stock: { dealers: 1, products: 4, pins: 3 }, districtCount: 33,
      missingCrops: ['Adilabad'], missingOperators: [], mandi: { districts: 0, today: 0 }
    });
    if (url === '/api/admin/growth') return json({
      activity: { services: 6, requested: 2, growers: 3, crops: 5, reviews: 1 },
      orders: { recent: 12, previous: 9, buyers: 8, products: 4 }
    });
    if (url.startsWith('/api/admin/analytics?')) {
      const daily = [{ date: '2026-12-26', orders: 2, delivered: 1, deliveredValue: 540, cancelled: 1, demos: 3 }];
      if (url.endsWith('days=30')) daily.unshift({ date: '2026-12-01', orders: 2, delivered: 1, deliveredValue: 180, cancelled: 0, demos: 0 });
      return json({ daily });
    }
    if (url.startsWith('/api/admin/orders?')) {
      const params = new URLSearchParams(url.split('?')[1]);
      const item = { id: 7, shop: 'Demo shop', name: ['Test compost'], pack: '5 kg', price: 180, quantity: 2 };
      const match = params.get('type') === 'demo' && params.get('status') === 'cancelled' && params.get('id') === '42';
      return json({ orders: match ? [{ id: 42, status: 'cancelled', placedAt: 1000, cancelledAt: 2000, total: 360, items: [item] }] : [], hasMore: false });
    }
    if (url === '/api/admin/users/11/suspension') {
      changes.push(JSON.parse(options.body));
      return json({ ok: true });
    }
    if (url.startsWith('/api/admin/users?')) {
      const params = new URLSearchParams(url.split('?')[1]);
      if (params.get('page') === '2') return json({ users: [{ id: 1, provider: 'phone', name: 'Older farmer' }], hasMore: false });
      if (params.get('provider') === 'phone') return json({ users: [], hasMore: false });
      return json({ users: [
        { id: 11, provider: 'google', name: 'Test farmer', suspendedAt: changes.length === 1 ? 123 : null },
        { id: 9, provider: 'google', name: 'Reviewer', admin: true, suspendedAt: null }
      ], hasMore: true });
    }
    if (url === '/api/dealer/moderation' || url === '/api/dealer/reviews') return json([]);
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('link', { name: 'Admin dashboard' }));
  expect(await screen.findByText('27')).toBeInTheDocument();
  expect(global.fetch.mock.calls.some(([url]) => url === '/api/admin/launch')).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: /Launch readiness/ }));
  expect(await screen.findByText('Dealer COD disabled')).toBeVisible();
  expect(screen.getByText('Crop listings: 32/33')).toBeVisible();
  expect(screen.getByText('Equipment services: 33/33')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Launch readiness/ }));
  expect(await screen.findByText(/₹540/)).toBeVisible();
  fireEvent.change(screen.getByRole('combobox', { name: 'Analytics period' }), { target: { value: '30' } });
  expect(await screen.findByText(/₹720/)).toBeVisible();
  expect(global.fetch.mock.calls.some(([url]) => url === '/api/admin/growth')).toBe(false);
  fireEvent.click(screen.getByText('Growth & marketplace activity'));
  expect(await screen.findByText('Previous 7 days: 9 (+3)')).toBeVisible();
  expect(screen.getByText('2 / 6')).toBeVisible();
  fireEvent.click(screen.getByText('Daily dealer orders'));
  expect(screen.getByText('1 Dec')).toHaveAttribute('datetime', '2026-12-01');
  expect(await screen.findByText('No applications')).toBeInTheDocument();
  expect(global.fetch.mock.calls.some(([url]) => url === '/api/dealer/moderation')).toBe(true);
  expect(await screen.findByText(/#11 · Test farmer/)).toBeInTheDocument();
  expect(screen.queryByText('Suspend #9')).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Suspend #11'));
  expect(changes).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  fireEvent.click(await screen.findByText('Reactivate #11'));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  await screen.findByText('Suspend #11');
  expect(changes).toEqual([
    { suspend: true, confirmed: true, suspendedAt: null },
    { suspend: false, confirmed: true, suspendedAt: 123 }
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByText(/Older farmer/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Sign-in method' }), { target: { value: 'phone' } });
  expect(await screen.findByText('No matching accounts')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox', { name: /Search by name/ }), { target: { value: 'A & B' } });
  await screen.findByText('No matching accounts');
  expect(global.fetch.mock.calls.some(([url]) => url === '/api/admin/users?q=A+%26+B&provider=phone&page=1')).toBe(true);
  fireEvent.change(screen.getByRole('combobox', { name: 'Order status' }), { target: { value: 'delivered' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Order type' }), { target: { value: 'demo' } });
  expect(screen.getByRole('combobox', { name: 'Order status' })).toHaveValue('all');
  expect(screen.queryByRole('option', { name: 'Delivered' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Order status' }), { target: { value: 'cancelled' } });
  fireEvent.change(screen.getByRole('searchbox', { name: 'Order ID' }), { target: { value: '#42' } });
  fireEvent.click(await screen.findByText(/#42 · Cancelled · .*360/));
  expect(screen.getByText(/Test compost.*5 kg.*180 × 2/)).toBeVisible();
  expect(screen.getByText('Order placed', { selector: 'li span' })).toBeVisible();
});

test('dealer management searches the selected status and keeps rejected applications read-only', async () => {
  window.history.replaceState({}, '', '/dealer');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 9 }, mode: 'firebase' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/dealer') return json({ admin: true });
    if (url === '/api/dealer/moderation' || url === '/api/dealer/reviews') return json([]);
    if (url === '/api/dealer/reviews?status=rejected') return json([
      { id: 4, shop: 'Green Field', name: 'Test owner', licence: 'ABC123', status: 'rejected', pins: ['507001'] },
      { id: 5, shop: 'Other shop', status: 'rejected', pins: ['600001'] }
    ]);
    throw new Error(url);
  });
  render(<App />);
  fireEvent.change(await screen.findByRole('combobox', { name: 'Dealer status' }), { target: { value: 'rejected' } });
  expect(await screen.findByText(/Other shop/)).toBeInTheDocument();
  const search = screen.getByRole('searchbox', { name: /Search shop/ });
  for (const value of ['green', 'OWNER', 'abc123', '507001']) {
    fireEvent.change(search, { target: { value } });
    expect(screen.getByText(/Green Field/)).toBeInTheDocument();
    expect(screen.queryByText(/Other shop/)).not.toBeInTheDocument();
  }
  expect(screen.queryByRole('button', { name: /Reject or revoke/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /I verified the licence/ })).not.toBeInTheDocument();
});

test('approving a dealer requires all three manual checks', async () => {
  window.history.replaceState({}, '', '/dealer');
  const decisions = [];
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ user: { id: 9 }, mode: 'firebase' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/dealer') return json({ admin: true });
    if (url === '/api/dealer/moderation') return json([]);
    if (url === '/api/dealer/reviews') return json([
      { id: 1, shop: 'Shop', status: 'pending', revision: 2, pins: ['507001'] },
      { id: 2, shop: 'Expired', status: 'pending', expired: true, revision: 1, pins: ['507002'] }
    ]);
    if (url === '/api/dealer/reviews/1') {
      decisions.push(JSON.parse(options.body));
      return json({ status: 'approved' });
    }
    throw new Error(url);
  });
  render(<App />);
  const approve = await screen.findByRole('button', { name: /I verified the licence/ });
  expect(screen.getByText('Licence expired')).toBeInTheDocument();
  fireEvent.click(approve);
  expect(decisions).toHaveLength(0);
  screen.getAllByRole('checkbox').forEach(box => fireEvent.click(box));
  fireEvent.click(approve);
  await waitFor(() => expect(decisions).toEqual([{ status: 'approved', revision: 2, checks: { identity: true, licence: true, scope: true } }]));
});

test('dealers can attach a downsized photo when adding stock', async () => {
  window.history.replaceState({}, '', '/dealer');
  const uploads = [];
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ user: { id: 9 }, mode: 'firebase' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/dealer') return json({
      dealer: { shop: 'Farm', active: true, kind: 'fertilizer', pins: ['507001'] }, reviewEnabled: true, stock: []
    });
    if (url === '/api/dealer/stock') {
      uploads.push(JSON.parse(options.body));
      return json({ id: 1 });
    }
    throw new Error(url);
  });
  const previous = global.createImageBitmap;
  const drawImage = jest.fn();
  const context = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage, fillRect: jest.fn() });
  const encode = jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,Zm90bw==');
  global.createImageBitmap = async () => ({ width: 3000, height: 2000, close: jest.fn() });
  try {
    render(<App />);
    fireEvent.click(await screen.findByText('Add product', { selector: 'summary' }));
    const input = screen.getByLabelText(/Product photo/);
    fireEvent.click(screen.getByLabelText('Cotton'));
    fireEvent.click(screen.getByLabelText('Green gram'));
    fireEvent.change(input, { target: { files: [new File(['photo'], 'pack.jpg', { type: 'image/jpeg' })] } });
    for (const [key, value] of Object.entries({ name: 'Compost', pack: '2 kg', price: '100', quantity: '2' })) {
      fireEvent.change(input.form.elements.namedItem(key), { target: { value } });
    }
    fireEvent.submit(input.form);
    await waitFor(() => expect(uploads).toEqual([{ name: 'Compost', pack: '2 kg', price: 100, quantity: 2, photo: 'Zm90bw==', crops: ['cotton','green-gram'] }]));
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1200, 800);
  } finally {
    global.createImageBitmap = previous;
    context.mockRestore();
    encode.mockRestore();
  }
});

test('dealer inventory filters distinguish low, empty and archived packs', async () => {
  window.history.replaceState({}, '', '/dealer');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 9 }, mode: 'firebase' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/dealer') return json({
      dealer: { shop: 'Farm', active: true, daysLeft: 30, kind: 'fertilizer', pins: ['507001'] }, reviewEnabled: true,
      stock: [5, 6, 0, 3].map((quantity, id) => ({ id, name: `Pack ${id}`, pack: '1 kg', price: 10, quantity, archived: id === 3 ? 1 : 0, reviewCount: id === 0 ? 2 : 0, rating: id === 0 ? 4.5 : null }))
    });
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Low stock (1–5): 1' }));
  expect(screen.getByText('Licence expires soon. Days left: 30')).toBeInTheDocument();
  expect(screen.getByText('Published reviews: 2 · 4.5 / 5')).toBeInTheDocument();
  expect(screen.getByText(/Pack 0 ·/)).toBeInTheDocument();
  expect(screen.queryByText(/Pack 1 ·/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Archived: 1' }));
  expect(screen.getByRole('button', { name: 'Restore' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search inventory'), { target: { value: 'absent' } });
  expect(screen.getByText('No products in this view.')).toBeInTheDocument();
});

test('a signed-in farmer can retry a failed catalogue request and update account favourites', async () => {
  window.history.replaceState({}, '', '/fertilizers');
  let failed = false;
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/session') return json({ user: { id: 8 }, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/favourites') return json([1]);
    if (url === '/api/recent-purchases') return json([]);
    if (url === '/api/favourites/1' && options.method === 'PUT' && JSON.parse(options.body).saved === false) return json([]);
    if (url === '/api/products') {
      if (!failed) { failed = true; throw new Error('Offline'); }
      return json([{ id: 1, name: ['Compost'], shop: 'Demo', kind: 'fertilizer', pack: '5 kg', price: 180 }]);
    }
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  const heart = await screen.findByRole('button', { name: 'Favourites: Compost', pressed: true });
  fireEvent.click(heart);
  await waitFor(() => expect(heart).toHaveAttribute('aria-pressed', 'false'));
});

test('Tamil crop search matches translated categories, units and soil names', async () => {
  render(<App />);
  await screen.findByRole('link', { name: 'Sign in' });
  const rice = (await screen.findByRole('heading', { name: 'Rice' })).closest('.crop-card-enhanced');
  expect(within(rice).getByText('Varieties')).not.toBeVisible();
  fireEvent.click(within(rice).getByText('Varieties, tips & more'));
  expect(within(rice).getByText('Varieties')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'ta' } });
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'தானியம்' } });
  expect(screen.getByText('களிமண்')).toBeVisible();
  expect(screen.getByText('50-60 குவிண்டால்/ஏக்கர்')).toBeVisible();
  expect(screen.queryByText('கரிசல் மண்')).not.toBeInTheDocument();
});

test('community search and reactions persist when changing language', async () => {
  window.history.replaceState({}, '', '/irrigation');
  render(<App />);
  await screen.findByRole('link', { name: 'Sign in' });
  const language = screen.getByLabelText('Language');
  fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'ड्रिप' } });
  fireEvent.change(language, { target: { value: 'hi' } });
  expect(screen.getByText(/ड्रिप सिंचाई/)).toBeVisible();
  expect(screen.queryByText('Rajesh Kumar')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /पसंद/ }));
  fireEvent.change(language, { target: { value: 'te' } });
  expect(screen.getByText(/బిందు సేద్యానికి/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'ఇష్టం (1)', pressed: true })).toBeVisible();
});

test('community combines topic and search and reveals a new post outside the filter', async () => {
  window.history.replaceState({}, '', '/irrigation');
  render(<App />);
  fireEvent.click(await screen.findByText(/Filter posts/));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'wheat' } });
  fireEvent.click(screen.getByRole('button', { name: 'Irrigation' }));
  expect(screen.getByText('No posts found')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Share your farming experience/ }));
  fireEvent.change(screen.getByLabelText('Share your farming experience'), { target: { value: 'My seed tray' } });
  fireEvent.click(screen.getByRole('button', { name: 'Post' }));
  expect(screen.getByText('My seed tray')).toBeVisible();
  expect(screen.getByRole('searchbox')).toHaveValue('');
});

test('Hindi built-in chat recognizes local and English scheme names', async () => {
  window.history.replaceState({}, '', '/');
  render(<App />);
  await screen.findByRole('link', { name: 'Sign in' });
  const dialog = document.querySelector('dialog');
  dialog.showModal = () => dialog.setAttribute('open', '');
  const language = screen.getByLabelText('Language');
  fireEvent.change(language, { target: { value: 'hi' } });
  expect(await screen.findByRole('option', { name: 'सेलम, तमिलनाडु' })).toHaveValue('0');
  const open = screen.getByRole('button', { name: /चैट/ });
  fireEvent.click(open);
  for (const question of ['फसल बीमा कैसे लें?', 'PMFBY']) {
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: question } });
    fireEvent.click(within(dialog).getByText('भेजें'));
    await waitFor(() => expect(within(dialog).getByRole('textbox')).toHaveValue(''));
  }
  expect(screen.getByRole('log').textContent.match(/प्रधानमंत्री फसल बीमा योजना:/g)).toHaveLength(2);
});

test('local OTP errors follow a language change without clearing the entered code', async () => {
  window.history.replaceState({}, '', '/account');
  render(<App />);
  const phone = await screen.findByLabelText(/Mobile number/);
  global.fetch.mockResolvedValueOnce(json({ id: 'challenge' }))
    .mockResolvedValueOnce({ ...json({ error: 'Incorrect verification code.' }), ok: false });
  fireEvent.change(phone, { target: { value: '9000000000' } });
  fireEvent.click(screen.getByText('Send code'));
  const code = await screen.findByLabelText('Six-digit code');
  fireEvent.change(code, { target: { value: '123456' } });
  fireEvent.click(screen.getByText('Verify code'));
  await screen.findByText('Incorrect verification code.');
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'te' } });
  expect(screen.getByText('ధృవీకరణ కోడ్ తప్పు.')).toBeVisible();
  expect(code).toHaveValue('123456');
});

test('the supplies guide narrows results by crop and keeps the selection when changing language', async () => {
  window.history.replaceState({}, '', '/plants');
  render(<App />);
  fireEvent.change(await screen.findByRole('combobox', { name: /My crop/ }), { target: { value: 'Rice' } });
  const seeds = screen.getByText('Certified Paddy Seeds (IR-64)').closest('.enhanced-product-card');
  expect(within(seeds).getByText('Dosage')).not.toBeVisible();
  fireEvent.click(within(seeds).getByText('Usage, benefits & example price'));
  expect(within(seeds).getByText('Dosage')).toBeVisible();
  expect(screen.queryByText('Tomato F1 Hybrid Seeds')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'te' } });
  expect(screen.getByRole('combobox', { name: /నా పంట/ })).toHaveValue('Rice');
  expect(await screen.findByRole('option', { name: 'వరి' })).toBeInTheDocument();
  expect(screen.getByText('ధృవీకరించిన వరి విత్తనాలు (IR-64)')).toBeInTheDocument();
  expect(screen.getByText('తమిళనాడుకు అనువైన అధిక దిగుబడి వరి రకం')).toBeInTheDocument();
  expect(screen.getByText('20-25 కిలోలు/ఎకరం')).toBeVisible();
});

test('pack price sorting respects the selected shop and restores catalogue order', async () => {
  window.history.replaceState({}, '', '/fertilizers');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/products') return json([180, 90, 210, 50].map((price, index) => ({
      id: index + 1, name: [`Pack ${price}`], shop: index === 3 ? 'Other' : 'Demo',
      kind: 'fertilizer', pack: '5 kg', price
    })));
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByText('Sort & filter'));
  await screen.findByRole('option', { name: 'Demo' });
  fireEvent.change(screen.getByLabelText('Shop'), { target: { value: 'Demo' } });
  const sort = screen.getByLabelText('Sort by');
  const names = () => screen.getAllByRole('heading', { name: /^Pack / }).map(h => h.textContent);
  fireEvent.change(sort, { target: { value: 'asc' } });
  expect(names()).toEqual(['Pack 90', 'Pack 180', 'Pack 210']);
  fireEvent.change(sort, { target: { value: 'desc' } });
  expect(names()).toEqual(['Pack 210', 'Pack 180', 'Pack 90']);
  fireEvent.change(sort, { target: { value: '' } });
  expect(names()).toEqual(['Pack 180', 'Pack 90', 'Pack 210']);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '5kg demo' } });
  fireEvent.change(screen.getByLabelText(/Max pack price/), { target: { value: '90' } });
  fireEvent.click(screen.getByText('Sort & filter (2)'));
  expect(names()).toEqual(['Pack 90']);
  expect(screen.getByText('₹18 / kg')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(screen.getByText('Sort & filter')).toBeVisible();
  expect(names()).toHaveLength(4);
});

test('suggestions rank purchase and favourite categories and exclude cart and out-of-district items', async () => {
  window.history.replaceState({}, '', '/fertilizers');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: { id: 8 }, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/favourites') return json([3]);
    if (url === '/api/recent-purchases') return json([4, 4]);
    if (url === '/api/products') return json(['Compost', 'Neem', 'Manure', 'Soap'].map((name, i) => ({
      id: i + 1, name: [name], shop: 'Demo', kind: i % 2 ? 'pesticide' : 'fertilizer', pack: '1 kg', price: 100
    })));
    throw new Error(url);
  });
  render(<App />);
  const links = () => within(screen.getByRole('region', { name: 'Suggested for you' }))
    .getAllByRole('link').map(link => link.getAttribute('href'));
  await waitFor(() => expect(links()).toEqual(['/fertilizers?product=2', '/fertilizers?product=1']));
  fireEvent.click(screen.getByRole('button', { name: 'Add Neem' }));
  expect(links()).toEqual(['/fertilizers?product=1']);
  fireEvent.change(screen.getByLabelText('Farm location'), { target: { value: '1' } });
  expect(screen.queryByText('Suggested for you')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '− Neem' }));
  expect(links()).toEqual(['/fertilizers?product=2']);
});

test('product details, favourites and browsing suggestions respect local stock', async () => {
  window.history.replaceState({}, '', '/fertilizers');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/products') return json(['Vermicompost', 'Organic manure'].map((name, index) => ({
      id: index + 1, name: [name], shop: 'Demo', kind: 'fertilizer', pack: '5 kg', price: 180
    })));
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('link', { name: /Vermicompost/ }));
  expect(screen.getByText(/Worm compost/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add Vermicompost' }));
  fireEvent.click(screen.getByRole('button', { name: '+ Vermicompost' }));
  expect(screen.getByText(/Subtotal:.*360/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '− Vermicompost' }));
  fireEvent.click(screen.getByRole('button', { name: '− Vermicompost' }));
  expect(screen.queryByText(/Subtotal:/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Favourites: Vermicompost' }));
  expect(await screen.findByText('Suggested for you')).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalledWith('/api/recent-purchases', expect.anything());
  fireEvent.click(screen.getByRole('link', { name: 'All products' }));
  expect(screen.getByText('Recently viewed')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Favourites (1)' }));
  expect(screen.queryByText('Organic manure')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Farm location'), { target: { value: '1' } });
  expect(screen.queryByText('Vermicompost')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Favourites (0)' })).toBeInTheDocument();
});

test('removing a whole cart line clears its quantity and offers a way back to shopping', async () => {
  window.history.replaceState({}, '', '/cart');
  sessionStorage.setItem('farmCart', JSON.stringify({ 1: 3 }));
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/products') return json([{ id: 1, name: ['Compost'], pack: '5 kg', price: 180, kind: 'fertilizer', shop: 'Demo' }]);
    throw new Error(url);
  });
  render(<App />);
  expect(await screen.findByText(/Total:.*540/)).toBeInTheDocument();
  expect(screen.getByText(/180 × 3/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '− Compost' }));
  expect(screen.getByText(/180 × 2/)).toBeInTheDocument();
  expect(screen.getByText(/Total:.*360/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove Compost' }));
  expect(screen.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/fertilizers');
  expect(screen.getByRole('link', { name: 'Cart (0)' })).toBeInTheDocument();
});

test('shop suggestions lead to cart, test checkout and order history', async () => {
  window.history.replaceState({}, '', '/fertilizers');
  const product = { id: 1, shop: 'Demo', kind: 'pesticide', name: ['Neem oil'], price: 245, pack: '500 ml' };
  const order = { id: 3, address: 'Test farm', pin: '636001', items: [{ ...product, quantity: 2 }], total: 490, createdAt: Date.now() };
  global.fetch = jest.fn(async (url, options) => {
    if (url === '/api/session') return json({ user: { id: 8, name: 'Test', state: 'Tamil Nadu', district: 'Salem' }, mode: 'local' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/products') return json([product]);
    if (url === '/api/favourites') return json([]);
    if (url === '/api/recent-purchases') return json([]);
    if (url === '/api/orders') return json(options.method === 'POST' ? order : [order]);
    if (url === '/api/orders/3/cancel' && options.method === 'POST') {
      order.cancelledAt = Date.now();
      return json({ id: order.id, cancelledAt: order.cancelledAt });
    }
    throw new Error(url);
  });
  render(<App />);
  fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'nee' } });
  fireEvent.click(await screen.findByRole('option', { name: /Neem oil/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Neem oil' }));
  fireEvent.click(screen.getByRole('button', { name: '+ Neem oil' }));
  fireEvent.click(screen.getByRole('link', { name: 'Cart (2)' }));
  await screen.findByLabelText('Delivery address');
  fireEvent.change(screen.getByLabelText('Farm location'), { target: { value: '1' } });
  expect(screen.getByText('Unavailable here')).toBeInTheDocument();
  expect(screen.getByText('Change district or remove: Neem oil')).toBeInTheDocument();
  expect(screen.queryByText('Place test order')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Farm location'), { target: { value: '0' } });
  fireEvent.change(await screen.findByLabelText('Delivery address'), { target: { value: order.address } });
  fireEvent.change(screen.getByLabelText('PIN code'), { target: { value: '036001' } });
  expect(screen.getByRole('button', { name: 'Place test order' })).toBeDisabled();
  expect(screen.getByText('Neem oil × 2')).toBeVisible();
  fireEvent.change(screen.getByLabelText('PIN code'), { target: { value: order.pin } });
  fireEvent.click(screen.getByRole('button', { name: 'Place test order' }));
  expect(await screen.findByText('Test order saved')).toBeInTheDocument();
  expect(screen.getByText(/Neem oil · 500 ml × 2/)).toBeInTheDocument();
  expect(screen.getByText(/Test farm · 636001/)).not.toBeVisible();
  fireEvent.click(screen.getByText('Delivery address'));
  expect(screen.getByText(/Test farm · 636001/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Cart (0)' })).toBeInTheDocument();
  fireEvent.click(screen.getByText('Cancel test order'));
  fireEvent.click(screen.getByText('Keep order'));
  expect(order.cancelledAt).toBeUndefined();
  fireEvent.click(screen.getByText('Cancel test order'));
  fireEvent.click(screen.getByText('Confirm cancellation'));
  expect(await screen.findByText(/Test order cancelled/)).toBeInTheDocument();
  expect(screen.queryByText('Test order saved')).not.toBeInTheDocument();
  expect(screen.queryByText('Cancel test order')).not.toBeInTheDocument();
});

test('tool illustrations do not advertise prices without an operator', async () => {
  window.history.replaceState({}, '', '/tools');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: null });
    if (url.startsWith('/api/listings?')) return json([]);
    throw new Error(url);
  });
  render(<App />);
  expect(await screen.findByText('No matching services')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /View all \(13\)/ })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Tractor cultivation' })).toBeInTheDocument();
  const tractor = screen.getByRole('button', { name: /Tractor cultivation/ });
  expect(tractor).toHaveTextContent('No matching rate');
  expect(tractor).not.toHaveTextContent('₹');
  expect(screen.getByText('Tamil Nadu · Government hire rates')).toBeInTheDocument();
  expect(screen.getByText('₹500 / hour')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Request service' })).toBeNull();
});

test('tool and rate filters narrow service counts and prices together', async () => {
  window.history.replaceState({}, '', '/tools');
  const service = { kind: 'equipment', ownerId: 1, machine: 'tractor', unit: 'acre', price: 800 };
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: null });
    if (url.startsWith('/api/listings?')) return json([
      { ...service, id: 1, title: 'Field preparation', hasPhoto: 1, hasOwnerPhoto: 1 },
      { ...service, id: 2, title: 'Hourly tractor', unit: 'hour', price: 450 },
      { ...service, id: 3, title: 'Weeding', machine: 'rotary' },
    ]);
    throw new Error(url);
  });
  render(<App />);
  await screen.findByText('Matching services: 3');
  fireEvent.click(screen.getByText('Sort & filter'));
  fireEvent.click(screen.getByLabelText('With uploaded photos'));
  expect(screen.getByText('Matching services: 1')).toBeVisible();
  expect(screen.queryByText('Hourly tractor')).toBeNull();
  fireEvent.click(screen.getByLabelText('With uploaded photos'));
  fireEvent.click(screen.getByRole('button', { name: 'Per acre' }));
  const tractor = screen.getByRole('button', { name: /Tractor cultivation/ });
  expect(tractor).toHaveTextContent('Tractor cultivation (1)');
  expect(tractor).not.toHaveTextContent('₹450');
  fireEvent.click(tractor);
  expect(screen.getByText('Matching services: 1')).toBeInTheDocument();
  expect(screen.getByText('Field preparation')).toBeInTheDocument();
  expect(screen.getByAltText('Field preparation')).toHaveAttribute('src', '/api/listings/1/photo');
  expect(screen.getByText(/Operator photo/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Per hour' }));
  expect(screen.queryByText('Field preparation')).toBeNull();
  expect(screen.getByText('Hourly tractor')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Power rotary weeder/ }));
  expect(screen.getByText('No matching services')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByText('Matching services: 3')).toBeInTheDocument();
});

test('operator publishes a tool-specific service rate instead of a daily price', async () => {
  window.history.replaceState({}, '', '/tools');
  const listings = [];
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: { id: 1, name: 'Operator', state: 'Tamil Nadu', district: 'Salem' } });
    if (url === '/api/bookings' || url.startsWith('/api/listings?')) return json([]);
    if (url === '/api/listings') {
      listings.push(JSON.parse(options.body));
      return json({ id: 5, operatorRegisteredAt: Date.now() });
    }
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Offer a service' }));
  const upload = screen.getByLabelText(/Equipment photo/);
  fireEvent.change(upload, { target: { files: [new File(['test'], 'test.txt', { type: 'text/plain' })] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('Choose a JPEG, PNG or WebP');
  fireEvent.change(screen.getByLabelText('Service name'), { target: { value: 'Ploughing' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Tool or attachment' }), { target: { value: 'chisel' } });
  expect(screen.getByLabelText('₹ per acre including operator')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Charge by' }), { target: { value: 'hour' } });
  fireEvent.change(screen.getByLabelText('₹ per hour including operator'), { target: { value: '950' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish listing' }));
  expect(listings).toHaveLength(0);
  fireEvent.click(screen.getByLabelText(/Register me as an operator/));
  fireEvent.click(screen.getByRole('button', { name: 'Publish listing' }));
  expect(await screen.findByText('Listing published.')).toBeInTheDocument();
  expect(listings[0]).toMatchObject({ kind: 'equipment', machine: 'chisel', unit: 'hour', operatorConsent: true, price: 950, title: 'Ploughing' });
  fireEvent.click(screen.getByRole('button', { name: 'Offer a service' }));
  expect(screen.queryByLabelText(/Register me as an operator/)).toBeNull();
});

test.each([['acre', 'Area in acres', 'acres'], ['hour', 'Hours needed', 'hours']])('farmer previews a fractional %s job and submits the field and preferred date', async (unit, label, field) => {
  window.history.replaceState({}, '', '/tools');
  const requests = [];
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: { id: 2, name: 'Farmer' } });
    if (url.startsWith('/api/listings?')) return json([{ id: 5, kind: 'equipment', ownerId: 1, machine: 'tractor', title: 'Ploughing', price: 800.02, unit }]);
    if (url === '/api/bookings') {
      if (options.method === 'POST') requests.push(JSON.parse(options.body));
      return json([]);
    }
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Request service' }));
  fireEvent.change(screen.getByLabelText(label), { target: { value: '1.25' } });
  expect(screen.getByText('Total: ₹1,000.03')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Farm location or village'), { target: { value: 'East field' } });
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Tomorrow' }));
  const date = screen.getByLabelText('Preferred date');
  expect(Date.parse(date.value) - Date.parse(date.min)).toBe(86400000);
  expect(requests).toHaveLength(0);
  fireEvent.change(screen.getByLabelText('Preferred date'), { target: { value: '2099-04-03' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
  expect(await screen.findByText(/Waiting for operator approval/)).toBeInTheDocument();
  expect(requests).toEqual([{ listingId: 5, startDate: '2099-04-03', [field]: 1.25, location: 'East field' }]);
});

test('Telangana distinguishes saved reports from missing district prices', async () => {
  window.history.replaceState({}, '', '/marketplace#mandi-title');
  const places = ['Khammam', 'Siddipet'].map(district => ({ state: 'Telangana', district, stock: [] }));
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(places);
    if (url === '/api/session') return json({ mode: 'local', user: { id: 2, name: 'Farmer', ...places[0] } });
    if (url.startsWith('/api/listings?')) return json([]);
    if (url === '/api/prices/states') return json({ states: ['Telangana'], source: 'AGMARKNET' });
    if (url === '/api/prices?state=Telangana') return json({ cachedAt: Date.now(), records: [
      { district: 'Siddipet', commodity: 'Maize', modal: 2100, market: 'A', date: '01/01/2025' }
    ] });
    throw new Error(url);
  });
  render(<App />);
  expect(await screen.findByText('District coverage: 1/2')).toBeInTheDocument();
  expect(screen.getByText(/Source unavailable. Saved data/)).toBeInTheDocument();
  expect(screen.getByText(/Earlier report/)).toBeInTheDocument();
  const district = screen.getByText('Khammam · No report').closest('select');
  fireEvent.change(district, { target: { value: 'Khammam' } });
  expect(screen.getByText(/Khammam · No reports/)).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Maize' })).not.toBeInTheDocument();
});

test('a new grower choosing to sell gets a prefilled listing form only after saving a profile', async () => {
  window.history.replaceState({}, '', '/account');
  const user = { id: 7, phone: '+919000000007' };
  global.fetch.mockImplementation(async (url, options) => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: null });
    if (url === '/api/auth/code') return json({ id: 'challenge' });
    if (url === '/api/auth/verify') return json(user);
    if (url === '/api/profile') return json({ ...user, ...JSON.parse(options.body) });
    if (url === '/api/prices/states') return json({ states: [] });
    if (url.startsWith('/api/listings?') || url === '/api/notifications') return json([]);
    throw new Error(url);
  });
  render(<App />);
  fireEvent.change(await screen.findByLabelText(/What would you like/), { target: { value: 'seller' } });
  fireEvent.change(await screen.findByLabelText(/Mobile number/), { target: { value: '9000000007' } });
  fireEvent.click(screen.getByText('Send code'));
  fireEvent.change(await screen.findByLabelText('Six-digit code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByText('Verify code'));
  expect(await screen.findByText('Next: Sell a crop')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Grower' } });
  fireEvent.click(screen.getByText('Continue'));
  fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Tamil Nadu' } });
  fireEvent.change(screen.getByLabelText('District'), { target: { value: 'Salem' } });
  fireEvent.click(screen.getByText('Continue'));
  fireEvent.click(screen.getByText('Save profile'));
  const form = await screen.findByRole('form', { name: 'New listing' });
  expect(within(form).getByLabelText('District')).toHaveValue('Salem');
  expect(global.fetch.mock.calls.some(([url]) => url === '/api/listings')).toBe(false);
});

test('an empty district search broadens to real state offers without changing the selected district', async () => {
  window.history.replaceState({}, '', '/marketplace');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/prices/states') return json({ states: [] });
    if (url.startsWith('/api/listings?')) return json(url.endsWith('state=Tamil+Nadu&district=') ? [
      { id: 1, ownerId: 4, title: 'Erode onions', district: 'Erode', kind: 'crop', crop: 'onion', quantity: '50', unit: 'kg', price: 40 }
    ] : []);
    throw new Error(url);
  });
  render(<App />);
  await screen.findByRole('option', { name: 'Salem, Tamil Nadu' });
  fireEvent.change(screen.getByLabelText('Farm location'), { target: { value: '0' } });
  expect(await screen.findByRole('link', { name: 'List your harvest' })).toHaveAttribute('href', '/account?sell=1');
  fireEvent.click(screen.getByRole('button', { name: 'Search across: Tamil Nadu' }));
  expect(await screen.findByText('Erode onions')).toBeVisible();
  expect(screen.getByLabelText('Farm location')).toHaveValue('0');
});

test('guest operator registration returns to the service form after sign-in', async () => {
  window.history.replaceState({}, '', '/tools');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: null });
    if (url === '/api/auth/code') return json({ id: 'challenge' });
    if (url === '/api/auth/verify') return json({ id: 1, name: 'Operator', state: 'Tamil Nadu', district: 'Salem' });
    if (url.startsWith('/api/listings?') || url === '/api/bookings') return json([]);
    throw new Error(url);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('link', { name: /Offer a service/ }));
  fireEvent.change(await screen.findByLabelText(/Mobile number/), { target: { value: '9000000000' } });
  fireEvent.click(screen.getByText('Send code'));
  fireEvent.change(await screen.findByLabelText('Six-digit code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByText('Verify code'));
  expect(await screen.findByLabelText('Service name')).toBeInTheDocument();
  expect(screen.getByText('Operator checklist')).toBeInTheDocument();
});

test('buyer posts a request then responds to the displayed offer revision', async () => {
  window.history.replaceState({}, '', '/marketplace');
  const original = global.fetch;
  const calls = [];
  global.fetch = jest.fn((url, options) => {
    if (url === '/api/session') return json({ mode: 'local', user: { id: 2, name: 'Buyer', phone: '9000000002', state: 'Tamil Nadu', district: 'Salem' } });
    if (!url.startsWith('/api/requirements')) return original(url, options);
    if (options.body) {
      calls.push([url, JSON.parse(options.body)]);
      return json({ ok: true });
    }
    return json(calls.length ? [{ id: 3, buyer: 2, crop: 'Rice', name: 'Buyer', district: 'Salem', state: 'Tamil Nadu',
      kg: 100, price: 20, closed: 0, offers: [{ id: 4, grower: 'Grower', price: 23, revision: 3, status: 'buyer' }] }] : []);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('link', { name: 'Requirements' }));
  await screen.findByText('No requests yet.');
  const form = within(screen.getByLabelText('Crop needed').closest('form'));
  const enter = (label, value) => fireEvent.change(form.getByLabelText(label), { target: { value } });
  enter('Crop needed', 'Rice');
  enter('Quantity (kg)', '100');
  fireEvent.click(form.getByText('Continue'));
  enter('Price (₹/kg)', '20');
  fireEvent.click(screen.getByText(/Post request/));
  fireEvent.click(await screen.findByText('Accept & share numbers'));
  await waitFor(() => expect(calls).toEqual([
    ['/api/requirements', { crop: 'Rice', kg: 100, price: 20 }],
    ['/api/requirements/3', { action: 'accept', offer: 4, revision: 3 }]
  ]));
});

test('manual selling estimates rank by proceeds and never treat missing fees as zero', async () => {
  window.history.replaceState({}, '', '/marketplace?tab=prices');
  render(<App />);
  const summary = await screen.findByText('Smart selling advisor');
  fireEvent.click(summary);
  const panel = within(summary.closest('details'));
  const fill = (label, values) => panel.getAllByLabelText(label).forEach((field, i) =>
    fireEvent.change(field, { target: { value: values[i] } }));
  fill('Lot weight (kg)', ['1000']);
  fill('Market name 1', ['Hyderabad']);
  fill('Market name 2', ['Warangal']);
  fill('Price (₹/kg)', ['25', '24']);
  fill('Transport (₹)', ['3000', '1000']);
  expect(panel.queryByText(/Highest net/)).not.toBeInTheDocument();
  fill('Fees (₹)', ['0', '0']);
  expect(panel.getByText(/Highest net/).parentElement).toHaveTextContent('Warangal · Gross ₹24,000 · Net ₹23,000');
});

test('mandi trends compare exact days and grades and convert kg to quintals', async () => {
  window.history.replaceState({}, '', '/marketplace?tab=prices');
  const item = { district: 'Salem', commodity: 'Cotton', variety: 'Local', grade: 'A', modal: 2400, market: 'Town', date: '2026-02-01' };
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: { id: 2, state: 'Tamil Nadu', district: 'Salem' } });
    if (url.startsWith('/api/listings?') || url === '/api/notifications') return json([]);
    if (url === '/api/price-watches') return json({ revision: 0, watches: [] });
    if (url === '/api/prices/states') return json({ states: ['Tamil Nadu'], configured: true });
    if (url.startsWith('/api/prices/history?')) return json({ today: item.date, points: [
      { date: '2026-01-03', modal: 1200 }, { date: '2026-01-25', modal: 2000 }, item
    ] });
    if (url === '/api/prices?state=Tamil+Nadu') return json({ records: [
      item, { ...item, market: 'West', district: 'Erode', modal: 2650 },
      { ...item, grade: 'B', modal: 9000 }, { ...item, date: '2026-01-31', modal: 8000 }
    ] });
    throw new Error(url);
  });
  const scroll = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = jest.fn();
  try {
    render(<App />);
    fireEvent.click((await screen.findAllByText('Trends & value'))[0]);
    expect(await screen.findByText('↑ +20.0%')).toBeVisible();
    expect(screen.getByText('₹2,650 / 100 kg')).toBeVisible();
    expect(screen.queryByText('₹9,000 / 100 kg')).not.toBeInTheDocument();
    expect(screen.queryByText('₹8,000 / 100 kg')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Harvest weight (kg)'), { target: { value: '250' } });
    expect(screen.getByText('Estimated value before costs: ₹6,000')).toBeVisible();
    const advisor = within(document.querySelector('.price-trends details.trade-panel'));
    fireEvent.click(advisor.getByText('Smart selling advisor'));
    const fill = (field, value) => fireEvent.change(field, { target: { value } });
    fill(advisor.getByLabelText('Market name 1'), '0');
    fill(advisor.getByLabelText('Market name 2'), '1');
    advisor.getAllByLabelText('Fees (₹)').forEach(field => fill(field, '50'));
    const transport = advisor.getAllByLabelText('Transport (₹)');
    fill(transport[0], '1000');
    fill(transport[1], '100');
    expect(advisor.getByText('Highest net ·').parentElement).toHaveTextContent('Salem · Town · Gross ₹6,000 · Net ₹5,850');
    fireEvent.click(screen.getByText('30 days'));
    expect(screen.getByText(/Both endpoint dates/)).toBeVisible();
    expect(screen.queryByText('↑ +20.0%')).not.toBeInTheDocument();
  } finally {
    Element.prototype.scrollIntoView = scroll;
  }
});

test('mandi starts statewide even when the saved district has reports', async () => {
  window.history.replaceState({}, '', '/marketplace?tab=prices');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: { id: 2, name: 'Farmer', district: 'Salem', state: 'Tamil Nadu' } });
    if (url.startsWith('/api/listings?')) return json([]);
    if (url === '/api/prices/states') return json({ states: ['Tamil Nadu'], source: 'AGMARKNET' });
    if (url === '/api/prices?state=Tamil+Nadu') return json({ records: [
      { district: 'Salem', commodity: 'Cotton', modal: 5000, market: 'A' },
      { district: 'Erode', commodity: 'Maize', modal: 2100, market: 'B' }
    ] });
    throw new Error(url);
  });
  render(<App />);
  await screen.findByRole('heading', { name: 'Maize' });
  const mandi = screen.getByRole('region', { name: 'Mandi prices' });
  expect(within(mandi).getByRole('heading', { name: 'Cotton' })).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Commodity' }), { target: { value: 'Maize' } });
  expect(within(mandi).queryByRole('heading', { name: 'Cotton' })).not.toBeInTheDocument();
  expect(within(mandi).getByRole('heading', { name: 'Maize' })).toBeInTheDocument();
  expect(within(mandi).getByRole('img', { name: 'Maize · Illustration' })).toBeInTheDocument();
  expect(within(mandi).getByText('₹2,100')).toBeInTheDocument();
  expect(within(mandi).queryByRole('link')).not.toBeInTheDocument();
});

test('daily mandi cards refresh prices without clearing crop and district filters', async () => {
  window.history.replaceState({}, '', '/marketplace?tab=prices');
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  let modal = 2100;
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: { id: 2, state: 'Tamil Nadu', district: 'Salem' } });
    if (url.startsWith('/api/listings?')) return json([]);
    if (url === '/api/prices/states') return json({ states: ['Tamil Nadu'], configured: true });
    if (url === '/api/prices?state=Tamil+Nadu') return json({ fetchedAt: Date.now(), records: [
      { district: 'Salem', commodity: 'Maize', modal, min: 1800, max: 2500, market: 'Salem mandi', date: today },
      { district: 'Erode', commodity: 'Cotton', modal: 5000, market: 'Erode mandi', date: '01/01/2025' }
    ] });
    throw new Error(url);
  });
  render(<App />);
  await screen.findByText('Reported today');
  const mandi = screen.getByRole('region', { name: 'Mandi prices' });
  expect(within(mandi).getByText(/Earlier report/)).toBeInTheDocument();
  expect(within(mandi).getByText(/Min–Max/)).toHaveTextContent('₹1,800–₹2,500');
  fireEvent.change(within(mandi).getByRole('combobox', { name: 'District' }), { target: { value: 'Salem' } });
  fireEvent.change(within(mandi).getByRole('combobox', { name: 'Commodity' }), { target: { value: 'Maize' } });
  modal = 2300;
  fireEvent.click(within(mandi).getByRole('button', { name: 'Refresh prices' }));
  expect(await within(mandi).findByText('₹2,300')).toBeInTheDocument();
  expect(within(mandi).getByRole('combobox', { name: 'District' })).toHaveValue('Salem');
  expect(within(mandi).getByRole('combobox', { name: 'Commodity' })).toHaveValue('Maize');
  expect(within(mandi).queryByRole('heading', { name: 'Cotton' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'te' } });
  expect(within(mandi).getByRole('combobox', { name: 'జిల్లా' })).toHaveDisplayValue('సేలం');
  expect(within(mandi).getByRole('combobox', { name: 'పంట' })).toHaveValue('Maize');
  expect(within(mandi).getByRole('heading', { name: 'మొక్కజొన్న (Maize)' })).toBeVisible();
});

test('unconfigured daily feed explains setup without showing mirror or sample prices', async () => {
  window.history.replaceState({}, '', '/marketplace?tab=prices');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: { id: 2, state: 'Tamil Nadu', district: 'Salem' } });
    if (url.startsWith('/api/listings?')) return json([]);
    if (url === '/api/prices/states') return json({ states: ['Tamil Nadu'], configured: false });
    throw new Error(url);
  });
  render(<App />);
  await screen.findByText(/Daily prices are not connected yet/);
  const mandi = screen.getByRole('region', { name: 'Mandi prices' });
  expect(within(mandi).getByRole('alert')).toHaveTextContent('DATA_GOV_IN_API_KEY');
  expect(within(mandi).getByRole('combobox', { name: 'State' })).toBeDisabled();
  expect(within(mandi).queryByRole('link')).not.toBeInTheDocument();
  expect(within(mandi).queryByRole('article')).not.toBeInTheDocument();
  expect(global.fetch.mock.calls.some(([url]) => url.startsWith('/api/prices?'))).toBe(false);
});

test('crop picker separates seller photos from illustrations and filters active listings', async () => {
  window.history.replaceState({}, '', '/marketplace');
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/prices/states') return json({ states: [] });
    if (url.startsWith('/api/listings?')) return json([
      { id: 1, kind: 'crop', title: 'White cotton', crop: 'cotton', price: 20, hasPhoto: 1 },
      { id: 2, kind: 'crop', title: 'Fresh chillies', crop: 'chilli', price: 25 }
    ]);
    throw new Error(url);
  });
  render(<App />);
  expect(await screen.findByAltText('White cotton')).toHaveAttribute('src', '/api/listings/1/photo');
  expect(screen.getByText('Chilli · Illustration')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Chilli' }));
  expect(screen.queryByAltText('White cotton')).toBeNull();
  expect(screen.getByRole('img', { name: 'Fresh chillies' })).toBeInTheDocument();
});

test('visible crop listings refresh after 30 seconds and pause while hidden', async () => {
  window.history.replaceState({}, '', '/marketplace');
  const original = global.fetch;
  let calls = 0;
  global.fetch = jest.fn(url => url.startsWith('/api/listings?') ? json([{
    id: 10, ownerId: 1, title: `Lot ${++calls}`, kind: 'crop', price: 30, unit: 'kg', quantity: '10'
  }]) : original(url));
  jest.useFakeTimers();
  const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  try {
    render(<App />);
    await screen.findByText('Lot 1');
    await act(async () => jest.advanceTimersByTime(30000));
    expect(screen.getByText('Lot 2')).toBeVisible();
    hidden.mockReturnValue(true);
    await act(async () => jest.advanceTimersByTime(30000));
    expect(calls).toBe(2);
  } finally {
    hidden.mockRestore();
    jest.useRealTimers();
  }
});

test('market profiles link only the same owner’s matching listings and prices sort within units', async () => {
  window.history.replaceState({}, '', '/marketplace');
  const crop = { kind: 'crop', ownerName: 'Grower', ownerId: 3, quantity: '20', unit: 'kg', crop: 'onion' };
  global.fetch.mockImplementation(async url => {
    if (url === '/api/businesses/3') return json({ name: 'Grower', accepted: 5, listings: [
      { ...crop, id: 5, title: 'Other lot', price: 50, district: 'Salem' }
    ] });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ user: null, mode: 'local' });
    if (url === '/api/prices/states') return json({ states: [] });
    if (url.startsWith('/api/listings?')) return json([
      { ...crop, id: 3, title: 'Big onions', price: 40 },
      { ...crop, id: 2, title: 'Onion bag', price: 80, unit: 'bag' },
      { ...crop, id: 1, title: 'Small onions', price: 25, ownerId: 4 }
    ]);
    throw new Error(url);
  });
  render(<App />);
  await screen.findByText('Big onions');
  fireEvent.click(screen.getByText('Sort & filter'));
  fireEvent.change(screen.getByLabelText('Sort listings'), { target: { value: 'asc' } });
  const cards = screen.getAllByRole('article');
  expect(cards.map(card => within(card).getByRole('heading').textContent)).toEqual(['Onion bag', 'Small onions', 'Big onions']);
  fireEvent.click(within(cards[0]).getByText('Seller profile'));
  expect(await within(cards[0]).findByRole('link', { name: /Big onions/ })).toHaveAttribute('href', '#offer-3');
  expect(within(cards[0]).queryByRole('link', { name: /Small onions/ })).toBeNull();
  fireEvent.click(within(cards[0]).getByText('Public business profile'));
  expect(await screen.findByRole('link', { name: /Other lot/ })).toHaveAttribute('href', '/marketplace?offer=5');
  expect(screen.getByText('Accepted deals').parentElement).toHaveTextContent('5');
  expect(global.fetch.mock.calls.some(([url]) => url.endsWith('/contact'))).toBe(false);
});

test('sharing a crop opens its exact public listing without inheriting filters or requesting contacts', async () => {
  window.history.replaceState({}, '', '/marketplace?offer=42&q=unrelated');
  const getContext = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/session') return json({ mode: 'local', user: null });
    if (url === '/api/listings?kind=crop&id=42') return json([
      { id: 42, kind: 'crop', title: 'Rice & grain', ownerId: 1, district: 'Salem', state: 'Tamil Nadu', quantity: '25', price: 32, unit: 'kg' }
    ]);
    throw new Error(url);
  });
  try {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Share' }));
    const whatsapp = new URL(screen.getByText(/WhatsApp/).href);
    expect(whatsapp.origin).toBe('https://wa.me');
    expect(whatsapp.searchParams.get('text')).toBe(`FarmConnect · Rice & grain\n${window.location.origin}/marketplace?offer=42`);
    expect(screen.getByText('Sign in to contact seller')).toHaveAttribute('href', '/account?next=marketplace&offer=42');
    expect(await screen.findByText('Download QR code')).toBeVisible();
    expect(global.fetch.mock.calls.some(([url]) => url.includes('/contact'))).toBe(false);
  } finally {
    getContext.mockRestore();
  }
});

test('marketplace uses stored listings and exposes seller contact on request', async () => {
  window.history.replaceState({}, '', '/marketplace');
  const user = { id: 2, name: 'Buyer', district: 'Salem', state: 'Tamil Nadu' };
  const listing = {
    id: 42, kind: 'crop', title: 'Fresh onions', ownerId: 1, ownerName: 'Test Grower',
    district: 'Salem', state: 'Tamil Nadu', description: '', quantity: '100', price: 32, unit: 'kg'
  };
  global.fetch.mockImplementation(async url => {
    if (url === '/api/areas') return json(areas);
    if (url === '/api/prices/states') return json({ states: ['Tamil Nadu'], source: 'AGMARKNET' });
    if (url === '/api/prices?state=Tamil+Nadu') return json({ records: [
      { commodity: 'Onion', modal: 2500, min: 2000, max: 2700, district: 'Erode', state: 'Tamil Nadu', date: '2026-12-20' }
    ] });
    if (url === '/api/session') return json({ mode: 'local', user });
    if (url.startsWith('/api/listings?')) return json([listing]);
    if (url === '/api/listings/42/contact') return json({ name: 'Test Grower', phone: '+919000000001' });
    throw new Error(`Unexpected request: ${url}`);
  });
  render(<App />);
  expect(await screen.findByText('Fresh onions')).toBeInTheDocument();
  expect(screen.queryByText('Mandi prices')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Prices' }));
  expect(await screen.findByText(/No local reports/)).toBeInTheDocument();
  expect(screen.getByText('Min–Max: ₹2,000–₹2,700')).toBeInTheDocument();
  expect(screen.getByText(/2026-12-20/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Buy' }));
  expect(screen.queryByText('+919000000001')).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: /Contact seller/i }));
  expect(await screen.findByText(/\+919000000001/)).toBeInTheDocument();
});

test('voice chat waits for Send, reads Gemini replies and stops audio and recording on close', async () => {
  window.history.replaceState({}, '', '/');
  const speech = { start: jest.fn(), stop: jest.fn(), abort: jest.fn() };
  const synth = { speak: jest.fn(), cancel: jest.fn() };
  window.SpeechRecognition = jest.fn(() => speech);
  window.speechSynthesis = synth;
  window.SpeechSynthesisUtterance = jest.fn(text => ({ text }));
  global.fetch.mockImplementation(async url => {
    if (url === '/api/session') return json({ mode: 'local', user: { id: 4 }, aiConfigured: true, aiProvider: 'Gemini' });
    if (url === '/api/areas') return json(areas);
    if (url === '/api/notifications') return json([]);
    if (url === '/api/chat') return json({ reply: 'మట్టి తేమను చూడండి.' });
    throw new Error(url);
  });
  try {
    render(<App />);
    await screen.findByRole('link', { name: 'Profile' });
    const dialog = document.querySelector('dialog');
    dialog.showModal = () => dialog.setAttribute('open', '');
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'te' } });
    fireEvent.click(screen.getByLabelText('వ్యవసాయ చాట్ తెరవండి'));
    fireEvent.click(screen.getByLabelText('సమాధానాలు చదివి వినిపించండి'));
    fireEvent.click(screen.getByText('మాట్లాడండి'));
    expect(speech.lang).toBe('te-IN');
    act(() => {
      speech.onresult({ results: [[{ transcript: 'నీరు ఎప్పుడు?' }]] });
      speech.onend();
    });
    expect(screen.getByLabelText('వ్యవసాయ ప్రశ్న అడగండి')).toHaveValue('నీరు ఎప్పుడు?');
    expect(global.fetch).not.toHaveBeenCalledWith('/api/chat', expect.anything());
    fireEvent.click(screen.getByText('పంపండి'));
    await waitFor(() => expect(synth.speak).toHaveBeenCalledWith(expect.objectContaining({ lang: 'te-IN', text: 'మట్టి తేమను చూడండి.' })));
    fireEvent.click(screen.getByText('చదవడం ఆపండి'));
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('వినండి'));
    fireEvent(dialog, new Event('close'));
    expect(synth.cancel).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByText('మాట్లాడండి'));
    fireEvent(dialog, new Event('close'));
    expect(speech.abort).toHaveBeenCalled();
    expect(speech.onresult).toBeNull();
  } finally {
    delete window.SpeechRecognition;
    delete window.speechSynthesis;
    delete window.SpeechSynthesisUtterance;
  }
});

test('blocked microphone leaves the chat draft available for typing', async () => {
  window.history.replaceState({}, '', '/');
  const speech = { start: jest.fn(), abort: jest.fn() };
  window.SpeechRecognition = jest.fn(() => speech);
  try {
    render(<App />);
    const dialog = document.querySelector('dialog');
    dialog.showModal = () => dialog.setAttribute('open', '');
    fireEvent.click(screen.getByLabelText('Open farm chat'));
    const draft = await screen.findByLabelText('Ask a farming question');
    fireEvent.change(draft, { target: { value: 'PM-Kisan' } });
    fireEvent.click(screen.getByText('Speak'));
    act(() => {
      speech.onerror({ error: 'not-allowed' });
      speech.onend();
    });
    expect(screen.getByText(/Microphone access blocked/)).toBeVisible();
    expect(draft).toHaveValue('PM-Kisan');
    expect(draft).not.toHaveAttribute('readonly');
    fireEvent.click(screen.getByText('Send'));
    await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent('Guide: PM-Kisan'));
  } finally {
    delete window.SpeechRecognition;
  }
});

test('voice search follows the selected language and updates results', async () => {
  const speech = { start: jest.fn(), abort: jest.fn() };
  window.SpeechRecognition = jest.fn(() => speech);
  try {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'ta' } });
    fireEvent.click(screen.getByRole('button', { name: 'குரல் தேடல்' }));
    expect(speech.lang).toBe('ta-IN');
    await waitFor(() => expect(speech.start).toHaveBeenCalled());
    act(() => speech.onresult({ results: [[{ transcript: 'நெல்' }]] }));
    expect(screen.getByRole('searchbox')).toHaveValue('நெல்');
    expect(screen.getByRole('heading', { name: 'நெல்' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'பருத்தி' })).not.toBeInTheDocument();
  } finally {
    delete window.SpeechRecognition;
  }
});
