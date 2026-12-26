/** @param {string} filename */
export function isLocalSessionSource(filename) {
  return filename.split(/[/\\]/).slice(0, -1).some(part => /^(recordings|transcripts)$/i.test(part));
}
