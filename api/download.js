import { readFileSync } from 'node:fs';
import { createDownloadHandler } from '../download/handler.js';

const manifest = JSON.parse(
  readFileSync(new URL('../src/content/downloads.json', import.meta.url), 'utf8'),
);

const handle = createDownloadHandler({ manifest });

export default {
  fetch(request) {
    return handle(request);
  },
};
