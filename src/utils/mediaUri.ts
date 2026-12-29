// File ke naam me space, #, % ya [ ] ho to player use galat padh sakta hai
export function safeUri(uri: string): string {
  const isFile = uri.startsWith('file://');
  if (!isFile && !uri.startsWith('/')) return uri;

  const path = isFile ? uri.slice(7) : uri;
  const alreadyEncoded =
    /%[0-9A-Fa-f]{2}/.test(path) && !/[ #\[\]{}|^"<>`\\]/.test(path);

  if (alreadyEncoded) return `file://${path}`;
  return `file://${path.split('/').map(encodeURIComponent).join('/')}`;
}