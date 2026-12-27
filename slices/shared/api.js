// RentMyShit — API Core
// Provides: apiFetch, constants, error messages.
// Slice-specific functions live in each slice's api.js.
// Requires: auth.js loaded first (sets up window.RMS with auth helpers)

const API_BASE = localStorage.getItem('rms_api_base') || 'https://labsapi-hmeva5cfhdfkejhz.westeurope-01.azurewebsites.net/api/rms';
const SITE_BASE = localStorage.getItem('rms_site_base') || 'https://rentmystuff.itsybit.se';

// Item photos are kept by the API itself; the API sends their address as a path
// (/api/rms/photos/<id>), which is relative to the API's host, not this site.
function photoSrc(url) {
  if (!url) return url;
  if (url.startsWith('/api/rms/')) return API_BASE.replace(/\/api\/rms$/, '') + url;
  return url;
}

const API_ERROR_MESSAGES = {
  400: 'Something looks wrong with that request.',
  401: 'Incorrect PIN — please check and try again.',
  403: 'This link is invalid or has expired.',
  404: 'Not found.',
  409: 'Already exists — try a different value.',
  429: 'Too many requests — slow down a bit.',
  500: 'Server error — try again in a moment.',
};

async function apiFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const pin = RMS.getOwnerPin();
  if (pin) {
    headers['X-Owner-Pin'] = pin;
  }
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`API ${res.status}: ${body || res.statusText}`);
    err.status = res.status;
    err.body = body;
    // Auto-toast for common errors unless caller handles it
    if (window.Toast && !options.silent) {
      const msg = API_ERROR_MESSAGES[res.status] || `Something went wrong (${res.status}).`;
      Toast.show(msg, 'error');
    }
    throw err;
  }
  if (res.status === 204) return null;
  return res.json();
}

// ── Export core ──
Object.assign(window.RMS, {
  API_BASE,
  SITE_BASE,
  photoSrc,
  apiFetch,
});
