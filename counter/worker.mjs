const origins = new Set(["https://ezapp.store", "https://silvershadow321.github.io"]);
const encoder = new TextEncoder();

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const headers = {"Cache-Control": "no-store", Vary: "Origin"};
    if (url.pathname !== "/v1/visits" || url.search) return new Response(null, {status:404});
    if (origin && !origins.has(origin)) return new Response(null, {status:403});
    if (origin) headers["Access-Control-Allow-Origin"] = origin;
    try {
      if (request.method === "POST") {
        const ip = request.headers.get("CF-Connecting-IP");
        if (!origin || !ip || !env.IP_SECRET) return new Response(null, {status:403});
        const key = await crypto.subtle.importKey("raw", encoder.encode(env.IP_SECRET),
          {name:"HMAC", hash:"SHA-256"}, false, ["sign"]);
        const tag = await crypto.subtle.sign("HMAC", key, encoder.encode(ip));
        await env.DB.prepare("INSERT INTO visitors(tag) VALUES (?) ON CONFLICT(tag) DO NOTHING").bind(tag).run();
      } else if (request.method !== "GET") {
        return new Response(null, {status:405});
      }
      const count = await env.DB.prepare(
        "SELECT base + (SELECT COALESCE(MAX(id),0) FROM visitors) AS total FROM history WHERE id=1"
      ).first("total");
      if (!Number.isSafeInteger(count)) throw new Error("Missing baseline");
      return Response.json({count}, {headers});
    } catch {
      return new Response(null, {status:503, headers});
    }
  }
};
