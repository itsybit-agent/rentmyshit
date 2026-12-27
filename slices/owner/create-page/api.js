// Owner Create Page — slice API
// Requires: slices/shared/api.js (apiFetch, RMS core)

function createOwnerPage(data) {
  return RMS.apiFetch('/pages', { method: 'POST', body: JSON.stringify(data), silent: true }); // caller handles 409
}

function createListing(data) {
  const { pageSlug, ...body } = data;
  return RMS.apiFetch(`/pages/${encodeURIComponent(pageSlug)}/items`, { method: 'POST', body: JSON.stringify(body) });
}

async function uploadListingImage(slug, id, file) {
  if (!window.ImageUpload) throw new Error('ImageUpload library not loaded');
  const res = await ImageUpload.compressAndUpload(file, slug, id);
  return { url: RMS.photoSrc(res.photoUrl) };
}

Object.assign(window.RMS, {
  createOwnerPage,
  createListing,
  uploadListingImage,
});
