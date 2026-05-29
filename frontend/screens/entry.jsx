// entry.jsx — 互動版: Home / Join / QR

function ScreenHome() {
  const { actions } = window.MG;
  const s = window.MG.useStore();
  const [nick, setNick] = React.useState(s.nickname || '');
  const [emoji, setEmoji] = React.useState(s.emoji || '😎');

  const emojis = ['😂','🤣','💀','🔥','😎','🤯','😭','👀'];

  return (
    <Screen>
      <StatusBar />
      <div style={{ padding: '0 28px', height: 'calc(100% - 28px)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ marginTop: 56, textAlign: 'center' }}>
          <div className="zh-impact thick tilt-l1" style={{ fontSize: 80 }}>迷因</div>
          <div className="zh-impact thick tilt-r2" style={{ fontSize: 80, color: 'var(--pink)', marginTop: -8 }}>猜猜</div>
          <div style={{ marginTop: 22, fontWeight: 800, fontSize: 15, color: 'var(--ink-soft)' }}>
            看圖、搶答、誰先想到那句話
          </div>
        </div>

        <div style={{ marginTop: 26 }}>
          <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>暱稱</div>
          <div className="meme-card flat" style={{ marginTop: 6, padding: '8px 12px' }}>
            <input value={nick} onChange={(e) => setNick(e.target.value)} placeholder="輸入名字…" maxLength={12}
              className="zh-black" style={{
                border: 0, background: 'transparent', flex: 1, outline: 'none',
                fontSize: 20, color: 'var(--ink)', width: '100%',
              }}/>
          </div>

          <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)', marginTop: 10 }}>頭像</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            {emojis.map((e, i) => (
              <div key={e} className="avatar" onClick={() => setEmoji(e)} style={{
                background: AVATAR_BG[i % AVATAR_BG.length], width: 36, height: 36, fontSize: 18, cursor: 'pointer',
                outline: emoji === e ? '3px solid var(--ink)' : 'none', outlineOffset: 2,
              }}>{e}</div>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 'auto', marginBottom: 28, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn pink lg" style={{ width: '100%' }}
            onClick={() => { actions.setNickname(nick); actions.setEmoji(emoji); actions.createAndJoin({ nickname: nick, emoji }); }}>
            開一場
          </button>
          <button className="btn lg" style={{ width: '100%' }}
            onClick={() => { actions.setNickname(nick); actions.setEmoji(emoji); actions.goto('join'); }}>
            用代碼加入
          </button>
          {s.error && <div className="f-mono" style={{ fontSize: 11, color: 'var(--red)', textAlign: 'center' }}>⚠ {s.error}</div>}
        </div>
      </div>
    </Screen>
  );
}

function ScreenJoin() {
  const { actions } = window.MG;
  const s = window.MG.useStore();
  const [code, setCode] = React.useState(s.code || '');
  const [nick, setNick] = React.useState(s.nickname || '');
  const [emoji, setEmoji] = React.useState(s.emoji || '😎');
  const [found, setFound] = React.useState(null);
  const emojis = ['😂','🤣','💀','🔥','😎','🤯','😭','👀'];

  React.useEffect(() => {
    if (code.length === 4) {
      fetch('/api/rooms/' + code).then((r) => r.ok ? r.json() : null).then(setFound).catch(() => setFound(null));
    } else {
      setFound(null);
    }
  }, [code]);

  const cells = (code + '____').slice(0, 4).split('');

  return (
    <Screen>
      <StatusBar />
      <div className="appbar">
        <button className="iconbtn sm" onClick={() => actions.goto('home')}>‹</button>
        <span className="f-impact" style={{ fontSize: 18 }}>加入房間</span>
        <span style={{ width: 28 }} />
      </div>

      <div style={{ padding: '20px 28px', position: 'relative' }}>
        <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>ROOM CODE</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, position: 'relative' }}>
          {cells.map((c, i) => (
            <div key={i} className={`code-cell ${i === code.length ? 'focus' : ''}`}>{c === '_' ? '' : c}</div>
          ))}
          <input value={code} maxLength={4} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g,''))}
            autoFocus placeholder=""
            style={{
              position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
              opacity: 0.001, pointerEvents: 'auto', width: '100%', height: '100%',
              border: 0, background: 'transparent', fontSize: 32,
            }}/>
        </div>

        <div style={{ marginTop: 14, fontSize: 12, fontWeight: 700, color: 'var(--ink-soft)', minHeight: 16 }}>
          {code.length < 4 ? '請輸入 4 個字母' :
            (found ? <>✓ 找到房間「<span style={{ color: 'var(--pink)' }}>{found.code}</span>」· {found.player_count} 人在等</> :
              <span style={{ color: 'var(--red)' }}>✗ 找不到房間</span>)}
        </div>

        <div style={{ marginTop: 28 }}>
          <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>暱稱</div>
          <div className="meme-card flat" style={{ marginTop: 8, padding: '10px 14px' }}>
            <input value={nick} onChange={(e) => setNick(e.target.value)} placeholder="輸入名字…" maxLength={12}
              className="zh-black" style={{
                border: 0, background: 'transparent', flex: 1, outline: 'none',
                fontSize: 22, color: 'var(--ink)', width: '100%',
              }}/>
          </div>
        </div>

        <div style={{ marginTop: 22 }}>
          <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>頭像</div>
          <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
            {emojis.map((e, i) => (
              <div key={e} className="avatar" onClick={() => setEmoji(e)} style={{
                background: AVATAR_BG[i % AVATAR_BG.length], width: 38, height: 38, fontSize: 20, cursor: 'pointer',
                outline: emoji === e ? '3px solid var(--ink)' : 'none', outlineOffset: 2,
              }}>{e}</div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: 24, left: 28, right: 28 }}>
        {s.error && <div className="f-mono" style={{ fontSize: 11, color: 'var(--red)', textAlign: 'center', marginBottom: 8 }}>⚠ {s.error}</div>}
        <button className="btn pink lg" style={{ width: '100%', opacity: found && nick ? 1 : 0.5 }}
          disabled={!found || !nick}
          onClick={() => actions.joinExisting({ code, nickname: nick, emoji })}>
          進房間 →
        </button>
      </div>
    </Screen>
  );
}

function ScreenQRMobile() {
  const { actions } = window.MG;
  const s = window.MG.useStore();
  const ss = s.serverState;
  if (!ss) return <Screen><StatusBar/><div style={{padding:20}}>連線中…</div></Screen>;

  const isHost = s.you_pid === ss.host_pid;
  const players = ss.players;
  const maxPlayers = ss.settings?.max_players || 5;
  const slots = Math.max(0, maxPlayers - players.length);
  const inviteUrl = `${location.origin}/?join=${ss.code}`;

  return (
    <Screen>
      <StatusBar />
      <div className="appbar">
        <button className="iconbtn sm" onClick={() => actions.goto('lobby')}>‹</button>
        <span className="f-impact" style={{ fontSize: 18 }}>邀請朋友</span>
        <span style={{ width: 28 }}/>
      </div>

      <div style={{ padding: '16px 24px', textAlign: 'center' }}>
        <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-soft)' }}>ROOM CODE</div>
        <div className="zh-impact thick tilt-l1" style={{ fontSize: 64, letterSpacing: '0.16em', marginTop: 2 }}>
          {ss.code}
        </div>

        <div className="tilt-r1" style={{ display: 'inline-block', marginTop: 14 }}>
          <FakeQR size={170} seed={ss.code}/>
        </div>

        <div style={{ marginTop: 14, display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button className="btn sm" onClick={() => navigator.clipboard?.writeText(inviteUrl)}>複製連結</button>
          <button className="btn sm cyan" onClick={() => {
            if (navigator.share) navigator.share({ title: '迷因猜猜', url: inviteUrl });
            else navigator.clipboard?.writeText(inviteUrl);
          }}>分享</button>
        </div>

        <div style={{ marginTop: 22, textAlign: 'left' }}>
          <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-soft)' }}>已加入 {players.length} / {maxPlayers}</div>
          <div style={{ display: 'flex', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
            {players.map((p, i) => (
              <div key={p.pid} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <Avatar name={p.name} i={i} emoji={p.emoji}/>
                <span style={{ fontSize: 11, fontWeight: 800 }}>{p.name}</span>
              </div>
            ))}
            {Array.from({ length: Math.min(slots, 3) }).map((_, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, opacity: 0.4 }}>
                <div className="avatar" style={{ background: 'transparent', borderStyle: 'dashed', boxShadow: 'none' }}>?</div>
                <span className="f-mono" style={{ fontSize: 10 }}>…</span>
              </div>
            ))}
            {slots > 3 && (
              <div style={{ display: 'flex', alignItems: 'center', color: 'var(--ink-faint)', fontSize: 11, fontFamily: 'Space Mono, monospace' }}>
                +{slots - 3}
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: 24, left: 24, right: 24, display: 'flex', gap: 8 }}>
        <button className="btn lg" style={{ flex: 1 }} onClick={() => actions.goto('lobby')}>等待室</button>
        {isHost && <button className="btn pink lg" style={{ flex: 2 }} onClick={() => actions.startGame()}>開始</button>}
      </div>
    </Screen>
  );
}

Object.assign(window, { ScreenHome, ScreenJoin, ScreenQRMobile });
