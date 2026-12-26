// Hosted Sites supplies trusted identity headers and owns the sign-in redirects.
const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function rider(req, env) {
  if (
    req.method !== "POST" ||
    req.headers.get("origin") !== new URL(req.url).origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return reply({}, 403);
  const id = req.headers.get("oai-authenticated-user-id");
  const email = req.headers.get("oai-authenticated-user-email");
  const { action, ids } = await req.json();
  if (!id || !email)
    return reply({ signedIn: false }, action === "me" ? 200 : 401);
  const key = "riders/" + encodeURIComponent(id) + ".json";
  if (action === "me") {
    const data = await env.BUCKET.get(key);
    return reply({ signedIn: true, ids: data ? await data.json() : [] });
  }
  if (
    action !== "save" ||
    !Array.isArray(ids) ||
    ids.length > 6 ||
    !ids.every((i) =>
      ["flat", "brakes", "chain", "clean", "tune", "wheel"].includes(i),
    )
  )
    return reply({}, 400);
  const saved = [...new Set(ids)];
  if (saved.length) await env.BUCKET.put(key, JSON.stringify(saved));
  else await env.BUCKET.delete(key);
  return reply({ signedIn: true, ids: saved });
}
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/api/rider") {
      try {
        return await rider(req, env);
      } catch {
        return reply({}, 503);
      }
    }
    const file = path === "/" ? "/index.html" : path;
    if (!Object.hasOwn(assets, file))
      return new Response("Not found", { status: 404 });
    const [type, encoded] = assets[file];
    const body =
      req.method === "HEAD"
        ? null
        : Uint8Array.from(atob(encoded), (ch) => ch.charCodeAt(0));
    return new Response(body, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=0, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
};
