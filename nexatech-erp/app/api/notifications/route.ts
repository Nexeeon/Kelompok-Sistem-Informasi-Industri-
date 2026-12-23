import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireActor } from '@/lib/api-auth';

export async function GET(request: NextRequest) {
  const auth = await requireActor(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  const { actor } = auth;

  try {
    const { data, error } = await supabaseAdmin
      .from('app_notifications')
      .select('*')
      .or(`target_role.eq.${actor.role},target_account_id.eq.${actor.id}`)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) {
      // Graceful fallback if table hasn't been migrated yet
      if (error.code === '42P01' || error.message?.includes('does not exist')) {
        return NextResponse.json({
          success: true,
          notifications: [],
          unreadCount: 0,
        });
      }
      throw error;
    }

    const notifications = (data || []).map((n: any) => {
      const readBy: number[] = Array.isArray(n.read_by) ? n.read_by : [];
      const isRead = Boolean(n.is_read) || readBy.includes(actor.id);
      return {
        ...n,
        is_read: isRead,
      };
    });

    const unreadCount = notifications.filter((n: any) => !n.is_read).length;

    return NextResponse.json({
      success: true,
      notifications,
      unreadCount,
    });
  } catch (err) {
    console.error('Error fetching notifications:', err);
    return NextResponse.json(
      { error: 'Gagal mengambil notifikasi' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireActor(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  const { actor } = auth;

  try {
    const body = await request.json();
    const { id, markAll } = body;

    if (markAll) {
      const { data: rows } = await supabaseAdmin
        .from('app_notifications')
        .select('id, read_by')
        .or(`target_role.eq.${actor.role},target_account_id.eq.${actor.id}`)
        .limit(50);

      for (const row of rows || []) {
        const readBy: number[] = Array.isArray(row.read_by) ? row.read_by : [];
        if (!readBy.includes(actor.id)) {
          await supabaseAdmin
            .from('app_notifications')
            .update({
              read_by: [...readBy, actor.id],
              is_read: true,
            })
            .eq('id', row.id);
        }
      }

      return NextResponse.json({ success: true });
    }

    if (!id) {
      return NextResponse.json({ error: 'ID notifikasi wajib diisi' }, { status: 400 });
    }

    const { data: existing } = await supabaseAdmin
      .from('app_notifications')
      .select('id, read_by')
      .eq('id', Number(id))
      .single();

    if (existing) {
      const readBy: number[] = Array.isArray(existing.read_by) ? existing.read_by : [];
      const nextReadBy = readBy.includes(actor.id) ? readBy : [...readBy, actor.id];

      await supabaseAdmin
        .from('app_notifications')
        .update({
          read_by: nextReadBy,
          is_read: true,
        })
        .eq('id', Number(id));
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Error marking notification read:', err);
    return NextResponse.json(
      { error: 'Gagal memperbarui status notifikasi' },
      { status: 500 }
    );
  }
}

