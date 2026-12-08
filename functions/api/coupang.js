export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const keyword = url.searchParams.get("keyword");

  if (!keyword) {
    return new Response(JSON.stringify({ error: "검색 키워드가 필요합니다." }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }

  const ACCESS_KEY = env.COUPANG_ACCESS_KEY;
  const SECRET_KEY = env.COUPANG_SECRET_KEY;

  if (!ACCESS_KEY || !SECRET_KEY) {
    return new Response(JSON.stringify({ error: "API 키가 설정되지 않았습니다." }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }

  const method = "GET";
  const path = "/v2/providers/affiliate_open_api/apis/openapi/products/search";
  const query = `keyword=${encodeURIComponent(keyword)}&limit=4`;

  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const datetime =
    String(now.getUTCFullYear()).slice(-2) +
    pad(now.getUTCMonth() + 1) +
    pad(now.getUTCDate()) +
    "T" +
    pad(now.getUTCHours()) +
    pad(now.getUTCMinutes()) +
    pad(now.getUTCSeconds()) +
    "Z";

  const message = datetime + method + path + query;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(SECRET_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  const signature = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  const authorization = `CEA algorithm=HmacSHA256, access-key=${ACCESS_KEY}, signed-date=${datetime}, signature=${signature}`;

  try {
    const apiRes = await fetch(`https://api-gateway.coupang.com${path}?${query}`, {
      method: "GET",
      headers: {
        "Authorization": authorization,
        "Content-Type": "application/json;charset=UTF-8"
      }
    });

    const data = await apiRes.json();
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        "Content-Type": "application/json;charset=UTF-8",
        "Cache-Control": "public, max-age=3600"
      }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "쿠팡 API 호출 실패", detail: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
