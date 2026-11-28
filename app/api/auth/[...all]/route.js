// 로그인 처리 (구글·카카오·시험 로그인). 회원 기능이 꺼져 있으면 404
import { toNextJsHandler } from 'better-auth/next-js';
import { getAuth } from '../../../../lib/auth';
export const runtime = 'nodejs';

const off = () => Response.json({ ok: false, error: '로그인 기능이 아직 켜지지 않았어요.' }, { status: 404 });
const go = (m) => async (req) => { const a = getAuth(); return a ? toNextJsHandler(a)[m](req) : off(); };
export const GET = go('GET');
export const POST = go('POST');
