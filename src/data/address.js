const cache = new Map();

export async function reverseAddress([latitude, longitude], signal) {
  const key = latitude.toFixed(5) + "," + longitude.toFixed(5);
  if (cache.has(key)) return cache.get(key);
  const params = new URLSearchParams({ lat: latitude, lon: longitude, limit: 1 });
  const response = await fetch("https://photon.komoot.io/reverse?" + params, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]),
  });
  if (!response.ok) throw Error("Serviço de endereços indisponível.");
  const { features } = await response.json();
  const place = features[0]?.properties;
  const street = place?.street || (place?.type === "street" ? place.name : "");
  const address = street && [street, place.city || place.county, place.state].filter(Boolean).join(", ");
  if (address) {
    if (cache.size >= 50) cache.delete(cache.keys().next().value);
    cache.set(key, address);
  }
  return address || "";
}
