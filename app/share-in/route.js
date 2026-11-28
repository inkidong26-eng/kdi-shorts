// 서비스워커가 아직 준비되지 않았을 때 공유가 여기로 옴: 파일은 받지 않고 만들기 화면으로 안내
export async function POST() {
  return new Response(null, { status: 303, headers: { Location: '/lab.html?inbox=fail' } });
}
export async function GET() {
  return new Response(null, { status: 303, headers: { Location: '/lab.html' } });
}
