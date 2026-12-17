'use strict';
const weights = require('./providers/llama-install');

// Read only the local download markers. Never wake inference for a UI refresh.
function downloadProgress() {
  try {
    if (weights.selected() && weights.state() === 'downloading') return weights.progress();
  } catch { /* A missing or changing marker needs no toolbar row. */ }
}

function memoryLabel(pending, _waiting, failed) {
  return `Mem${pending ? ` ↻${pending}` : ''}${failed ? ` !${failed}` : ''}`;
}
module.exports = { downloadProgress, memoryLabel };
