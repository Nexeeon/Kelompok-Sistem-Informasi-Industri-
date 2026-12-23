import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/supabase-admin';
import {
  recordAuditLog,
  requireActor,
  sanitizeUserRecord,
} from '@/lib/api-auth';
import {
  ALL_PERMISSION_KEYS,
  BaseRole,
  normalizeRole,
  PermissionKey,
} from '@/lib/permissions';

function sanitizePermissionsInput(raw: unknown): PermissionKey[] {
  if (!Array.isArray(raw)) return [];
  const validSet = new Set<string>(ALL_PERMISSION_KEYS);
  return Array.from(
    new Set(raw.filter((item): item is PermissionKey => typeof item === 'string' && validSet.has(item)))
  );
}

// GET all users (tanpa password hash)
export async function GET(request: NextRequest) {
  const auth = await requireActor(request, 'admin.kelola_akun');
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const { data: users, error } = await supabaseAdmin
      .from('users')
      .select('id, nama, email, username, role, job_title, permissions, is_active, status, created_at, updated_at')
      .order('id', { ascending: true });

    if (error) {
      if (error.message?.includes('column') || error.code === 'PGRST204' || error.code === '42703') {
        const fallback = await supabaseAdmin
          .from('users')
          .select('id, nama, email, role, status, created_at')
          .order('id', { ascending: true });

        if (fallback.error) throw fallback.error;

        return NextResponse.json({
          success: true,
          migrationPending: true,
          users: (fallback.data || []).map((u) => sanitizeUserRecord(u)),
        });
      }
      throw error;
    }

    return NextResponse.json({
      success: true,
      users: (users || []).map((u) => sanitizeUserRecord(u)),
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json(
      { error: 'Gagal mengambil data pengguna' },
      { status: 500 }
    );
  }
}

// POST - Create new user account with granular permissions
export async function POST(request: NextRequest) {
  const auth = await requireActor(request, 'admin.kelola_akun');
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    const nama = String(body.nama || '').trim();
    const rawUsername = String(body.username || '').trim().toLowerCase();
    const rawEmail = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role: BaseRole = normalizeRole(body.role);
    const jobTitle = String(body.job_title || '').trim() || null;
    const isActive = body.is_active !== false && body.status !== 'offline';
    const permissions = sanitizePermissionsInput(body.permissions);

    if (!nama || !password) {
      return NextResponse.json(
        { error: 'Nama lengkap dan password awal wajib diisi' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password minimal 6 karakter' },
        { status: 400 }
      );
    }

    const finalEmail =
      rawEmail || (rawUsername ? `${rawUsername.replace(/[^a-z0-9._-]/g, '')}@nexatech.id` : '');
    const finalUsername =
      rawUsername || (finalEmail ? finalEmail.split('@')[0] : '');

    if (!finalEmail) {
      return NextResponse.json(
        { error: 'Email atau username wajib diisi' },
        { status: 400 }
      );
    }

    if (permissions.length === 0) {
      return NextResponse.json(
        { error: 'Pilih minimal 1 hak akses fitur sebelum menyimpan akun baru' },
        { status: 400 }
      );
    }

    // Check uniqueness
    const { data: existingEmail } = await supabaseAdmin
      .from('users')
      .select('id')
      .ilike('email', finalEmail)
      .maybeSingle();

    if (existingEmail) {
      return NextResponse.json(
        { error: `Email "${finalEmail}" sudah terdaftar` },
        { status: 400 }
      );
    }

    if (finalUsername) {
      const { data: existingUsername, error: uErr } = await supabaseAdmin
        .from('users')
        .select('id')
        .ilike('username', finalUsername)
        .maybeSingle();

      if (!uErr && existingUsername) {
        return NextResponse.json(
          { error: `Username "${finalUsername}" sudah digunakan` },
          { status: 400 }
        );
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const { data: created, error } = await supabaseAdmin
      .from('users')
      .insert([
        {
          nama,
          email: finalEmail,
          username: finalUsername || null,
          password: passwordHash,
          role,
          job_title: jobTitle,
          permissions,
          is_active: isActive,
          status: isActive ? 'active' : 'offline',
          created_by: auth.actor.id,
          updated_at: new Date().toISOString(),
        },
      ])
      .select('id, nama, email, username, role, job_title, permissions, is_active, status, created_at')
      .single();

    if (error || !created) {
      if (error?.message?.includes('column') || error?.code === 'PGRST204' || error?.code === '42703') {
        return NextResponse.json(
          {
            error:
              'Kolom RBAC (username, job_title, permissions, is_active) belum ada di Supabase. Jalankan file migrasi supabase/migrations/20261223_revisi_dosen.sql terlebih dahulu.',
          },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: 'Gagal membuat akun baru: ' + (error?.message || 'Unknown error') },
        { status: 400 }
      );
    }

    const sanitized = sanitizeUserRecord(created);
    await recordAuditLog({
      actorId: auth.actor.id,
      actorName: auth.actor.nama,
      actorRole: auth.actor.role,
      action: 'USER_CREATED',
      entityType: 'user',
      entityId: sanitized.id,
      metadata: {
        email: sanitized.email,
        role: sanitized.role,
        job_title: sanitized.job_title,
        permissions_count: sanitized.permissions?.length || 0,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Akun "${sanitized.nama}" berhasil dibuat`,
      user: sanitized,
    });
  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - Update user status, profile, or granular permissions
export async function PUT(request: NextRequest) {
  const auth = await requireActor(request, 'admin.kelola_akun');
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    const {
      id,
      nama,
      email,
      username,
      role,
      job_title,
      permissions,
      status,
      is_active,
      password,
    } = body;

    const targetId = Number(id);
    if (!targetId) {
      return NextResponse.json(
        { error: 'ID pengguna wajib diisi' },
        { status: 400 }
      );
    }

    const nextIsActive =
      is_active !== undefined
        ? Boolean(is_active)
        : status !== undefined
        ? status === 'active'
        : undefined;

    // Anti-self-lockout protection
    if (targetId === auth.actor.id) {
      if (nextIsActive === false) {
        return NextResponse.json(
          { error: 'Anda tidak dapat menonaktifkan akun Admin yang sedang Anda gunakan sendiri.' },
          { status: 400 }
        );
      }
      if (permissions !== undefined) {
        const sanitizedPerms = sanitizePermissionsInput(permissions);
        if (!sanitizedPerms.includes('admin.kelola_akun')) {
          return NextResponse.json(
            { error: 'Anda tidak dapat mencabut hak akses "Kelola Akun & Hak Akses" dari akun Anda sendiri.' },
            { status: 400 }
          );
        }
      }
    }

    const updateData: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (nama !== undefined) updateData.nama = String(nama).trim();
    if (email !== undefined) updateData.email = String(email).trim().toLowerCase();
    if (username !== undefined) updateData.username = String(username).trim().toLowerCase() || null;
    if (role !== undefined) updateData.role = normalizeRole(role);
    if (job_title !== undefined) updateData.job_title = String(job_title || '').trim() || null;

    if (permissions !== undefined) {
      const sanitizedPerms = sanitizePermissionsInput(permissions);
      if (sanitizedPerms.length === 0) {
        return NextResponse.json(
          { error: 'Minimal 1 hak akses fitur harus dicentang' },
          { status: 400 }
        );
      }
      updateData.permissions = sanitizedPerms;
    }

    if (nextIsActive !== undefined) {
      updateData.is_active = nextIsActive;
      updateData.status = nextIsActive ? 'active' : 'offline';
    }

    if (password && String(password).trim().length > 0) {
      if (String(password).trim().length < 6) {
        return NextResponse.json(
          { error: 'Password baru minimal 6 karakter' },
          { status: 400 }
        );
      }
      updateData.password = await bcrypt.hash(String(password).trim(), 10);
    }

    const { data: updated, error } = await supabaseAdmin
      .from('users')
      .update(updateData)
      .eq('id', targetId)
      .select('id, nama, email, username, role, job_title, permissions, is_active, status, created_at, updated_at')
      .single();

    if (error) {
      if ((error.message?.includes('column') || error.code === 'PGRST204' || error.code === '42703')) {
        // Fallback hanya untuk status toggle lama jika migrasi belum dijalankan
        const legacyData: Record<string, any> = {};
        if (updateData.nama !== undefined) legacyData.nama = updateData.nama;
        if (updateData.email !== undefined) legacyData.email = updateData.email;
        if (updateData.role !== undefined) legacyData.role = updateData.role;
        if (updateData.status !== undefined) legacyData.status = updateData.status;
        if (updateData.password !== undefined) legacyData.password = updateData.password;

        if ('permissions' in updateData || 'job_title' in updateData || Object.keys(legacyData).length === 0) {
          return NextResponse.json(
            { error: 'Kolom RBAC belum tersedia di Supabase. Jalankan migrasi SQL terlebih dahulu.' },
            { status: 400 }
          );
        }

        const fallback = await supabaseAdmin
          .from('users')
          .update(legacyData)
          .eq('id', targetId)
          .select('id, nama, email, role, status, created_at')
          .single();

        if (fallback.error) throw fallback.error;
        return NextResponse.json({
          success: true,
          message: 'Data pengguna berhasil diperbarui',
          user: sanitizeUserRecord(fallback.data),
        });
      }

      console.error('Error updating user:', error);
      return NextResponse.json(
        { error: 'Gagal memperbarui data pengguna: ' + error.message },
        { status: 400 }
      );
    }

    const sanitized = sanitizeUserRecord(updated);
    await recordAuditLog({
      actorId: auth.actor.id,
      actorName: auth.actor.nama,
      actorRole: auth.actor.role,
      action: 'USER_UPDATED',
      entityType: 'user',
      entityId: sanitized.id,
      metadata: {
        is_active: sanitized.is_active,
        role: sanitized.role,
        job_title: sanitized.job_title,
        permissions_count: sanitized.permissions?.length || 0,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Data pengguna berhasil diperbarui',
      user: sanitized,
    });
  } catch (error) {
    console.error('Error in users PUT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
