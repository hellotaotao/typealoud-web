// Serves a file from an R2 bucket with what the app's downloader relies on: byte ranges, to resume
// a model that is over 2 GB, and ETags, so a poll for an unchanged manifest costs no body.

// A single byte range as R2 takes it, or null when the header is absent or not one plain range
// (such a header may be ignored, and the whole file is a valid answer).
export function parseRange(header) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '');
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) return { suffix: Number(match[2]) };
  const offset = Number(match[1]);
  if (!match[2]) return { offset };
  const end = Number(match[2]);
  return end < offset ? null : { offset, length: end - offset + 1 };
}

function sentRange(range, size) {
  if (range.suffix !== undefined) return { start: Math.max(0, size - range.suffix), end: size - 1 };
  const end = range.length === undefined ? size - 1 : Math.min(size, range.offset + range.length) - 1;
  return { start: range.offset, end };
}

function listsEtag(header, etag) {
  return header.split(',').some((value) => value.trim() === '*' || value.trim().replace(/^W\//, '') === etag);
}

export async function serveObject(request, bucket, key) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed\n', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const info = await bucket.head(key);
  if (!info) return new Response('Not found\n', { status: 404 });

  const headers = new Headers({ 'Access-Control-Allow-Origin': '*' });
  info.writeHttpMetadata(headers);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('ETag', info.httpEtag);
  headers.set('Last-Modified', info.uploaded.toUTCString());
  headers.set('X-Content-Type-Options', 'nosniff');
  if (!headers.get('Content-Type')?.startsWith('application/json')) {
    headers.set('Content-Disposition', `attachment; filename="${key.slice(key.lastIndexOf('/') + 1)}"`);
  }

  const known = request.headers.get('if-none-match');
  if (known && listsEtag(known, info.httpEtag)) return new Response(null, { status: 304, headers });

  let range = parseRange(request.headers.get('range'));
  // If-Range: the file changed since the client's first part, so it needs all of it again.
  const ifRange = request.headers.get('if-range');
  if (ifRange && ifRange !== info.httpEtag && ifRange !== info.uploaded.toUTCString()) range = null;

  let status = 200;
  let length = info.size;
  if (range) {
    const { start, end } = sentRange(range, info.size);
    if (start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
    }
    status = 206;
    length = end - start + 1;
    headers.set('Content-Range', `bytes ${start}-${end}/${info.size}`);
    range = { offset: start, length };
  }
  headers.set('Content-Length', String(length));
  if (request.method === 'HEAD') return new Response(null, { status, headers });

  // A file replaced between the two reads must not be sent under the first one's headers.
  const object = await bucket.get(key, { onlyIf: { etagMatches: info.etag }, ...(range && { range }) });
  if (!object?.body) return new Response('The file just changed, try again\n', { status: 503, headers: { 'Retry-After': '1' } });
  return new Response(object.body, { status, headers });
}
