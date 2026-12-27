// Tests for item photos: the owner uploads to the API (not a third-party bucket),
// removes a photo, and photo paths from the API show from the API's host.
const { test, expect } = require('@playwright/test');

const API = 'https://labsapi-hmeva5cfhdfkejhz.westeurope-01.azurewebsites.net/api/rms';
// 1x1 JPEG
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');

async function openManage(page, items) {
  await page.addInitScript(() => {
    localStorage.setItem('rms_owner_slug', 'sarah-k');
    localStorage.setItem('rms_owner_pin', '1234');
  });
  await page.route(`${API}/pages/sarah-k`, route => route.fulfill({
    json: { slug: 'sarah-k', ownerName: 'Sarah K', items, pendingBookings: [], activeBookings: [] },
  }));
  await page.goto('/slices/owner/manage-items/');
}

test.describe('Item photos', () => {
  test('no request ever goes to Supabase and the page carries no key', async ({ page }) => {
    const hosts = [];
    page.on('request', r => hosts.push(new URL(r.url()).host));
    await openManage(page, []);
    await page.waitForLoadState('networkidle');
    expect(hosts.some(h => h.includes('supabase'))).toBe(false);
    const html = await page.content();
    expect(html).not.toContain('supabase');
    expect(await page.evaluate(() => JSON.stringify(window.RMS))).not.toContain('SUPABASE');
  });

  test('a photo path from the API is shown from the API host', async ({ page }) => {
    await openManage(page, [{ itemId: 'tent', name: 'Tent', dailyRate: 100, photoUrl: '/api/rms/photos/abc123', status: 'available' }]);
    const src = await page.locator('.item-manage-card img').first().getAttribute('src');
    expect(src).toBe('https://labsapi-hmeva5cfhdfkejhz.westeurope-01.azurewebsites.net/api/rms/photos/abc123');
  });

  test('uploading posts the picture to the API with the owner PIN', async ({ page }) => {
    await openManage(page, []);
    let seen;
    await page.route(`${API}/pages/sarah-k/items/tent/photo`, route => {
      seen = { method: route.request().method(), pin: route.request().headers()['x-owner-pin'], type: route.request().headers()['content-type'], size: route.request().postDataBuffer()?.length };
      route.fulfill({ json: { itemId: 'tent', photoId: 'p1', photoUrl: '/api/rms/photos/p1' } });
    });
    const res = await page.evaluate(async (b64) => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      // a real PNG-ish source: draw a canvas so compress() has something to load
      const c = document.createElement('canvas'); c.width = 40; c.height = 30;
      c.getContext('2d').fillRect(0, 0, 40, 30);
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      const out = await RMS.uploadListingImage('sarah-k', 'tent', new File([blob], 'x.png', { type: 'image/png' }));
      return out;
    }, JPEG.toString('base64'));
    expect(seen.method).toBe('POST');
    expect(seen.pin).toBe('1234');
    expect(seen.type).toBe('image/jpeg');
    expect(seen.size).toBeGreaterThan(0);
    expect(seen.size).toBeLessThanOrEqual(300 * 1024);
    expect(res.url).toBe(`${API.replace('/api/rms', '')}/api/rms/photos/p1`);
  });

  test('the edit sheet has a Remove photo button only for an item with a photo, and it deletes via the API', async ({ page }) => {
    await openManage(page, [
      { itemId: 'tent', name: 'Tent', dailyRate: 100, photoUrl: '/api/rms/photos/abc123', status: 'available' },
      { itemId: 'drill', name: 'Drill', dailyRate: 50, photoUrl: null, status: 'available' },
    ]);
    let deleted = false;
    await page.route(`${API}/pages/sarah-k/items/tent/photo`, route => {
      deleted = route.request().method() === 'DELETE' && route.request().headers()['x-owner-pin'] === '1234';
      route.fulfill({ json: { itemId: 'tent', removed: true } });
    });

    await page.evaluate(() => openEditModal('drill'));
    await expect(page.locator('#removeItemPhoto')).toBeHidden();
    await page.evaluate(() => Modal.close('editItemModal'));

    await page.evaluate(() => openEditModal('tent'));
    await expect(page.locator('#removeItemPhoto')).toBeVisible();
    await page.locator('#removeItemPhoto').click();
    await expect.poll(() => deleted).toBe(true);
  });
});
