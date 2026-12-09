import crypto from "node:crypto";
import type { Request, Response } from "express";
import { ENV } from "./env";
import { getSessionCookieOptions } from "./cookies";

export const ADMIN_COOKIE = "davi_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;

function secret() { return ENV.adminPassword || ENV.cookieSecret || "davi-admin-session-secret"; }
function signature(payload: string) { return crypto.createHmac("sha256", secret()).update(payload).digest("base64url"); }

export function createAdminSession() {
  const payload = `${ENV.adminEmail}:${Date.now() + SESSION_TTL_SECONDS * 1000}`;
  return `${payload}.${signature(payload)}`;
}

export function isValidAdminCredentials(email: string, password: string) {
  if (!ENV.adminEmail || !ENV.adminPassword) return false;
  const expected = Buffer.from(ENV.adminEmail.trim().toLowerCase());
  const received = Buffer.from(email.trim().toLowerCase());
  const expectedPassword = Buffer.from(ENV.adminPassword);
  const receivedPassword = Buffer.from(password);
  return expected.length === received.length && expectedPassword.length === receivedPassword.length && crypto.timingSafeEqual(expected, received) && crypto.timingSafeEqual(expectedPassword, receivedPassword);
}

export function verifyAdminSession(req: Request) {
  const token = req.headers.cookie?.split(";").map(value => value.trim()).find(value => value.startsWith(`${ADMIN_COOKIE}=`))?.slice(ADMIN_COOKIE.length + 1);
  if (!token) return false;
  const separator = token.lastIndexOf(".");
  if (separator < 1) return false;
  const payload = token.slice(0, separator);
  const provided = token.slice(separator + 1);
  const expected = signature(payload);
  if (provided.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) return false;
  const expiresAt = Number(payload.slice(payload.lastIndexOf(":") + 1));
  return Number.isFinite(expiresAt) && expiresAt > Date.now() && payload.startsWith(`${ENV.adminEmail}:`);
}

export function setAdminSession(res: Response, req: Request) {
  res.cookie(ADMIN_COOKIE, createAdminSession(), { ...getSessionCookieOptions(req), maxAge: SESSION_TTL_SECONDS * 1000 });
}

export function clearAdminSession(res: Response, req: Request) {
  res.clearCookie(ADMIN_COOKIE, { ...getSessionCookieOptions(req), maxAge: -1 });
}
