// OpenMU status also contains character names. Cache and publish just the total.
export function serverPlayerCount(url: string) {
  let validUntil = 0;
  let reading: Promise<number | null>;
  return () => {
    if (Date.now() >= validUntil) {
      validUntil = Date.now() + 10_000;
      reading = fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'error' }).then(async response => {
        if (!response.ok) return null;
        const { onlinePlayers, state } = await response.json();
        return state === 'Online' && Number.isSafeInteger(onlinePlayers) && onlinePlayers >= 0 ? onlinePlayers : null;
      }).catch(() => null);
    }
    return reading;
  };
}
