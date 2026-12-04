// ==============================================================================
// CAMPUSFIX AI — CRYPTOGRAPHIC SERVER SESSION ENGINE
// Web-Crypto Compatible (Node.js & Edge Runtime)
// Enforces tamper-proof server-side authentication & RBAC
// ==============================================================================

import { UserRole } from '@/types';
import { normalizeRole } from './auth';

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  departmentId?: string;
  departmentName?: string;
  isEmailVerified: boolean;
  responsibleTeamId?: string;
  exp: number; // Unix timestamp in seconds
  iat: number;
}

export const SESSION_COOKIE_NAME = 'campusfix_auth_session';
const DEFAULT_SESSION_DURATION_SECONDS = 7 * 24 * 60 * 60; // 7 days

// Server-side secret key (never exposed to client)
function getSecretKey(): string {
  return (
    process.env.SESSION_SECRET ||
    'campusfix-mamcet-pilot-secure-auth-secret-key-2026-institutional-production'
  );
}

function base64UrlEncode(str: string): string {
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return atob(base64);
}

async function getCryptoKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyData = enc.encode(getSecretKey());
  return await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

/**
 * Signs a session payload into a cryptographically secured token.
 */
export async function createSessionToken(
  user: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
    departmentId?: string;
    departmentName?: string;
    isEmailVerified?: boolean;
    responsibleTeamId?: string;
  },
  durationSeconds: number = DEFAULT_SESSION_DURATION_SECONDS
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    userId: user.id,
    email: user.email.toLowerCase().trim(),
    fullName: user.fullName,
    role: normalizeRole(user.role),
    departmentId: user.departmentId,
    departmentName: user.departmentName,
    isEmailVerified: user.isEmailVerified ?? true,
    responsibleTeamId: user.responsibleTeamId,
    iat: now,
    exp: now + durationSeconds,
  };

  const enc = new TextEncoder();
  const payloadStr = JSON.stringify(payload);
  const encodedPayload = base64UrlEncode(payloadStr);

  const key = await getCryptoKey();
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, enc.encode(encodedPayload));
  const signatureBytes = String.fromCharCode(...new Uint8Array(signatureBuffer));
  const encodedSignature = base64UrlEncode(signatureBytes);

  return `${encodedPayload}.${encodedSignature}`;
}

/**
 * Validates a session token and returns the trusted session payload.
 * Returns null if expired, tampered with, or invalid.
 */
export async function verifySessionToken(token: string | null | undefined): Promise<SessionPayload | null> {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, encodedSignature] = parts;

  try {
    const key = await getCryptoKey();
    const enc = new TextEncoder();

    const signatureDecoded = base64UrlDecode(encodedSignature);
    const signatureBytes = new Uint8Array(signatureDecoded.length);
    for (let i = 0; i < signatureDecoded.length; i++) {
      signatureBytes[i] = signatureDecoded.charCodeAt(i);
    }

    const isValid = await crypto.subtle.verify(
      'HMAC',
      key,
      signatureBytes,
      enc.encode(encodedPayload)
    );

    if (!isValid) return null;

    const payloadJson = base64UrlDecode(encodedPayload);
    const payload = JSON.parse(payloadJson) as SessionPayload;

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) {
      return null; // Session expired
    }

    payload.role = normalizeRole(payload.role);
    return payload;
  } catch {
    return null;
  }
}

/**
 * Extracts and verifies session token from Request cookies or Authorization header.
 */
export async function getSessionFromRequest(req: Request): Promise<SessionPayload | null> {
  // 1. Check Cookie header
  const cookieHeader = req.headers.get('cookie') || '';
  const cookies = parseCookies(cookieHeader);
  const sessionToken = cookies[SESSION_COOKIE_NAME];

  if (sessionToken) {
    const verified = await verifySessionToken(sessionToken);
    if (verified) return verified;
  }

  // 2. Check Authorization Bearer header
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    const verified = await verifySessionToken(token);
    if (verified) return verified;
  }

  return null;
}

function parseCookies(header: string): Record<string, string> {
  const list: Record<string, string> = {};
  if (!header) return list;

  header.split(';').forEach((cookie) => {
    const parts = cookie.split('=');
    const key = parts.shift()?.trim();
    if (key) {
      list[key] = decodeURIComponent(parts.join('=').trim());
    }
  });

  return list;
}

/**
 * Cookie options for setting the session cookie.
 */
export function getSessionCookieOptions(durationSeconds: number = DEFAULT_SESSION_DURATION_SECONDS) {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    name: SESSION_COOKIE_NAME,
    maxAge: durationSeconds,
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    path: '/',
  };
}
