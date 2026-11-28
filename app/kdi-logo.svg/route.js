// 흰색 KDI 로고 (상단 배너용) — /kdi-logo.svg
import { logoSvg } from '../../lib/logo';
export const dynamic = 'force-static';
export function GET() {
  return new Response(logoSvg('#ffffff'), { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' } });
}
