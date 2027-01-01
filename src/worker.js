/* Davi Encanadores — Cloudflare Workers (plano GRÁTIS).
   Equivalente ao server.js (Node), sem mudar visual/animações:
   - arquivos estáticos via binding ASSETS (pasta dist/, gerada no build)
   - banco D1 (binding DB): avaliações, galeria, métricas
   - fotos do painel no KV (binding PHOTOS): sem cartão, limite 5 MB/foto
   - login admin: usuário em ADMIN_USER (wrangler.toml) e senha SOMENTE
     como secret ADMIN_PASSWORD no Cloudflare — nunca no código.
   Ver README-CLOUDFLARE.md. */

const SEED_GALLERY = [
  [1, "/assets/trabalho-1.jpg", "Reparo Hidráulico Externo", "Execução de reparo hidráulico externo em área residencial, com escavação e instalação cuidadosa.", 1, 1],
  [2, "/assets/trabalho-2.jpg", "Instalação de Aquecedor", "Instalação e ajuste de aquecedor em ambiente interno, com atenção à segurança e ao acabamento.", 2, 1],
  [3, "/assets/trabalho-3.jpg", "Manutenção Hidráulica", "Manutenção hidráulica em pia, com troca e vedação de sifão e acabamento cuidadoso.", 3, 1],
  [4, "/assets/trabalho-4.jpg", "Reparo de Ralo", "Reparo de ralo residencial para recuperar o escoamento e reduzir o risco de infiltrações.", 4, 1],
];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS reviews (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     name TEXT NOT NULL, rating INTEGER NOT NULL,
     comment TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'site',
     status TEXT NOT NULL DEFAULT 'pending', createdAt TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS gallery (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     src TEXT NOT NULL, title TEXT NOT NULL,
     description TEXT NOT NULL DEFAULT '',
     sortOrder INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS metrics (
     day TEXT PRIMARY KEY,
     pageViews INTEGER NOT NULL DEFAULT 0,
     whatsappClicks INTEGER NOT NULL DEFAULT 0,
     quoteRequests INTEGER NOT NULL DEFAULT 0,
     galleryViews INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS review_rate (
     ip TEXT PRIMARY KEY, lastAt INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS review_hits (
     ip TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS settings (
     key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
];

let dbReady = null;
function ensureDb(env) {
  if (!dbReady) {
    dbReady = (async () => {
      await env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql)));
      await env.DB.batch([
        env.DB.prepare("INSERT OR IGNORE INTO settings (key,value) VALUES ('googleReviewCount','282')"),
        env.DB.prepare("INSERT OR IGNORE INTO settings (key,value) VALUES ('googleReviewAvg','4.9')"),
      ]);
      const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM gallery").first();
      if (!row || !row.n) {
        await env.DB.batch(SEED_GALLERY.map((g) =>
          env.DB.prepare("INSERT OR IGNORE INTO gallery (id,src,title,description,sortOrder,active) VALUES (?,?,?,?,?,?)").bind(...g)));
      }
    })().catch((e) => { dbReady = null; throw e; });
  }
  return dbReady;
}

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff", ...extra },
  });
}
async function readJson(req, limit = 200_000) {
  const text = await req.text();
  if (text.length > limit) return null;
  try { return JSON.parse(text || "{}"); } catch { return {}; }
}

/* ---------- autenticação (cookie assinado, sem sessão em memória) ---------- */
const enc = new TextEncoder();
async function hmacHex(key, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function safeEqual(a, b) {
  const [ha, hb] = await Promise.all([a, b].map(async (s) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(String(s))))));
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha[i] ^ hb[i];
  return diff === 0;
}
function sessionKey(env) { return env.SESSION_SECRET || env.ADMIN_PASSWORD || ""; }
async function makeToken(env) {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7;
  return `${exp}.${await hmacHex(sessionKey(env), `davi-admin:${exp}`)}`;
}
async function isAdmin(req, env) {
  if (!sessionKey(env)) return false;
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)davi_admin=(\d+)\.([a-f0-9]{64})/);
  if (!m || Number(m[1]) < Date.now()) return false;
  return safeEqual(m[2], await hmacHex(sessionKey(env), `davi-admin:${m[1]}`));
}

/* ---------- resumo pro painel ---------- */
async function googleBase(env) {
  const { results } = await env.DB.prepare("SELECT key,value FROM settings WHERE key IN ('googleReviewCount','googleReviewAvg')").all();
  const m = {}; results.forEach(r => m[r.key] = r.value);
  const count = Math.max(0, parseInt(m.googleReviewCount) || 0);
  const avg = Math.min(5, Math.max(0, parseFloat(m.googleReviewAvg) || 0));
  return { count, avg, sum: count * avg };
}
function combinedReviews(revRow, google) {
  const siteCount = revRow.approved || 0, siteSum = revRow.sumApproved || 0;
  const count = google.count + siteCount, sum = google.sum + siteSum;
  return { googleCount: google.count, googleAvg: google.avg, siteCount,
    siteAvg: siteCount ? Math.round(siteSum/siteCount*10)/10 : 0,
    combinedCount: count, combinedAvg: count ? Math.round(sum/count*10)/10 : 0 };
}
async function summary(env) {
  const day = new Date().toISOString().slice(0, 10);
  const [todayRow, totalsRow, revRow, google] = await Promise.all([
    env.DB.prepare("SELECT * FROM metrics WHERE day = ?").bind(day).first(),
    env.DB.prepare(`SELECT COALESCE(SUM(pageViews),0) AS pageViews,
      COALESCE(SUM(whatsappClicks),0) AS whatsappClicks,
      COALESCE(SUM(quoteRequests),0) AS quoteRequests,
      COALESCE(SUM(galleryViews),0) AS galleryViews FROM metrics`).first(),
    env.DB.prepare(`SELECT COUNT(*) AS total,
      COALESCE(SUM(status='approved'),0) AS approved,
      COALESCE(SUM(status='pending'),0) AS pending,
      COALESCE(SUM(status='rejected'),0) AS rejected,
      COALESCE(SUM(CASE WHEN status='approved' THEN rating ELSE 0 END),0) AS sumApproved
      FROM reviews`).first(),
    googleBase(env),
  ]);
  const today = todayRow || { day, pageViews: 0, whatsappClicks: 0, quoteRequests: 0, galleryViews: 0 };
  const approved = revRow.approved || 0;
  return {
    today, totals: totalsRow,
    reviews: {
      total: revRow.total || 0, approved,
      pending: revRow.pending || 0, rejected: revRow.rejected || 0,
      sumApproved: revRow.sumApproved || 0,
      avgApproved: approved ? Math.round((revRow.sumApproved / approved) * 10) / 10 : 0,
      ...combinedReviews(revRow, google),
    },
    updatedAt: new Date().toISOString(),
  };
}
/* ---------- gráfico de métrica (dia/mês/ano) ---------- */
const MESES = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
function buckets(period) {
  const now = new Date(), out = [];
  if (period === "month") {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      out.push({ key: d.toISOString().slice(0, 7), label: MESES[d.getUTCMonth()] + "/" + String(d.getUTCFullYear()).slice(2) });
    }
  } else if (period === "year") {
    for (let i = 4; i >= 0; i--) {
      const y = now.getUTCFullYear() - i;
      out.push({ key: String(y), label: String(y) });
    }
  } else {
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
      out.push({ key: d.toISOString().slice(0, 10),
        label: String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0") });
    }
  }
  return out;
}
async function stats(env, metric, period) {
  const bs = buckets(period);
  const sum = {}, cnt = {};
  bs.forEach((b) => { sum[b.key] = 0; cnt[b.key] = 0; });
  const keyOf = (iso) => period === "year" ? iso.slice(0, 4) : period === "month" ? iso.slice(0, 7) : iso.slice(0, 10);
  const kinds = ["pageViews", "whatsappClicks", "quoteRequests", "galleryViews"];
  if (kinds.includes(metric)) {
    const { results } = await env.DB.prepare("SELECT day, " + metric + " AS v FROM metrics").all();
    results.forEach((r) => { const k = keyOf(r.day); if (k in sum) sum[k] += r.v || 0; });
  } else {
    const { results } = await env.DB.prepare("SELECT rating, status, createdAt FROM reviews").all();
    results.forEach((r) => {
      const k = keyOf(String(r.createdAt));
      if (!(k in sum)) return;
      if (metric === "avgApproved") { if (r.status === "approved") { sum[k] += r.rating; cnt[k]++; } }
      else if (metric === "pending") { if (r.status === "pending") sum[k]++; }
      else sum[k]++;
    });
  }
  const series = bs.map((b) => ({
    label: b.label,
    value: metric === "avgApproved" ? (cnt[b.key] ? Math.round((sum[b.key] / cnt[b.key]) * 10) / 10 : 0) : sum[b.key],
  }));
  const sumry = await summary(env);
  const cardTotals = {
    pageViews: sumry.totals.pageViews, whatsappClicks: sumry.totals.whatsappClicks,
    quoteRequests: sumry.totals.quoteRequests, galleryViews: sumry.totals.galleryViews,
    reviews: sumry.reviews.combinedCount, avgApproved: sumry.reviews.combinedAvg,
    pending: sumry.reviews.pending,
  };
  return { metric, period, series, total: series.reduce((a, s) => a + s.value, 0), cardTotal: cardTotals[metric] };
}
async function allReviews(env) {
  const { results } = await env.DB.prepare("SELECT * FROM reviews ORDER BY id DESC").all();
  return results;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = decodeURIComponent(url.pathname);
    try {
      return await handle(req, env, ctx, url, p);
    } catch (err) {
      console.error(err);
      return json({ error: "Erro interno. Tente de novo." }, 500);
    }
  },
};

async function handle(req, env, ctx, url, p) {
  if (p === "/healthz") return json({ ok: true });

  /* fotos enviadas pelo painel (KV) */
  if (p.startsWith("/assets/uploads/") && req.method === "GET") {
    const name = p.slice("/assets/uploads/".length);
    if (!/^foto-[\w-]+\.(jpg|png|webp)$/.test(name)) return new Response("Não encontrado", { status: 404 });
    const { value, metadata } = await env.PHOTOS.getWithMetadata(name, { type: "arrayBuffer" });
    if (!value) return new Response("Não encontrado", { status: 404 });
    return new Response(value, {
      headers: {
        "Content-Type": (metadata && metadata.contentType) || "image/jpeg",
        "Cache-Control": "public, max-age=604800, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (!p.startsWith("/api/")) {
    /* Estáticos (landing, admin, css/js, imagens, vendor).
       html_handling="none" no wrangler.toml: "/" e "/admin*" não são
       mapeados pelos assets, então o Worker busca o .html direto.
       E se os assets responderem redirect mesmo assim (ex.: config antiga
       em cache), segue o redirect AQUI dentro, nunca devolve pro
       navegador — devolver era o loop ERR_TOO_MANY_REDIRECTS do painel:
       /admin/avaliacoes -> 307 /admin -> Worker -> 307 /admin -> ... */
    const assetPath =
      p === "/" ? "/index.html" :
      (p === "/admin" || p === "/admin/" ||
       p === "/admin/avaliacoes" || p === "/admin/avaliacoes/") ? "/admin.html" :
      p;
    let assetReq = new Request(new URL(assetPath + url.search, url), req);
    for (let i = 0; i < 4; i++) {
      const res = await env.ASSETS.fetch(assetReq);
      const loc = res.headers.get("location");
      if (res.status < 300 || res.status >= 400 || !loc) return res;
      assetReq = new Request(new URL(loc, url), req);
    }
    return new Response("Não encontrado", { status: 404 });
  }

  await ensureDb(env);

  /* ---------- API pública ---------- */
  if (p === "/api/reviews" && req.method === "GET") {
    const [{ results }, google] = await Promise.all([
      env.DB.prepare("SELECT * FROM reviews WHERE status = 'approved' ORDER BY id DESC").all(),
      googleBase(env),
    ]);
    const revRow = { approved: results.length, sumApproved: results.reduce((a,r)=>a+(r.rating||0),0) };
    return json({ reviews: results, ...combinedReviews(revRow, google) });
  }
  if (p === "/api/reviews" && req.method === "POST") {
    const body = await readJson(req);
    if (!body) return json({ error: "Envio inválido" }, 400);
    const name = String(body.name || "").trim().slice(0, 80);
    const rating = Number(body.rating);
    if (body.website) return json({ error: "Envio inválido" }, 400); // honeypot
    if (name.length < 2 || !Number.isInteger(rating) || rating < 1 || rating > 5)
      return json({ error: "Informe seu nome e uma nota de 1 a 5 estrelas." }, 400);
    /* Anti-flood generoso (30 envios/10min por IP). Antes era 1/min:
       quem enviava várias seguidas tinha o resto recusado em silêncio
       e nunca aparecia pra aprovar. Aprovação manual já é o anti-spam. */
    const ip = req.headers.get("cf-connecting-ip") || "unknown";
    const now = Date.now();
    const hits = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM review_hits WHERE ip = ? AND at > ?").bind(ip, now - 600_000).first();
    if (hits && hits.n >= 30)
      return json({ error: "Muitas avaliações seguidas. Aguarde alguns minutos e tente de novo." }, 429);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM review_hits WHERE at < ?").bind(now - 3_600_000),
      env.DB.prepare("INSERT INTO review_hits (ip,at) VALUES (?,?)").bind(ip, now),
      env.DB.prepare("INSERT INTO reviews (name,rating,comment,source,status,createdAt) VALUES (?,?,?,'site','pending',?)")
        .bind(name, rating, "", new Date().toISOString()),
    ]);
    return json({ ok: true, status: "pending" }, 201);
  }
  if (p === "/api/gallery" && req.method === "GET") {
    const { results } = await env.DB.prepare(
      "SELECT * FROM gallery WHERE active = 1 ORDER BY sortOrder, id").all();
    return json(results);
  }
  if (p === "/api/metrics/track" && req.method === "POST") {
    const body = await readJson(req);
    const kinds = ["pageViews", "whatsappClicks", "quoteRequests", "galleryViews"];
    if (body && kinds.includes(body.kind)) {
      const day = new Date().toISOString().slice(0, 10);
      await env.DB.prepare(
        `INSERT INTO metrics (day,${body.kind}) VALUES (?,1)
         ON CONFLICT(day) DO UPDATE SET ${body.kind} = ${body.kind} + 1`).bind(day).run();
    }
    return json({ ok: true });
  }

  /* ---------- autenticação admin ---------- */
  if (p === "/api/admin/status") return json({ authenticated: await isAdmin(req, env) });
  if (p === "/api/admin/login" && req.method === "POST") {
    if (!env.ADMIN_PASSWORD)
      return json({ error: "Login admin ainda não configurado (secret ADMIN_PASSWORD)." }, 503);
    const body = await readJson(req) || {};
    const user = String(body.email || body.user || body.username || "").trim();
    const [userOk, passOk] = await Promise.all([
      safeEqual(user, env.ADMIN_USER || "DaviENC232"),
      safeEqual(String(body.password || ""), env.ADMIN_PASSWORD),
    ]);
    if (!userOk || !passOk) return json({ error: "Usuário ou senha inválidos." }, 401);
    return json({ ok: true }, 200, {
      "Set-Cookie": `davi_admin=${await makeToken(env)}; HttpOnly; Secure; Path=/; Max-Age=${60 * 60 * 24 * 7}; SameSite=Lax`,
    });
  }
  if (p === "/api/admin/logout" && req.method === "POST") {
    return json({ ok: true }, 200, {
      "Set-Cookie": "davi_admin=; HttpOnly; Secure; Path=/; Max-Age=0; SameSite=Lax",
    });
  }

  /* ---------- API admin (protegida) ---------- */
  if (p.startsWith("/api/admin/")) {
    if (!(await isAdmin(req, env))) return json({ error: "Não autorizado." }, 401);

    if (p === "/api/admin/summary" && req.method === "GET") return json(await summary(env));
    if (p === "/api/admin/stats" && req.method === "GET") {
      const metric = url.searchParams.get("metric") || "pageViews";
      const period = ["day", "month", "year"].includes(url.searchParams.get("period"))
        ? url.searchParams.get("period") : "day";
      if (!["pageViews","whatsappClicks","quoteRequests","galleryViews","reviews","avgApproved","pending"].includes(metric))
        return json({ error: "Métrica inválida." }, 400);
      return json(await stats(env, metric, period));
    }
    if (p === "/api/admin/events" && req.method === "GET") {
      /* SSE simplificado: manda o estado atual e segura ~20s;
         ao cair, o painel entra em polling de 5s (já existe no admin.js). */
      const payload = `retry: 5000\nevent: update\ndata: ${JSON.stringify({ summary: await summary(env), reviews: await allReviews(env) })}\n\n`;
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      ctx.waitUntil((async () => {
        await writer.write(enc.encode(payload));
        await new Promise((r) => setTimeout(r, 20_000));
        try { await writer.close(); } catch {}
      })());
      return new Response(readable, {
        headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
      });
    }
    if (p === "/api/admin/google-reviews" && req.method === "PUT") {
      const body = await readJson(req) || {};
      const count = Math.max(0, Math.min(1000000, parseInt(body.count) || 0));
      const avg = Math.min(5, Math.max(0, parseFloat(String(body.avg).replace(',', '.')) || 0));
      await env.DB.batch([
        env.DB.prepare("INSERT INTO settings(key,value) VALUES('googleReviewCount',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(count)),
        env.DB.prepare("INSERT INTO settings(key,value) VALUES('googleReviewAvg',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(avg)),
      ]);
      return json(await summary(env));
    }
    if (p === "/api/admin/reviews" && req.method === "GET") return json(await allReviews(env));
    if (p === "/api/admin/metrics" && req.method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT * FROM metrics ORDER BY day DESC LIMIT 30").all();
      return json(results);
    }
    if (p === "/api/admin/gallery" && req.method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT * FROM gallery ORDER BY sortOrder, id").all();
      return json(results);
    }

    const reviewMatch = p.match(/^\/api\/admin\/reviews\/(\d+)$/);
    if (reviewMatch) {
      const id = Number(reviewMatch[1]);
      if (req.method === "DELETE") {
        await env.DB.prepare("DELETE FROM reviews WHERE id = ?").bind(id).run();
        return json({ ok: true });
      }
      if (req.method === "PUT") {
        const body = await readJson(req) || {};
        if (["pending", "approved", "rejected"].includes(body.status))
          await env.DB.prepare("UPDATE reviews SET status = ? WHERE id = ?").bind(body.status, id).run();
        const row = await env.DB.prepare("SELECT * FROM reviews WHERE id = ?").bind(id).first();
        if (!row) return json({ error: "Avaliação não encontrada." }, 404);
        return json(row);
      }
    }

    if (p === "/api/admin/gallery/upload" && req.method === "POST") {
      /* Foto do painel -> KV (grátis, sem cartão). JPG/PNG/WEBP até 5 MB,
         conferindo a assinatura do arquivo (magic bytes). */
      const body = await readJson(req, 8_000_000);
      const m = body && String(body.dataUrl || "").match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!m) return json({ error: "Envie uma imagem JPG, PNG ou WEBP." }, 400);
      const bin = atob(m[2]);
      if (!bin.length || bin.length > 5 * 1024 * 1024)
        return json({ error: "A foto deve ter no máximo 5 MB." }, 400);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const ascii = (a, b) => String.fromCharCode(...bytes.slice(a, b));
      const magicOk =
        (m[1] === "jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
        (m[1] === "png" && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) ||
        (m[1] === "webp" && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP");
      if (!magicOk) return json({ error: "Arquivo não é uma imagem válida." }, 400);
      const title = String(body.title || "").trim().slice(0, 160);
      const description = String(body.description || "").slice(0, 1200);
      if (!body.replaceId && title.length < 2)
        return json({ error: "Informe o título da foto." }, 400);
      const ext = m[1] === "jpeg" ? "jpg" : m[1];
      const rand = [...crypto.getRandomValues(new Uint8Array(4))]
        .map((b) => b.toString(16).padStart(2, "0")).join("");
      const name = `foto-${Date.now()}-${rand}.${ext}`;
      await env.PHOTOS.put(name, bytes, { metadata: { contentType: `image/${m[1]}` } });
      const src = `/assets/uploads/${name}`;
      if (body.replaceId) {
        const item = await env.DB.prepare("SELECT * FROM gallery WHERE id = ?")
          .bind(Number(body.replaceId)).first();
        if (!item) return json({ error: "Foto não encontrada." }, 404);
        await env.DB.prepare(
          "UPDATE gallery SET src = ?, title = ?, description = ?, active = 1 WHERE id = ?")
          .bind(src, title.length >= 2 ? title : item.title,
                description || item.description, item.id).run();
        return json(await env.DB.prepare("SELECT * FROM gallery WHERE id = ?").bind(item.id).first());
      }
      const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM gallery").first();
      const info = await env.DB.prepare(
        "INSERT INTO gallery (src,title,description,sortOrder,active) VALUES (?,?,?,?,1)")
        .bind(src, title, description, (count.n || 0) + 1).run();
      return json(await env.DB.prepare("SELECT * FROM gallery WHERE id = ?")
        .bind(info.meta.last_row_id).first(), 201);
    }

    if (p === "/api/admin/gallery" && req.method === "POST") {
      const body = await readJson(req) || {};
      const src = String(body.src || "").slice(0, 500);
      const title = String(body.title || "").slice(0, 160);
      if (!src || title.length < 2) return json({ error: "Informe URL e título da foto." }, 400);
      const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM gallery").first();
      const info = await env.DB.prepare(
        "INSERT INTO gallery (src,title,description,sortOrder,active) VALUES (?,?,?,?,1)")
        .bind(src, title, String(body.description || "").slice(0, 1200),
              Number(body.sortOrder) || (count.n || 0) + 1).run();
      return json(await env.DB.prepare("SELECT * FROM gallery WHERE id = ?")
        .bind(info.meta.last_row_id).first(), 201);
    }

    const galleryMatch = p.match(/^\/api\/admin\/gallery\/(\d+)$/);
    if (galleryMatch) {
      const id = Number(galleryMatch[1]);
      const item = await env.DB.prepare("SELECT * FROM gallery WHERE id = ?").bind(id).first();
      if (!item) return json({ error: "Foto não encontrada." }, 404);
      if (req.method === "DELETE") {
        await env.DB.prepare("UPDATE gallery SET active = 0 WHERE id = ?").bind(id).run();
        return json({ ok: true });
      }
      if (req.method === "PUT") {
        const body = await readJson(req) || {};
        await env.DB.prepare(
          "UPDATE gallery SET src = ?, title = ?, description = ?, sortOrder = ?, active = ? WHERE id = ?")
          .bind(
            body.src !== undefined ? String(body.src).slice(0, 500) : item.src,
            body.title !== undefined ? String(body.title).slice(0, 160) : item.title,
            body.description !== undefined ? String(body.description).slice(0, 1200) : item.description,
            body.sortOrder !== undefined ? (Number(body.sortOrder) || item.sortOrder) : item.sortOrder,
            body.active !== undefined ? (body.active ? 1 : 0) : item.active,
            id).run();
        return json(await env.DB.prepare("SELECT * FROM gallery WHERE id = ?").bind(id).first());
      }
    }
    return json({ error: "Rota não encontrada." }, 404);
  }
  return json({ error: "Rota não encontrada." }, 404);
}
