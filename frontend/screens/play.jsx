// play.jsx — 互動版: Lobby / Settings / RoundStart / Game

// ─── 數值加減器 (主持人用) ─────────────────────────────────────────────
function NumberPicker({ value, onChange, min = 1, max = 99, label, valueWidth = 26 }) {
  const bump = (delta) => {
    const next = Math.max(min, Math.min(max, value + delta));
    if (next !== value) onChange(next);
  };
  const btn = {
    width: 24, height: 24, borderRadius: 5, border: '2px solid var(--ink)',
    background: 'var(--white)', color: 'var(--ink)',
    fontWeight: 900, fontSize: 14, cursor: 'pointer',
    boxShadow: '1.5px 1.5px 0 var(--ink)', padding: 0, lineHeight: 1,
  };
  const dim = (cond) => cond ? { opacity: 0.4, cursor: 'default', boxShadow: 'none' } : {};
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'var(--bg-soft)', padding: '3px 5px', borderRadius: 7, border: '2px solid var(--ink)' }}>
      <button style={{ ...btn, ...dim(value <= min) }} onClick={() => bump(-1)} disabled={value <= min}>−</button>
      <span className="zh-impact" style={{ fontSize: 17, minWidth: valueWidth, textAlign: 'center' }}>{value}</span>
      {label && <span className="f-mono" style={{ fontSize: 9, color: 'var(--ink-soft)' }}>{label}</span>}
      <button style={{ ...btn, ...dim(value >= max) }} onClick={() => bump(+1)} disabled={value >= max}>+</button>
    </div>
  );
}

// ─── Lobby ─────────────────────────────────────────────────────────────
function ScreenLobby() {
  const { actions } = window.MG;
  const s = window.MG.useStore();
  const ss = s.serverState;
  if (!ss) return <Screen><StatusBar/><div style={{padding:20}}>連線中…</div></Screen>;

  const isHost = s.you_pid === ss.host_pid;
  const players = ss.players;
  const maxPlayers = ss.settings.max_players || 5;
  const slots = Math.max(0, maxPlayers - players.length);

  const [text, setText] = React.useState('');
  const composingRef = React.useRef(false);
  const sendChat = () => {
    if (!text.trim()) return;
    actions.sendGuess(text);
    setText('');
  };

  return (
    <Screen>
      <StatusBar/>
      <div className="appbar">
        <button className="iconbtn sm" onClick={() => actions.leaveAndGoHome()}>‹</button>
        <span className="f-impact" style={{ fontSize: 18 }}>等待中…</span>
        <button className="iconbtn sm" onClick={() => actions.goto('settings')}>⚙</button>
      </div>

      <div style={{ padding: '8px 20px 0' }}>
        <div className="meme-card pad" style={{ background: 'var(--cyan)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div>
            <div className="f-mono" style={{ fontSize: 10 }}>ROOM</div>
            <div className="zh-impact" style={{ fontSize: 32, letterSpacing: '0.15em' }}>{ss.code}</div>
          </div>
          <button className="btn sm" style={{ marginLeft: 'auto' }} onClick={() => actions.goto('qr')}>QR</button>
        </div>

        <div style={{ marginTop: 12, marginBottom: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span className="f-impact" style={{ fontSize: 16 }}>玩家 {players.length} / {maxPlayers}</span>
          {isHost
            ? <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                <NumberPicker label="人" value={maxPlayers} min={1} max={40}
                  onChange={(n) => actions.updateSettings({ max_players: n })}/>
                <NumberPicker label="回合" value={ss.settings.total_rounds} min={1} max={20}
                  onChange={(n) => actions.updateSettings({ total_rounds: n })}/>
              </div>
            : <span className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>{ss.settings.total_rounds} 回合 · 15 秒</span>
          }
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {players.map((p, i) => {
            const you = p.pid === s.you_pid;
            const host = p.pid === ss.host_pid;
            return (
              <div key={p.pid} className="meme-card flat tight" style={{
                display: 'flex', alignItems: 'center', gap: 10,
                background: you ? 'var(--lime)' : 'var(--white)',
                color: you ? 'var(--accent-ink)' : 'var(--ink)',
                padding: '5px 10px',
              }}>
                <Avatar name={p.name} i={i} emoji={p.emoji} size="sm"/>
                <span style={{ fontWeight: 900, fontSize: 14, flex: 1 }}>
                  {p.name}{you && <span className="f-mono" style={{ fontSize: 9, marginLeft: 4, opacity: 0.7 }}>YOU</span>}
                </span>
                {host && <Tag color="pink">主持</Tag>}
              </div>
            );
          })}
          {Array.from({ length: Math.min(slots, 2) }).map((_, i) => (
            <div key={i} className="meme-card flat tight" style={{ borderStyle: 'dashed', boxShadow: 'none', padding: '5px 10px', display: 'flex', alignItems: 'center', gap: 10, opacity: 0.4 }}>
              <div className="avatar sm" style={{ background: 'transparent', borderStyle: 'dashed', boxShadow: 'none' }}>?</div>
              <span className="f-mono" style={{ fontSize: 11 }}>等待加入</span>
            </div>
          ))}
          {slots > 2 && (
            <div className="f-mono" style={{ fontSize: 10, textAlign: 'center', color: 'var(--ink-faint)', padding: 4 }}>
              還有 {slots - 2} 個空位…
            </div>
          )}
        </div>
      </div>

      {/* lobby 聊天 */}
      <div style={{ padding: '8px 20px 0', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <div className="f-mono" style={{ fontSize: 10, color: 'var(--ink-faint)', marginBottom: 4 }}>聊天</div>
        <div className="meme-card flat" style={{ padding: '6px 8px', flex: 1, minHeight: 80, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column-reverse' }}>
          {[...s.chat].reverse().map((c, i) => {
            if (c.system) return <ChatRow key={i} system text={c.text}/>;
            const you = c.pid === s.you_pid;
            const idx = players.findIndex((p) => p.pid === c.pid);
            const color = AVATAR_BG[(idx >= 0 ? idx : 0) % AVATAR_BG.length];
            return <ChatRow key={i} name={c.name} emoji={c.emoji} color={color} text={c.text} you={you}/>;
          })}
        </div>
        <div className="meme-card flat" style={{ marginTop: 4, padding: '4px 6px', display: 'flex', alignItems: 'center', gap: 6 }}>
          <input value={text} onChange={(e) => setText(e.target.value)}
            onCompositionStart={() => { composingRef.current = true; }}
            onCompositionEnd={() => { composingRef.current = false; }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              if (composingRef.current || e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              sendChat();
            }}
            placeholder="說點什麼…"
            style={{ border: 0, background: 'transparent', flex: 1, fontSize: 13, fontWeight: 700, outline: 'none' }}/>
          <button className="btn sm" onClick={sendChat}>送</button>
        </div>
      </div>

      <div style={{ padding: '8px 20px 16px', display: 'flex', gap: 8 }}>
        <button className="btn sm" style={{ flex: 1 }} onClick={() => actions.goto('settings')}>⚙</button>
        {isHost
          ? <button className="btn pink" style={{ flex: 3 }}
              disabled={players.length < 1} onClick={() => actions.startGame()}>
              開始 ({players.length} 人)
            </button>
          : <button className="btn" style={{ flex: 3 }} disabled>等待主持人開始…</button>
        }
      </div>
    </Screen>
  );
}

// ─── Settings ──────────────────────────────────────────────────────────
function ScreenSettings() {
  const { actions } = window.MG;
  const s = window.MG.useStore();
  const ss = s.serverState;
  if (!ss) return <Screen><StatusBar/><div style={{padding:20}}>連線中…</div></Screen>;
  const isHost = s.you_pid === ss.host_pid;
  const cur = ss.settings;
  const allCats = ['經典網路梗','台灣梗','表情包','電影名言','歌詞接龍','梗圖角色','抖音熱詞'];

  const patch = (p) => isHost && actions.updateSettings(p);

  return (
    <Screen>
      <StatusBar/>
      <div className="appbar">
        <button className="iconbtn sm" onClick={() => actions.goto('lobby')}>‹</button>
        <span className="f-impact" style={{ fontSize: 18 }}>規則設定</span>
        <span style={{ width: 28 }}/>
      </div>

      <div style={{ padding: '0 18px 80px', overflowY: 'auto', height: 'calc(100% - 88px)' }}>
        {!isHost && <div className="meme-card flat tight" style={{ background: 'var(--bg-soft)', padding: 8, marginTop: 10, textAlign: 'center', fontSize: 11 }}>
          只有主持人可以修改
        </div>}

        <SettingHead n="01" t="題庫"/>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {allCats.map((c) => {
            const on = cur.categories.includes(c);
            return (
              <span key={c} className={`tag ${on ? 'lime' : 'dash'}`} style={{ opacity: on ? 1 : 0.45, fontSize: 13, cursor: isHost ? 'pointer' : 'default' }}
                onClick={() => {
                  if (!isHost) return;
                  const next = on ? cur.categories.filter((x) => x !== c) : [...cur.categories, c];
                  patch({ categories: next });
                }}>
                {on ? '✓ ' : ''}{c}
              </span>
            );
          })}
        </div>

        <SettingHead n="02" t="每回合計時" sub="固定 15 秒"/>
        <div className="meme-card flat" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span className="zh-impact" style={{ fontSize: 32 }}>15<span style={{ fontSize: 14, opacity: 0.7 }}> 秒</span></span>
          <span className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>得分 = 剩餘秒數</span>
        </div>

        <SettingHead n="03" t="總回合數" sub="1-20"/>
        <div className="meme-card flat" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="zh-impact" style={{ fontSize: 32 }}>{cur.total_rounds}<span style={{ fontSize: 14, opacity: 0.7 }}> 回合</span></span>
          {isHost
            ? <NumberPicker label="回合" value={cur.total_rounds} min={1} max={20}
                onChange={(n) => patch({ total_rounds: n })}/>
            : <span className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>只能主持人改</span>
          }
        </div>

        <SettingHead n="04" t="房間人數" sub="1-40"/>
        <div className="meme-card flat" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="zh-impact" style={{ fontSize: 32 }}>{cur.max_players || 5}<span style={{ fontSize: 14, opacity: 0.7 }}> 人</span></span>
          {isHost
            ? <NumberPicker label="人" value={cur.max_players || 5} min={1} max={40}
                onChange={(n) => patch({ max_players: n })}/>
            : <span className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>只能主持人改</span>
          }
        </div>

        <SettingHead n="05" t="搶答錯誤"/>
        <Seg value={cur.wrong_penalty} options={['none','minus5','mute3']} labels={{none:'無懲罰',minus5:'扣 5 分',mute3:'禁言 3 秒'}} onPick={(v) => patch({ wrong_penalty: v })} disabled={!isHost}/>

        <SettingHead n="06" t="難度"/>
        <Seg value={cur.difficulty} options={['easy','normal','hard','mixed']} labels={{easy:'輕鬆',normal:'普通',hard:'地獄',mixed:'混合'}} onPick={(v) => patch({ difficulty: v })} disabled={!isHost}/>
      </div>

      <div style={{ position: 'absolute', bottom: 20, left: 18, right: 18 }}>
        <button className="btn pink lg" style={{ width: '100%' }} onClick={() => actions.goto('lobby')}>完成</button>
      </div>
    </Screen>
  );
}

function SettingHead({ n, t, sub }) {
  return (
    <div style={{ margin: '20px 0 8px', display: 'flex', alignItems: 'baseline', gap: 8 }}>
      <span className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>{n}</span>
      <span className="f-impact" style={{ fontSize: 18 }}>{t}</span>
      {sub && <span className="f-mono" style={{ fontSize: 10, color: 'var(--ink-faint)' }}>· {sub}</span>}
    </div>
  );
}
function Seg({ value, options, unit, labels, onPick, disabled }) {
  return (
    <div className="meme-card flat" style={{ padding: 4, display: 'flex', gap: 4 }}>
      {options.map((o) => {
        const on = o === value;
        const label = (labels && labels[o]) ?? o;
        return (
          <div key={o} onClick={() => !disabled && onPick(o)} style={{
            flex: 1, textAlign: 'center', padding: '10px 0',
            cursor: disabled ? 'default' : 'pointer',
            background: on ? 'var(--pink)' : 'transparent',
            color: on ? 'var(--accent-ink)' : 'var(--ink)',
            border: on ? '2px solid var(--ink)' : 'none',
            borderRadius: 4, fontWeight: 900, fontSize: 13,
            opacity: disabled ? 0.6 : 1,
          }}>{label}{unit && on ? ` ${unit}` : ''}</div>
        );
      })}
    </div>
  );
}

// ─── Round Start ───────────────────────────────────────────────────────
function ScreenRoundStart() {
  const s = window.MG.useStore();
  const ss = s.serverState;
  if (!ss?.round) return null;
  const r = ss.round;
  const [count, setCount] = React.useState(3);
  React.useEffect(() => {
    setCount(3);
    const t1 = setTimeout(() => setCount(2), 1000);
    const t2 = setTimeout(() => setCount(1), 2000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [r.index]);

  return (
    <Screen bg="lines">
      {/* 預載這回合的迷因圖,playing phase 一切就有 cache */}
      {r.image && <img src={r.image} alt="" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}/>}
      <StatusBar/>
      <div className="appbar">
        <span className="f-mono" style={{ fontSize: 11 }}>ROUND {r.index + 1} / {r.total}</span>
        <Tag color="black">第 {r.index + 1} 回合</Tag>
        <span className="f-mono" style={{ fontSize: 11 }}>{r.round_seconds}s</span>
      </div>

      <div style={{ padding: '40px 24px', textAlign: 'center' }}>
        <div className="f-mono" style={{ fontSize: 12, color: 'var(--ink-soft)' }}>準備好了嗎</div>
        <div className="zh-impact thick tilt-l1" style={{ fontSize: 88, marginTop: 4 }}>第 {r.index + 1} 題</div>

        <div className="meme-card pad" style={{ background: 'var(--white)', marginTop: 32, display: 'inline-block' }}>
          <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>本題答案是…</div>
          <div style={{ marginTop: 10 }}>
            <BlankRow answer={'?'.repeat(r.answer_length)} revealed={Array(r.answer_length).fill(false)} placeholder="?" size="lg"/>
          </div>
          <div style={{ marginTop: 10, display: 'inline-flex', gap: 6 }}>
            <Tag color="violet">{r.category}</Tag>
            <Tag color="lime">{r.answer_length} 字</Tag>
          </div>
        </div>

        <div className="bob" style={{ marginTop: 36 }}>
          <div className="zh-impact thick" style={{ fontSize: 96, color: 'var(--pink)' }}>{count}</div>
          <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-soft)' }}>圖片即將出現…</div>
        </div>
      </div>
    </Screen>
  );
}

// ─── Main Game ─────────────────────────────────────────────────────────
function ScreenGame() {
  const { actions } = window.MG;
  const s = window.MG.useStore();
  const ss = s.serverState;
  if (!ss?.round) return null;
  const r = ss.round;

  const [now, setNow] = React.useState(Date.now() / 1000);
  React.useEffect(() => {
    const id = setInterval(() => setNow(Date.now() / 1000), 250);
    return () => clearInterval(id);
  }, []);
  const remain = ss.phase === 'playing' ? Math.max(0, Math.round(r.ends_at - now)) : r.round_seconds;

  // 偵測分數變化 → 觸發 +X 動畫
  const prevScoresRef = React.useRef({});
  const [bumps, setBumps] = React.useState({});  // {pid: {delta, key}}
  React.useEffect(() => {
    const prev = prevScoresRef.current;
    const next = {};
    ss.players.forEach((p) => {
      const before = prev[p.pid] ?? p.score;
      if (p.score > before) {
        const delta = p.score - before;
        next[p.pid] = { delta, key: Date.now() + Math.random() };
      }
      prevScoresRef.current[p.pid] = p.score;
    });
    if (Object.keys(next).length) {
      setBumps((b) => ({ ...b, ...next }));
      setTimeout(() => {
        setBumps((b) => {
          const x = { ...b };
          Object.keys(next).forEach((k) => { if (x[k] && x[k].key === next[k].key) delete x[k]; });
          return x;
        });
      }, 1400);
    }
  }, [ss.players.map((p) => `${p.pid}:${p.score}`).join('|')]);

  const [text, setText] = React.useState('');
  const composingRef = React.useRef(false);
  const submit = () => {
    if (!text.trim()) return;
    actions.sendGuess(text);
    setText('');
  };

  const players = ss.players;
  const leaderEntries = [...players].sort((a, b) => b.score - a.score).map((p, i) => ({
    pid: p.pid, name: p.name, emoji: p.emoji, pts: p.score, c: i, you: p.pid === s.you_pid,
  }));

  const isEnd = ss.phase === 'round_end';

  // BlankRow 需要 answer 字串才能顯示揭露字元; 在 playing 時 client 沒答案,所以
  // 我們用 ? 填,但對 revealed[i]=true 的位置顯示 server 之前推來的提示字 (
  // server 在 push_chat 系統訊息有提供 "第 X 字 = Y" 的資訊,但比較簡單的做法是
  // 揭一字後直接顯示為 ✓ )
  // 在 playing 時用 revealed_chars 拼出實際字串 (沒揭的位置用 ?)
  const blankAnswer = isEnd && r.answer
    ? r.answer
    : (r.revealed_chars || []).map((c) => c || '?').join('');
  const blankRevealed = isEnd && r.answer
    ? Array(r.answer.length).fill(true)
    : r.revealed;

  return (
    <Screen>
      <StatusBar/>
      <div className="appbar" style={{ padding: '4px 12px' }}>
        <Tag color="black">R {r.index + 1} / {r.total}</Tag>
        <Timer seconds={remain} max={r.round_seconds}/>
        <button className="iconbtn sm" onClick={() => actions.leaveAndGoHome()}>×</button>
      </div>

      <div style={{ padding: '0 12px 6px' }}>
        <Leaderboard entries={leaderEntries} layout="pills" bumps={bumps}/>
      </div>

      {isEnd
        ? <RoundEndPanel r={r} players={players} youPid={s.you_pid}/>
        : <>
            <div style={{ padding: '6px 16px', textAlign: 'center' }}>
              <MemeCard emoji={r.emoji} image={r.image} width={332} height={172} hideCaption label={`#${r.index + 1}`}/>
              <div style={{ marginTop: 12 }}>
                <BlankRow answer={blankAnswer} revealed={blankRevealed} placeholder="?"/>
              </div>
              <div style={{ marginTop: 6, display: 'inline-flex', gap: 6 }}>
                <Tag color="violet">{r.category}</Tag>
                <Tag color="lime">{r.answer_length} 字</Tag>
              </div>
            </div>
          </>
      }

      <div style={{ padding: '8px 12px 0', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <div className="meme-card flat" style={{ padding: '6px 8px', flex: 1, minHeight: 120, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column-reverse' }}>
          {[...s.chat].reverse().map((c, i) => {
            if (c.system) return <ChatRow key={i} system text={c.text}/>;
            const you = c.pid === s.you_pid;
            const idx = players.findIndex((p) => p.pid === c.pid);
            const color = AVATAR_BG[(idx >= 0 ? idx : 0) % AVATAR_BG.length];
            return <ChatRow key={i} name={c.name} emoji={c.emoji} color={color} text={c.text} you={you}
              kind={c.kind === 'correct' ? 'correct' : c.kind === 'wrong' ? 'wrong' : undefined}/>;
          })}
        </div>

        <div className="meme-card flat" style={{ marginTop: 6, padding: '6px 8px', display: 'flex', alignItems: 'center', gap: 6 }}>
          <input value={text} onChange={(e) => setText(e.target.value)}
            onCompositionStart={() => { composingRef.current = true; }}
            onCompositionEnd={() => { composingRef.current = false; }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              if (composingRef.current || e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              submit();
            }}
            placeholder={ss.phase === 'playing' ? '輸入答案搶答…' : '等待回合開始…'}
            disabled={ss.phase !== 'playing'}
            style={{ border: 0, background: 'transparent', flex: 1, fontSize: 14, fontWeight: 700, outline: 'none' }}/>
          <button className="btn sm pink" onClick={submit} disabled={ss.phase !== 'playing'}>送出</button>
        </div>
        <div className="f-mono" style={{ fontSize: 9, color: 'var(--ink-faint)', textAlign: 'center', margin: '4px 0' }}>
          打字就會被當作猜題 · 第一個猜中的人贏分
        </div>
      </div>
    </Screen>
  );
}

// ─── 回合結算 panel (取代主遊戲中央區塊) ──────────────────────────────
function RoundEndPanel({ r, players, youPid }) {
  const winner = r.winner_pid ? players.find((p) => p.pid === r.winner_pid) : null;
  const isYouWinner = winner && winner.pid === youPid;
  const headerBg = winner ? 'var(--lime)' : 'var(--red)';
  const headerText = winner
    ? (isYouWinner ? '你搶到了!' : `${winner.name} 搶到了`)
    : '時間到 · 沒人答對';

  // 答案長度動態決定 font size,避免跑版
  const ansLen = (r.answer || '').length;
  const ansFontSize = ansLen <= 4 ? 32 : ansLen <= 6 ? 26 : ansLen <= 8 ? 22 : 18;

  return (
    <div style={{ padding: '6px 12px', textAlign: 'center', minWidth: 0 }}>
      <div style={{
        background: headerBg, color: 'var(--accent-ink)',
        border: '2.5px solid var(--ink)', boxShadow: '2px 2px 0 var(--ink)',
        borderRadius: 6, padding: '6px 10px', minWidth: 0, overflow: 'hidden',
      }}>
        <div className="zh-impact thick" style={{ fontSize: 18, lineHeight: 1.15, wordBreak: 'break-word' }}>
          {winner ? '🎉 ' : '⏰ '}{headerText}
        </div>
      </div>

      <div style={{
        marginTop: 6, padding: 8, background: 'var(--white)',
        border: '2.5px solid var(--ink)', boxShadow: '2px 2px 0 var(--ink)',
        borderRadius: 6, display: 'flex', alignItems: 'center', gap: 10,
        minWidth: 0, overflow: 'hidden',
      }}>
        <div style={{
          width: 64, height: 64, flexShrink: 0, background: '#000',
          border: '2px solid var(--ink)', borderRadius: 4, overflow: 'hidden',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {r.image
            ? <img src={r.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }}/>
            : <span style={{ fontSize: 32 }}>{r.emoji}</span>
          }
        </div>
        <div style={{ flex: 1, minWidth: 0, textAlign: 'left', overflow: 'hidden' }}>
          <div className="f-mono" style={{ fontSize: 9, color: 'var(--ink-faint)' }}>正解</div>
          <div className="zh-impact" style={{
            fontSize: ansFontSize, lineHeight: 1.1,
            wordBreak: 'break-word', overflowWrap: 'anywhere',
          }}>{r.answer}</div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { ScreenLobby, ScreenSettings, ScreenRoundStart, ScreenGame });
