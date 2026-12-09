import { asc, desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, siteReviews, SiteReview, InsertSiteReview, users, siteGallery, siteMetrics, SiteGallery } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export const defaultGallery = [
  { src: "/assets/reparo-hidraulico-externo-original_48687d0a.jpg", title: "Reparo Hidráulico Externo", description: "Execução de reparo hidráulico externo em área residencial, com escavação e instalação cuidadosa.", sortOrder: 1 },
  { src: "/assets/instalacao-aquecedor-original_4f0765af.jpg", title: "Instalação de Aquecedor", description: "Instalação e ajuste de aquecedor em ambiente interno, com atenção à segurança e ao acabamento.", sortOrder: 2 },
  { src: "/assets/davi-work-detail_22b8c517.png", title: "Detalhe de serviço hidráulico", description: "Registro de um serviço hidráulico realizado com cuidado e atenção ao acabamento.", sortOrder: 3 },
  { src: "/assets/davi-gallery-original-drain_56a51ff0.png", title: "Reparo de Ralo", description: "Reparo de ralo residencial para recuperar o escoamento e reduzir o risco de infiltrações.", sortOrder: 4 },
];

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  for (const field of textFields) {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  }
  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  values.lastSignedIn ??= new Date();
  updateSet.lastSignedIn ??= new Date();
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function listSiteReviews(options: { approvedOnly?: boolean } = {}): Promise<SiteReview[]> {
  const db = await getDb();
  if (!db) return [];
  const where = options.approvedOnly ? eq(siteReviews.status, "approved") : undefined;
  try {
    return await db.select().from(siteReviews).where(where).orderBy(desc(siteReviews.createdAt));
  } catch (error) {
    console.warn("[Database] Reviews unavailable:", error instanceof Error ? error.message : "unknown error");
    return [];
  }
}

export async function createSiteReview(input: InsertSiteReview): Promise<SiteReview> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(siteReviews).values({ ...input, status: "pending" });
  const created = await db.select().from(siteReviews).where(eq(siteReviews.id, result[0].insertId)).limit(1);
  if (!created[0]) throw new Error("Review was not created");
  return created[0];
}

export async function updateSiteReview(id: number, input: Partial<Pick<SiteReview, "name" | "rating" | "comment" | "status">>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(siteReviews).set(input).where(eq(siteReviews.id, id));
  const updated = await db.select().from(siteReviews).where(eq(siteReviews.id, id)).limit(1);
  return updated[0];
}

export async function deleteSiteReview(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.delete(siteReviews).where(eq(siteReviews.id, id));
  return { success: true as const };
}

export async function recordSiteMetric(kind: "pageViews" | "whatsappClicks" | "quoteRequests" | "galleryViews") {
  const db = await getDb();
  if (!db) return;
  const day = new Date().toISOString().slice(0, 10);
  await db.insert(siteMetrics).values({ day, [kind]: 1 }).onDuplicateKeyUpdate({ set: { [kind]: sql`${siteMetrics[kind]} + 1`, updatedAt: new Date() } });
}

export async function getSiteMetrics() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(siteMetrics).orderBy(desc(siteMetrics.day)).limit(30);
}

export async function listSiteGallery(includeInactive = false): Promise<SiteGallery[]> {
  const db = await getDb();
  if (!db) return defaultGallery.map((item, index) => ({ ...item, id: index + 1, active: 1, createdAt: new Date(), updatedAt: new Date() } as SiteGallery));
  try {
    const existing = await db.select().from(siteGallery).orderBy(asc(siteGallery.sortOrder), asc(siteGallery.id));
    if (!existing.length) {
      await db.insert(siteGallery).values(defaultGallery);
      return db.select().from(siteGallery).orderBy(asc(siteGallery.sortOrder), asc(siteGallery.id));
    }
    return includeInactive ? existing : existing.filter(item => item.active === 1);
  } catch (error) {
    console.warn("[Database] Gallery unavailable:", error instanceof Error ? error.message : "unknown error");
    return defaultGallery.map((item, index) => ({ ...item, id: index + 1, active: 1, createdAt: new Date(), updatedAt: new Date() } as SiteGallery));
  }
}

export async function updateSiteGallery(id: number, input: Partial<Pick<SiteGallery, "src" | "title" | "description" | "sortOrder" | "active">>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(siteGallery).set(input).where(eq(siteGallery.id, id));
  const updated = await db.select().from(siteGallery).where(eq(siteGallery.id, id)).limit(1);
  return updated[0];
}

export async function deleteSiteGallery(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(siteGallery).set({ active: 0 }).where(eq(siteGallery.id, id));
  return { success: true as const };
}
