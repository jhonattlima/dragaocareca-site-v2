// Existing API/feed/Telegram URLs contain a fragment, which never reaches the server.
// This compatibility adapter must therefore run in the browser, including history changes.
export function legacyEpisodePath(hash: string): string | null {
  const match = /^#\/episode\/([1-9]\d*)\/?$/.exec(hash);
  return match ? `/podcast/${match[1]}` : null;
}
