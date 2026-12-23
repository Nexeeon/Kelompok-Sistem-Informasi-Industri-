import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { attachSessionCookie, recordAuditLog, sanitizeUserRecord } from '@/lib/api-auth';
import { isUserActive } from '@/lib/permissions';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const identifier = String(body.email || body.username || '').trim();
    const password = String(body.password || '');

    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Email / username dan password harus diisi' },
        { status: 400 }
      );
    }

    // Cari user berdasarkan email (utama) atau username (jika tersedia di skema)
    let user: any = null;
    let userError: any = null;

    const byEmail = await supabaseAdmin
      .from('users')
      .select('*')
      .ilike('email', identifier)
      .maybeSingle();

    if (byEmail.error) {
      userError = byEmail.error;
    } else if (byEmail.data) {
      user = byEmail.data;
    } else if (!identifier.includes('@')) {
      const byUsername = await supabaseAdmin
        .from('users')
        .select('*')
        .ilike('username', identifier)
        .maybeSingle();

      if (!byUsername.error && byUsername.data) {
        user = byUsername.data;
      } else if (byUsername.error && !byUsername.error.message?.includes('username')) {
        userError = byUsername.error;
      }
    }

    if (userError || !user) {
      return NextResponse.json(
        { error: 'Email / username atau password salah' },
        { status: 401 }
      );
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return NextResponse.json(
        { error: 'Email / username atau password salah' },
        { status: 401 }
      );
    }

    const sanitized = sanitizeUserRecord(user);

    // Tolak login jika akun dinonaktifkan (is_active = false atau status = 'offline')
    if (!isUserActive(sanitized)) {
      return NextResponse.json(
        { error: 'Akun ini sedang dinonaktifkan oleh Admin.' },
        { status: 403 }
      );
    }

    await recordAuditLog({
      actorId: sanitized.id,
      actorName: sanitized.nama,
      actorRole: sanitized.role,
      action: 'LOGIN_SUCCESS',
      entityType: 'user',
      entityId: sanitized.id,
    });

    const response = NextResponse.json({
      success: true,
      user: sanitized,
    });
    return attachSessionCookie(response, sanitized.id);
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan server' },
      { status: 500 }
    );
  }
}
