// 인터넷이 끊겼을 때 보여 주는 화면 (서비스워커가 이 한 장만 보관)
export const metadata = { title: 'KDI SHORTS · 인터넷 연결 확인' };
export default function Offline() {
  return (
    <>
      <header className="top"><span className="brand"><img src="/kdi-logo.svg" alt="KDI" /><b>SHORTS</b></span></header>
      <div className="entry" style={{ gridTemplateColumns: 'minmax(0,1fr)', maxWidth: 560 }}>
        <section className="card cream entryCard">
          <h1>인터넷 연결을<br />확인해 주세요</h1>
          <p className="hint" style={{ fontSize: 16 }}>와이파이나 데이터가 다시 연결되면 아래 버튼을 눌러 주세요. 만들던 재료는 이 기기에 그대로 있어요.</p>
          <a className="btn main" href="/">다시 시도 ↻</a>
        </section>
      </div>
    </>
  );
}
