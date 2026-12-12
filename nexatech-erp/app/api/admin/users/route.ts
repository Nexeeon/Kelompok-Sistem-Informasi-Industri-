import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/supabase';

// GET all users (without password hash)
export async function GET() {
  try {
    const { data: users, error } = await supabaseAdmin
      .from('users')
      .select('id, nama, email, role, status, created_at')
      .order('id', { ascending: true });

    if (error) {
      // Fallback if 'status' column doesn't exist yet
      if (error.message?.includes('status') || error.code === 'PGRST204') {
        const fallback = await supabaseAdmin
          .from('users')
          .select('id, nama, email, role, created_at')
          .order('id', { ascending: true });

        if (fallback.error) throw fallback.error;

        return NextResponse.json({
          success: true,
          users: (fallback.data || []).map((u) => ({ ...u, status: 'active' })),
        });
      }

      throw error;
    }

    return NextResponse.json({
      success: true,
      users: (users || []).map((u) => ({
        ...u,
        status: u.status || 'active',
      })),
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json(
      { error: 'Gagal mengambil data pengguna' },
      { status: 500 }
    );
  }
}

// PUT - Update user status or details
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, nama, email, role, status, password } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'ID pengguna wajib diisi' },
        { status: 400 }
      );
    }

    const updateData: Record<string, any> = {};
    if (nama !== undefined) updateData.nama = nama.trim();
    if (email !== undefined) updateData.email = email.trim();
    if (role !== undefined) updateData.role = role;
    if (status !== undefined) updateData.status = status;
    if (password && password.trim().length > 0) {
      updateData.password = await bcrypt.hash(password.trim(), 10);
    }

    const { data: updated, error } = await supabaseAdmin
      .from('users')
      .update(updateData)
      .eq('id', Number(id))
      .select('id, nama, email, role, status, created_at')
      .single();

    if (error) {
      // Fallback if 'status' column is missing
      if ((error.message?.includes('status') || error.code === 'PGRST204') && 'status' in updateData) {
        const { status: _ignored, ...rest } = updateData;
        if (Object.keys(rest).length === 0) {
          return NextResponse.json(
            { error: 'Kolom status belum ada di tabel users Supabase (jalankan schema-update-prd.sql)' },
            { status: 400 }
          );
        }
        const fallback = await supabaseAdmin
          .from('users')
          .update(rest)
          .eq('id', Number(id))
          .select('id, nama, email, role, created_at')
          .single();

        if (fallback.error) throw fallback.error;
        return NextResponse.json({
          success: true,
          user: { ...fallback.data, status: status || 'active' },
        });
      }

      console.error('Error updating user:', error);
      return NextResponse.json(
        { error: 'Gagal memperbarui data pengguna: ' + error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Data pengguna berhasil diperbarui',
      user: updated,
    });
  } catch (error) {
    console.error('Error in users PUT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

