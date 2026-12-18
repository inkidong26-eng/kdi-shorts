const fs=require('fs');const IMG=fs.readFileSync(require('path').join(__dirname,'fixtures','photo1.jpg')).toString('base64'); // 시험용 가짜 Gemini (실제 AI 호출 없음)
require('http').createServer((q,s)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{const body=JSON.parse(b);const p=body.contents[0].parts[0].text;
 if(q.url.includes('flash-lite-latest')||q.url.includes('flash-lite-image')){s.writeHead(404);return s.end('{}');}
 const send=o=>{s.writeHead(200,{'Content-Type':'application/json'});s.end(JSON.stringify(o));};
 if((body.generationConfig||{}).responseModalities){return send({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:IMG}}]}}]});}
 let out;
 if(p.includes('포스터 칸을 채워'))out={p1:'1:1 맞춤 수업',p2:'주말반 운영',p3:'첫 상담 무료',badge:'원데이 특강',title:'행복과 성취의',hl:'동행',sub:'인생 2막 설계',date:'2026. 12. 1. (화)',time:'14:00–17:00',place:'성정우체국 3층',items:'준비물: 노트북 99개',n1:'10분 전 입실',n1s:'14시 정각에 시작합니다',n2:'처음 오셔도 좋습니다',cta:'12월 1일 교육을 신청해 주세요',foot:'많은 참여 바랍니다'};
 else if(p.includes('서로 다른 글 3개')){out={letters:['글1','글2','글3']};}
 else if(p.includes('매체 4곳')){out={insta:'따끈한 국밥 한 그릇 어떠세요? 🍲\n동네 사랑방 국밥집이에요.\n#천안맛집 #국밥 #불당동',blog:{title:'천안 불당동 국밥집 이야기',body:'■ 어떤 곳인가요\n동네 국밥집이에요.\n[사진]\n■ 이런 점이 좋아요\n최고의 맛\n[사진]\n■ 찾아오시는 길\n[사진]'},daangn:{title:'새 메뉴 나왔어요',body:'이웃님 안녕하세요. 새 국밥이 나왔어요. 문의는 당근 채팅으로 주세요.'},kakao:'새 메뉴 출시! 따뜻한 국밥 드시러 오세요. ☎ 041-000-0000'};}
 else{const m=/정확히 (\d+)개/.exec(p);const n=m?+m[1]:3;const C=['금산에서 AI 배워 볼까요?','해질녘 AI 배움자리','12월 9일부터 3일간','초보도 쉽게 따라 해요','휴대폰 하나면 충분해요','선생님이 옆에서 도와줘요','함께 배우면 더 즐거워요','지금 신청하세요'];out={scenes:[...Array(n)].map((_,i)=>({caption:C[i%C.length],narration:'이야기 '+(i+1)}))};}
 send({candidates:[{content:{parts:[{text:JSON.stringify(out)}]}}]});});}).listen(3300);
