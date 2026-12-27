// ImageUpload — client-side compression + upload to the RentMyStuff API
// The API keeps the photo itself (one per item, JPEG/PNG/WebP, at most 300 KB).
// Requires: slices/shared/api.js (RMS.apiFetch sends the owner PIN).

window.ImageUpload = {
  MAX_BYTES: 300 * 1024,

  /**
   * Compress an image file via Canvas API.
   * Max 800px wide, JPEG (quality 0.75 unless told otherwise).
   * @param {File} file
   * @param {number} [quality]
   * @returns {Promise<Blob>}
   */
  compress(file, quality = 0.75) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const MAX_W = 800;
        let w = img.width;
        let h = img.height;
        if (w > MAX_W) {
          h = Math.round(h * (MAX_W / w));
          w = MAX_W;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          blob => (blob ? resolve(blob) : reject(new Error('Compression failed'))),
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = URL.createObjectURL(file);
    });
  },

  /**
   * Compress (smaller until it fits the API's 300 KB cap) and upload an item's photo.
   * It replaces the item's previous photo.
   * @param {File} file - the original file from an <input type="file">
   * @param {string} slug - the owner's page
   * @param {string} itemId
   * @returns {Promise<{itemId: string, photoId: string, photoUrl: string}>}
   */
  async compressAndUpload(file, slug, itemId) {
    let blob = await this.compress(file);
    for (const q of [0.6, 0.45, 0.3]) {
      if (blob.size <= this.MAX_BYTES) break;
      blob = await this.compress(file, q);
    }
    return RMS.apiFetch(`/pages/${encodeURIComponent(slug)}/items/${encodeURIComponent(itemId)}/photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg' },
      body: blob,
    });
  },
};
