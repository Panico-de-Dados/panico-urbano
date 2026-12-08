const cache = new Map();

export async function reverseAddress([latitude, longitude], signal) {
  const key = latitude.toFixed(5) + "," + longitude.toFixed(5);
  if (cache.has(key)) return cache.get(key);
  const params = new URLSearchParams({ lat: latitude, lon: longitude, limit: 1 });
  const lookup = new AbortController();
  const abort = () => lookup.abort();
  if (signal?.aborted) return "";
  signal?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 4500);
  try {
    const response = await fetch("https://photon.komoot.io/reverse?" + params, {
      signal: lookup.signal,
    });
    if (!response.ok) throw Error("Serviço de endereços indisponível.");
    const { features } = await response.json();
    const place = features?.[0]?.properties;
    const street = place?.street || (place?.type === "street" ? place.name : "");
    if (!street) return "";
    const address = [street, place.city || place.county, place.state]
      .filter(Boolean)
      .join(", ");
    if (cache.size >= 50) cache.delete(cache.keys().next().value);
    cache.set(key, address);
    return address;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
