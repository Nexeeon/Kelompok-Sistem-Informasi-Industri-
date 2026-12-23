import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import {
  BaseRole,
  hasAnyPermission,
  hasPermission,
  isUserActive,
  normalizeRole,
  PermissionKey,
  resolveUserPermissions,
  SessionUser,
} from '@/lib/permissions';

export const SESSION_COOKIE_NAME = 'nexatech_session';

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'nexatech-erp-dev-fallback-secret'
  );
}

export function signSessionToken(userId: number): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, iat: Date.now() }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): { userId: number } | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const userId = Number(parsed?.userId);
    if (!Number.isFinite(userId) || userId <= 0) return null;
    return { userId };
  } catch {
    return null;
  }
}

export function attachSessionCookie(response: NextResponse, userId: number): NextResponse {
  const token = signSessionToken(userId);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}

export function sanitizeUserRecord(row: any): SessionUser {
  const role: BaseRole = normalizeRole(row.role);
  const isActive =
    row.is_active === false || row.status === 'offline' ? false : true;
  const status: 'active' | 'offline' = isActive ? 'active' : 'offline';

  const normalized: SessionUser = {
    id: Number(row.id),
    nama: row.nama,
    email: row.email,
    username: row.username ?? (row.email ? String(row.email).split('@')[0] : null),
    role,
    job_title: row.job_title ?? null,
    permissions: Array.isArray(row.permissions) ? row.permissions : null,
    status,
    is_active: isActive,
  };

  return {
    ...normalized,
    permissions: resolveUserPermissions(normalized),
  };
}

export async function fetchUserByIdSafe(userId: number): Promise<SessionUser | null> {
  const { data, error } = await supabaseAdmin
    .from('users')
    .select('id, nama, email, username, role, job_title, permissions, is_active, status, created_at')
    .eq('id', userId)
    .single();

  if (error) {
    // Fallback if new columns have not yet been migrated
    if (error.message?.includes('column') || error.code === 'PGRST204' || error.code === '42703') {
      const fb = await supabaseAdmin
        .from('users')
        .select('id, nama, email, role, created_at')
        .eq('id', userId)
        .single();
      if (fb.error || !fb.data) return null;
      return sanitizeUserRecord({ ...fb.data, status: 'active', is_active: true });
    }
    return null;
  }

  if (!data) return null;
  return sanitizeUserRecord(data);
}

export async function getAuthenticatedActor(request: NextRequest): Promise<SessionUser | null> {
  const cookieToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const verified = verifySessionToken(cookieToken);
  if (verified) {
    return await fetchUserByIdSafe(verified.userId);
  }
  return null;
}

export async function requireActor(
  request: NextRequest,
  required?: PermissionKey | PermissionKey[]
): Promise<{ actor: SessionUser } | { errorResponse: NextResponse }> {
  const actor = await getAuthenticatedActor(request);
  if (!actor) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Sesi login tidak valid atau telah berakhir. Silakan login kembali.' },
        { status: 401 }
      ),
    };
  }

  if (!isUserActive(actor)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Akun ini sedang dinonaktifkan oleh Admin.' },
        { status: 403 }
      ),
    };
  }

  if (required) {
    const allowed = Array.isArray(required)
      ? hasAnyPermission(actor, required)
      : hasPermission(actor, required);

    if (!allowed) {
      return {
        errorResponse: NextResponse.json(
          { error: '403 — Akses Dibatasi. Anda tidak memiliki hak akses untuk fitur ini.' },
          { status: 403 }
        ),
      };
    }
  }

  return { actor };
}

export async function recordAuditLog(params: {
  actorId?: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | number;
  metadata?: Record<string, any>;
}) {
  try {
    await supabaseAdmin.from('audit_logs').insert([
      {
        actor_id: params.actorId ?? null,
        actor_name: params.actorName,
        actor_role: params.actorRole,
        action: params.action,
        entity_type: params.entityType,
        entity_id: String(params.entityId),
        metadata: params.metadata || {},
      },
    ]);
  } catch (err) {
    console.warn('Audit log insert skipped/failed:', err);
  }
}

export async function createAppNotifications(
  entries: Array<{
    targetRole: BaseRole;
    targetAccountId?: number | null;
    title: string;
    message: string;
    referenceType?: string | null;
    referenceId?: string | number | null;
  }>
) {
  if (entries.length === 0) return;
  try {
    await supabaseAdmin.from('app_notifications').insert(
      entries.map((e) => ({
        target_role: e.targetRole,
        target_account_id: e.targetAccountId ?? null,
        title: e.title,
        message: e.message,
        reference_type: e.referenceType ?? null,
        reference_id: e.referenceId !== undefined && e.referenceId !== null ? String(e.referenceId) : null,
        is_read: false,
        read_by: [],
      }))
    );
  } catch (err) {
    console.warn('Notification insert skipped/failed:', err);
  }
}

