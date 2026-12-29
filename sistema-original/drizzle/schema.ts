import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const siteReviews = mysqlTable("site_reviews", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  rating: int("rating").notNull(),
  comment: text("comment").notNull(),
  source: mysqlEnum("source", ["site", "google"]).default("site").notNull(),
  sourceDate: varchar("sourceDate", { length: 64 }),
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("approved").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const siteMetrics = mysqlTable("site_metrics", {
  id: int("id").autoincrement().primaryKey(),
  day: varchar("day", { length: 10 }).notNull().unique(),
  pageViews: int("pageViews").default(0).notNull(),
  whatsappClicks: int("whatsappClicks").default(0).notNull(),
  quoteRequests: int("quoteRequests").default(0).notNull(),
  galleryViews: int("galleryViews").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const siteGallery = mysqlTable("site_gallery", {
  id: int("id").autoincrement().primaryKey(),
  src: varchar("src", { length: 500 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  active: int("active").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type SiteReview = typeof siteReviews.$inferSelect;
export type InsertSiteReview = typeof siteReviews.$inferInsert;
export type SiteGallery = typeof siteGallery.$inferSelect;
