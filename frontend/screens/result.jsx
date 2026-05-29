// result.jsx — 互動版: 最終排行榜

function ScreenFinal() {
  const { actions } = window.MG;
  const s = window.MG.useStore();
  const ss = s.serverState;
  if (!ss) return null;
  const isHost = s.you_pid === ss.host_pid;

  const sorted = [...ss.players].sort((a, b) => b.score - a.score);
  const top3 = sorted.slice(0, 3);
  const winnerName = top3[0]?.name || '?';

  return (
    <Screen>
      <StatusBar/>
      <div style={{ padding: '12px 18px', textAlign: 'center' }}>
        <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-soft)' }}>FINAL</div>
        <div className="zh-impact thick tilt-l1" style={{ fontSize: 56, marginTop: -2 }}>迷因王</div>
        <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-soft)' }}>
          {ss.settings.total_rounds} 回合 · 冠軍是 <span style={{ color: 'var(--pink)' }}>{winnerName}</span>
        </div>

        {/* 領獎臺 */}
        <div style={{ marginTop: 18, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 10, height: 200 }}>
          {top3.length > 1 && <Podium rank={2} name={top3[1].name} i={1} emoji={top3[1].emoji} pts={top3[1].score} h={110} color="var(--cyan)"/>}
          {top3.length > 0 && <Podium rank={1} name={top3[0].name} i={0} emoji={top3[0].emoji} pts={top3[0].score} h={148} color="var(--pink)" winner/>}
          {top3.length > 2 && <Podium rank={3} name={top3[2].name} i={2} emoji={top3[2].emoji} pts={top3[2].score} h={84} color="var(--violet)"/>}
        </div>

        <div style={{ marginTop: 8, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {sorted.map((p, i) => {
            const you = p.pid === s.you_pid;
            return (
              <div key={p.pid} className="meme-card flat tight" style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '4px 10px',
                background: you ? 'var(--bg-soft)' : (i === 0 ? 'var(--lime)' : 'var(--white)'),
                color: (i === 0 && !you) ? 'var(--accent-ink)' : 'var(--ink)',
              }}>
                <span className="zh-impact" style={{ fontSize: 22, width: 22, textAlign: 'center' }}>{i+1}</span>
                <Avatar name={p.name} i={i} emoji={p.emoji} size="sm"/>
                <span style={{ fontWeight: 900, fontSize: 14, flex: 1 }}>
                  {p.name}{you && <span className="f-mono" style={{ fontSize: 9, marginLeft: 4, opacity: 0.7 }}>YOU</span>}
                </span>
                <span className="zh-black" style={{ fontSize: 22 }}>{p.score}</span>
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 14, display: 'flex', gap: 6 }}>
          <button className="btn sm" style={{ flex: 1 }} onClick={() => actions.leaveAndGoHome()}>回首頁</button>
          {isHost
            ? <button className="btn pink" style={{ flex: 2 }} onClick={() => actions.playAgain()}>再玩一場</button>
            : <button className="btn" style={{ flex: 2 }} disabled>等主持人開新場…</button>
          }
        </div>
      </div>
    </Screen>
  );
}

function Podium({ rank, name, i, emoji, pts, h, color, winner }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, maxWidth: 100, position: 'relative' }}>
      {winner && <span className="f-mono" style={{ fontSize: 10, color: 'var(--ink-soft)', marginBottom: 2 }}>👑 KING</span>}
      <Avatar name={name} i={i} emoji={emoji} size={winner ? 'lg' : ''} style={winner ? { animation: 'bob 2.6s ease-in-out infinite' } : null}/>
      <div style={{ fontWeight: 900, fontSize: 13, marginTop: 4 }}>{name}</div>
      <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{pts} PTS</div>
      <div style={{
        width: '100%', height: h, background: color, marginTop: 6,
        border: '2.5px solid var(--ink)', borderBottom: 'none',
        borderRadius: '8px 8px 0 0',
        boxShadow: 'inset -4px 0 0 rgba(0,0,0,0.12), 4px 0 0 var(--ink)',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 8,
      }}>
        <span className="zh-impact" style={{ fontSize: rank === 1 ? 38 : 28 }}>{rank}</span>
      </div>
    </div>
  );
}

Object.assign(window, { ScreenFinal });
