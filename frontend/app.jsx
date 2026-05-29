// app.jsx — 狀態機驅動的根組件

function App() {
  const s = window.MG.useStore();
  const ss = s.serverState;

  // 自動進入畫面 (URL ?join=XXXX)
  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const code = params.get('join');
    if (code && code.length === 4 && !s.serverState) {
      window.MG.actions.setCode(code);
      window.MG.actions.goto('join');
      // 把 query 清掉
      history.replaceState(null, '', location.pathname);
    }
  }, []);

  // server phase 主導 (一旦進房間, server 推來的 phase 比 local screen 優先)
  let view;
  if (ss && ss.phase === 'round_start') view = <ScreenRoundStart />;
  else if (ss && (ss.phase === 'playing' || ss.phase === 'round_end')) view = <ScreenGame />;
  else if (ss && ss.phase === 'game_over') view = <ScreenFinal />;
  else if (s.screen === 'join') view = <ScreenJoin />;
  else if (s.screen === 'qr') view = <ScreenQRMobile />;
  else if (s.screen === 'lobby' && ss) view = <ScreenLobby />;
  else if (s.screen === 'settings' && ss) view = <ScreenSettings />;
  else view = <ScreenHome />;

  return (
    <div className="app-shell">
      <div className="phone-frame">
        {view}
      </div>
      {s.error && (
        <div className="toast">{s.error}</div>
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
