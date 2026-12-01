import { NextResponse } from 'next/server';
import { publicSettings } from '@/lib/server/db';
export const dynamic = 'force-dynamic';
export function GET() { return NextResponse.json(publicSettings(), { headers: { 'Cache-Control': 'no-store' } }); }
