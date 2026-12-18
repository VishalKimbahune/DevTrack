const path = require('path');

/**
 * Sanitize a user-supplied filename for safe use inside HTTP Content-Disposition headers.
 * Strips path components, CRLF, null bytes, ASCII control chars, quotes, and backslashes.
 *
 * @param {string} filename
 * @param {string} [fallback='document']
 * @returns {string}
 */
function sanitizeFilenameForHeader(filename, fallback = 'document') {
  const raw = typeof filename === 'string' ? filename : '';
  const withoutControls = raw.replace(/[\x00-\x1f\x7f]/g, '');
  const baseName = path.basename(withoutControls.replace(/\\/g, '/'));
  const safe = baseName
    .replace(/["\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return safe || fallback;
}

module.exports = {
  sanitizeFilenameForHeader,
};
