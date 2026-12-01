import fs from "node:fs/promises";
const sources = {
  hero: "https://images.pexels.com/photos/7778532/pexels-photo-7778532.jpeg?auto=compress&cs=tinysrgb&w=1800",
  pothole:
    "https://www.photos-public-domain.com/wp-content/uploads/2011/11/pothole-in-the-road.jpg",
  light:
    "https://images.pexels.com/photos/10919845/pexels-photo-10919845.jpeg?auto=compress&cs=tinysrgb&w=800",
  waste:
    "https://images.pexels.com/photos/28468854/pexels-photo-28468854.jpeg?auto=compress&cs=tinysrgb&w=800",
  water:
    "https://images.pexels.com/photos/770224/pexels-photo-770224.jpeg?auto=compress&cs=tinysrgb&w=800",
};
await fs.mkdir("public/images", { recursive: true });
for (const [name, url] of Object.entries(sources)) {
  const path = "public/images/" + name + ".jpg";
  try {
    await fs.access(path);
    continue;
  } catch {}
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Error("Falha ao obter imagem " + name + ": " + r.status);
  await fs.writeFile(path, new Uint8Array(await r.arrayBuffer()));
  console.log("Imagem licenciada obtida: " + name);
}
