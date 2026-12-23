import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie, getAuthenticatedActor } from '@/lib/api-auth';
import { isUserActive } from '@/lib/permissions';

export async function GET(request: NextRequest) {
  const actor = await getAuthenticatedActor(request);
  if (!actor) {
    return NextResponse.json(
      { error: 'Sesi tidak ditemukan' },
      { status: 401 }
    );
  }

  if (!isUserActive(actor)) {
    const res = NextResponse.json(
      { error: 'Akun ini sedang dinonaktifkan oleh Admin.' },
      { status: 403 }
    );
    return clearSessionCookie(res);
  }

  return NextResponse.json({
    success: true,
    user: actor,
  });
}

