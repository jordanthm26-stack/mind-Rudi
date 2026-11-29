import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

// Utilisé par Railway pour vérifier que l'application répond et que la base est joignable.
export async function GET() {
  try {
    await sql`select 1`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
