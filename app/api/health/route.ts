import {NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){
  try {
    const {row} = await import('@/lib/db');
    row('SELECT 1 AS healthy');
    return NextResponse.json({status:'ok',release:'figma-adventures-v1',commit:process.env.RENDER_GIT_COMMIT?.slice(0,7)||'local'},{headers:{'Cache-Control':'no-store'}});
  } catch {
    return NextResponse.json({status:'unavailable'},{status:503});
  }
}
