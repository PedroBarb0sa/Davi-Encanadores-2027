/* Davi Encanadores — servidor completo, zero dependências (só Node.js 18+).
   Serve a landing page, o painel /admin/avaliacoes e a API:
   avaliações (só estrelas, sem comentário), métricas e galeria.
   Banco: arquivo JSON em data/db.json (criado sozinho na 1ª execução).
   Configuração por variáveis de ambiente — ver .env.example / README.txt. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
/* Login admin já configurado (usuário + senha guardada SÓ como hash
   scrypt com salt — nunca em texto puro). Pra trocar na hospedagem,
   defina ADMIN_EMAIL (usuário ou e-mail) e ADMIN_PASSWORD no ambiente:
   eles sobrescrevem o login configurado abaixo. */
const ADMIN_USER = "DaviENC232";
const ADMIN_PASS_SALT = "4be95b4006c611a53d24780d47cdc9ff";
const ADMIN_PASS_HASH = "e9570a23776c33b5132e032e28c99a6f090ae9a55138bc913be8da86819a96f7a777e7bf086f43cdd1e8cc59bde22fac30cd8666fe2073ab0c4e3cc243c2b932";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
function checkAdminLogin(user, password) {
  const u = String(user || "").trim();
  if (ADMIN_EMAIL && ADMIN_PASSWORD)
    return safeEqual(u.toLowerCase(), ADMIN_EMAIL) && safeEqual(String(password || ""), ADMIN_PASSWORD);
  if (!safeEqual(u, ADMIN_USER)) {
    crypto.scryptSync(String(password || ""), ADMIN_PASS_SALT, 64); // tempo parecido
    return false;
  }
  const derived = crypto.scryptSync(String(password || ""), Buffer.from(ADMIN_PASS_SALT, "hex"), 64);
  return crypto.timingSafeEqual(derived, Buffer.from(ADMIN_PASS_HASH, "hex"));
}
const DB_FILE = process.env.DB_FILE || path.join(ROOT, "data", "db.json");
/* Fotos do painel: em produção aponte pro disco persistente (UPLOADS_DIR). */
const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(ROOT, "assets", "uploads");

const seedGallery = [
  { id: 1, src: "/assets/trabalho-1.jpg", title: "Reparo Hidráulico Externo", description: "Execução de reparo hidráulico externo em área residencial, com escavação e instalação cuidadosa.", sortOrder: 1, active: 1 },
  { id: 2, src: "/assets/trabalho-2.jpg", title: "Instalação de Aquecedor", description: "Instalação e ajuste de aquecedor em ambiente interno, com atenção à segurança e ao acabamento.", sortOrder: 2, active: 1 },
  { id: 3, src: "/assets/trabalho-3.jpg", title: "Manutenção Hidráulica", description: "Manutenção hidráulica em pia, com troca e vedação de sifão e acabamento cuidadoso.", sortOrder: 3, active: 1 },
  { id: 4, src: "/assets/trabalho-4.jpg", title: "Reparo de Ralo", description: "Reparo de ralo residencial para recuperar o escoamento e reduzir o risco de infiltrações.", sortOrder: 4, active: 1 },
];

function loadDb() {
  try {
    const db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    if (Array.isArray(db.reviews) && Array.isArray(db.gallery) && db.metrics) return db;
  } catch {}
  return { reviews: [], gallery: seedGallery, metrics: {}, nextReviewId: 1, nextGalleryId: 5 };
}
let db = loadDb();
function saveDb() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
saveDb();

const sessions = new Map(); // token -> expira em
function isAdmin(req) {
  const cookie = req.headers.cookie || "";
  const m = cookie.match(/(?:^|;\s*)davi_admin=([a-f0-9]{64})/);
  if (!m) return false;
  const exp = sessions.get(m[1]);
  return Boolean(exp && exp > Date.now());
}
function safeEqual(a, b) {
  const ba = Buffer.from(String(a)), bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml" };
const BLOCKED = [/^\/data\//, /^\/sistema-original\//, /^\/server\.js$/, /^\/package\.json$/, /^\/\.env/, /^\/(render\.yaml|railway\.json|fly\.toml|Dockerfile|Procfile|README[^/]*)$/];

function send(res, code, body, type = "application/json; charset=utf-8", extra = {}) {
  res.writeHead(code, { "Content-Type": type, "X-Content-Type-Options": "nosniff", ...extra });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req, limit = 200_000) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => { data += c; if (data.length > limit) req.destroy(); });
    req.on("end", () => { try { resolve(JSON.parse(data || "{}")); } catch { resolve({}); } });
    req.on("error", () => resolve({}));
  });
}


/* ---------- resumo + tempo real (SSE) pro painel ---------- */
function summary() {
  const day = new Date().toISOString().slice(0, 10);
  const today = db.metrics[day] || { day, pageViews: 0, whatsappClicks: 0, quoteRequests: 0, galleryViews: 0 };
  const totals = { pageViews: 0, whatsappClicks: 0, quoteRequests: 0, galleryViews: 0 };
  Object.values(db.metrics).forEach((m) => Object.keys(totals).forEach((k) => totals[k] += m[k] || 0));
  const approved = db.reviews.filter((r) => r.status === "approved");
  const sumApproved = approved.reduce((a, r) => a + r.rating, 0);
  return {
    today, totals,
    reviews: {
      total: db.reviews.length,
      approved: approved.length,
      pending: db.reviews.filter((r) => r.status === "pending").length,
      rejected: db.reviews.filter((r) => r.status === "rejected").length,
      sumApproved,
      avgApproved: approved.length ? Math.round((sumApproved / approved.length) * 10) / 10 : 0,
    },
    updatedAt: new Date().toISOString(),
  };
}
const sseClients = new Set();
function broadcast() {
  if (!sseClients.size) return;
  const payload = `event: update\ndata: ${JSON.stringify({ summary: summary(), reviews: db.reviews })}\n\n`;
  sseClients.forEach((res) => { try { res.write(payload); } catch { sseClients.delete(res); } });
}

const recentReviews = new Map(); // ip -> [timestamps] anti-flood generoso
const MESES = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
function stats(metric, period) {
  const now = new Date(), bs = [];
  if (period === "month") for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    bs.push({ key: d.toISOString().slice(0, 7), label: MESES[d.getUTCMonth()] + "/" + String(d.getUTCFullYear()).slice(2) });
  } else if (period === "year") for (let i = 4; i >= 0; i--) {
    const y = now.getUTCFullYear() - i; bs.push({ key: String(y), label: String(y) });
  } else for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    bs.push({ key: d.toISOString().slice(0, 10),
      label: String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0") });
  }
  const sum = {}, cnt = {};
  bs.forEach((b) => { sum[b.key] = 0; cnt[b.key] = 0; });
  const keyOf = (iso) => period === "year" ? iso.slice(0, 4) : period === "month" ? iso.slice(0, 7) : iso.slice(0, 10);
  if (["pageViews","whatsappClicks","quoteRequests","galleryViews"].includes(metric)) {
    Object.values(db.metrics).forEach((m) => { const k = keyOf(m.day); if (k in sum) sum[k] += m[metric] || 0; });
  } else db.reviews.forEach((r) => {
    const k = keyOf(String(r.createdAt)); if (!(k in sum)) return;
    if (metric === "avgApproved") { if (r.status === "approved") { sum[k] += r.rating; cnt[k]++; } }
    else if (metric === "pending") { if (r.status === "pending") sum[k]++; }
    else sum[k]++;
  });
  const series = bs.map((b) => ({ label: b.label,
    value: metric === "avgApproved" ? (cnt[b.key] ? Math.round((sum[b.key] / cnt[b.key]) * 10) / 10 : 0) : sum[b.key] }));
  return { metric, period, series, total: series.reduce((a, s) => a + s.value, 0) };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const p = decodeURIComponent(url.pathname);

  /* ---------- API pública ---------- */
  if (p === "/healthz") return send(res, 200, { ok: true });
  if (p === "/api/reviews" && req.method === "GET") {
    return send(res, 200, db.reviews.filter((r) => r.status === "approved"));
  }
  if (p === "/api/reviews" && req.method === "POST") {
    const body = await readBody(req);
    const name = String(body.name || "").trim().slice(0, 80);
    const rating = Number(body.rating);
    if (body.website) return send(res, 400, { error: "Envio inválido" }); // honeypot
    if (name.length < 2 || !Number.isInteger(rating) || rating < 1 || rating > 5)
      return send(res, 400, { error: "Informe seu nome e uma nota de 1 a 5 estrelas." });
    const ip = req.socket.remoteAddress || "unknown";
    const hits = (recentReviews.get(ip) || []).filter((t) => Date.now() - t < 600_000);
    if (hits.length >= 30)
      return send(res, 429, { error: "Muitas avaliações seguidas. Aguarde alguns minutos e tente de novo." });
    hits.push(Date.now()); recentReviews.set(ip, hits);
    const review = { id: db.nextReviewId++, name, rating, comment: "", source: "site", status: "pending", createdAt: new Date().toISOString() };
    db.reviews.unshift(review); saveDb(); broadcast();
    return send(res, 201, { ok: true, status: "pending" });
  }
  if (p === "/api/gallery" && req.method === "GET") {
    return send(res, 200, db.gallery.filter((g) => g.active === 1).sort((a, b) => a.sortOrder - b.sortOrder));
  }
  if (p === "/api/metrics/track" && req.method === "POST") {
    const body = await readBody(req);
    const kinds = ["pageViews", "whatsappClicks", "quoteRequests", "galleryViews"];
    if (kinds.includes(body.kind)) {
      const day = new Date().toISOString().slice(0, 10);
      db.metrics[day] = db.metrics[day] || { day, pageViews: 0, whatsappClicks: 0, quoteRequests: 0, galleryViews: 0 };
      db.metrics[day][body.kind]++; saveDb(); broadcast();
    }
    return send(res, 200, { ok: true });
  }

  /* ---------- autenticação admin ---------- */
  if (p === "/api/admin/status") return send(res, 200, { authenticated: isAdmin(req) });
  if (p === "/api/admin/login" && req.method === "POST") {
    const body = await readBody(req);
    const ok = checkAdminLogin(body.email || body.user || body.username, body.password);
    if (!ok) return send(res, 401, { error: "Usuário ou senha inválidos." });
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, Date.now() + 1000 * 60 * 60 * 24 * 7);
    return send(res, 200, { ok: true }, "application/json; charset=utf-8", {
      "Set-Cookie": `davi_admin=${token}; HttpOnly; Path=/; Max-Age=${60 * 60 * 24 * 7}; SameSite=Lax`,
    });
  }
  if (p === "/api/admin/logout" && req.method === "POST") {
    return send(res, 200, { ok: true }, "application/json; charset=utf-8", {
      "Set-Cookie": "davi_admin=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax",
    });
  }

  /* ---------- API admin (protegida) ---------- */
  if (p.startsWith("/api/admin/")) {
    if (!isAdmin(req)) return send(res, 401, { error: "Não autorizado." });
    if (p === "/api/admin/summary" && req.method === "GET")
      return send(res, 200, summary());
    if (p === "/api/admin/stats" && req.method === "GET") {
      const metric = url.searchParams.get("metric") || "pageViews";
      const period = ["day","month","year"].includes(url.searchParams.get("period"))
        ? url.searchParams.get("period") : "day";
      if (!["pageViews","whatsappClicks","quoteRequests","galleryViews","reviews","avgApproved","pending"].includes(metric))
        return send(res, 400, { error: "Métrica inválida." });
      return send(res, 200, stats(metric, period));
    }
    if (p === "/api/admin/events" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache",
        Connection: "keep-alive", "X-Accel-Buffering": "no" });
      res.write(`event: update\ndata: ${JSON.stringify({ summary: summary(), reviews: db.reviews })}\n\n`);
      sseClients.add(res);
      const hb = setInterval(() => { try { res.write(": ping\n\n"); } catch {} }, 25000);
      req.on("close", () => { clearInterval(hb); sseClients.delete(res); });
      return;
    }
    if (p === "/api/admin/reviews" && req.method === "GET") return send(res, 200, db.reviews);
    if (p === "/api/admin/metrics" && req.method === "GET")
      return send(res, 200, Object.values(db.metrics).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 30));
    if (p === "/api/admin/gallery" && req.method === "GET")
      return send(res, 200, [...db.gallery].sort((a, b) => a.sortOrder - b.sortOrder));
    const reviewMatch = p.match(/^\/api\/admin\/reviews\/(\d+)$/);
    if (reviewMatch) {
      const id = Number(reviewMatch[1]);
      if (req.method === "DELETE") { db.reviews = db.reviews.filter((r) => r.id !== id); saveDb(); broadcast(); return send(res, 200, { ok: true }); }
      if (req.method === "PUT") {
        const body = await readBody(req);
        const r = db.reviews.find((x) => x.id === id);
        if (!r) return send(res, 404, { error: "Avaliação não encontrada." });
        if (["pending", "approved", "rejected"].includes(body.status)) r.status = body.status;
        saveDb(); broadcast(); return send(res, 200, r);
      }
    }
    if (p === "/api/admin/gallery/upload" && req.method === "POST") {
      /* Upload de foto pelo painel (só admin logado chega aqui).
         Aceita JPG/PNG/WEBP até 5 MB, confere a assinatura do arquivo
         (magic bytes) e salva com nome gerado em assets/uploads/. */
      const body = await readBody(req, 8_000_000);
      const m = String(body.dataUrl || "").match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!m) return send(res, 400, { error: "Envie uma imagem JPG, PNG ou WEBP." });
      const buf = Buffer.from(m[2], "base64");
      if (!buf.length || buf.length > 5 * 1024 * 1024)
        return send(res, 400, { error: "A foto deve ter no máximo 5 MB." });
      const magicOk =
        (m[1] === "jpeg" && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) ||
        (m[1] === "png" && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) ||
        (m[1] === "webp" && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP");
      if (!magicOk) return send(res, 400, { error: "Arquivo não é uma imagem válida." });
      const ext = m[1] === "jpeg" ? "jpg" : m[1];
      const name = `foto-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
      const dir = UPLOADS_DIR;
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, name), buf);
      const src = `/assets/uploads/${name}`;
      const title = String(body.title || "").trim().slice(0, 160);
      const description = String(body.description || "").slice(0, 1200);
      if (body.replaceId) {
        const item = db.gallery.find((g) => g.id === Number(body.replaceId));
        if (!item) return send(res, 404, { error: "Foto não encontrada." });
        item.src = src;
        if (title.length >= 2) item.title = title;
        if (description) item.description = description;
        item.active = 1;
        saveDb(); return send(res, 200, item);
      }
      if (title.length < 2) return send(res, 400, { error: "Informe o título da foto." });
      const item = { id: db.nextGalleryId++, src, title, description, sortOrder: db.gallery.length + 1, active: 1 };
      db.gallery.push(item); saveDb(); return send(res, 201, item);
    }
    if (p === "/api/admin/gallery" && req.method === "POST") {
      const body = await readBody(req);
      const item = { id: db.nextGalleryId++, src: String(body.src || "").slice(0, 500), title: String(body.title || "").slice(0, 160), description: String(body.description || "").slice(0, 1200), sortOrder: Number(body.sortOrder) || db.gallery.length + 1, active: 1 };
      if (!item.src || item.title.length < 2) return send(res, 400, { error: "Informe URL e título da foto." });
      db.gallery.push(item); saveDb(); return send(res, 201, item);
    }
    const galleryMatch = p.match(/^\/api\/admin\/gallery\/(\d+)$/);
    if (galleryMatch) {
      const id = Number(galleryMatch[1]);
      const item = db.gallery.find((g) => g.id === id);
      if (!item) return send(res, 404, { error: "Foto não encontrada." });
      if (req.method === "DELETE") { item.active = 0; saveDb(); return send(res, 200, { ok: true }); }
      if (req.method === "PUT") {
        const body = await readBody(req);
        if (body.src !== undefined) item.src = String(body.src).slice(0, 500);
        if (body.title !== undefined) item.title = String(body.title).slice(0, 160);
        if (body.description !== undefined) item.description = String(body.description).slice(0, 1200);
        if (body.sortOrder !== undefined) item.sortOrder = Number(body.sortOrder) || item.sortOrder;
        if (body.active !== undefined) item.active = body.active ? 1 : 0;
        saveDb(); return send(res, 200, item);
      }
    }
    return send(res, 404, { error: "Rota não encontrada." });
  }
  if (p.startsWith("/api/")) return send(res, 404, { error: "Rota não encontrada." });

  /* ---------- arquivos estáticos ---------- */
  let file = p === "/" ? "/index.html" : p;
  if (p === "/admin" || p === "/admin/avaliacoes") file = "/admin.html";
  if (BLOCKED.some((re) => re.test(file))) return send(res, 404, "Não encontrado", "text/plain; charset=utf-8");
  let full = path.normalize(path.join(ROOT, file));
  if (file.startsWith("/assets/uploads/"))
    full = path.normalize(path.join(UPLOADS_DIR, path.basename(file)));
  if ((!full.startsWith(ROOT) && !full.startsWith(path.normalize(UPLOADS_DIR))) || !fs.existsSync(full) || fs.statSync(full).isDirectory())
    return send(res, 404, "Página não encontrada. Voltar: /", "text/plain; charset=utf-8");
  const type = MIME[path.extname(full).toLowerCase()] || "application/octet-stream";
  const cache = file.startsWith("/assets/") || file.startsWith("/vendor/")
    ? "public, max-age=604800" : "no-cache";
  return send(res, 200, fs.readFileSync(full), type, { "Cache-Control": cache });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Davi Encanadores rodando em http://localhost:${PORT}`);
  console.log(`Painel admin: http://localhost:${PORT}/admin/avaliacoes`);
  if ((ADMIN_EMAIL && !ADMIN_PASSWORD) || (!ADMIN_EMAIL && ADMIN_PASSWORD))
    console.log("AVISO: defina ADMIN_EMAIL e ADMIN_PASSWORD juntos, ou nenhum dos dois (vale o login ja configurado).");
});
