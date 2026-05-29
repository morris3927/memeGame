// components.jsx — 迷因猜猜 共用元件

// ─── Screen frame ──────────────────────────────────────────────
function Screen({ children, bg = '', style }) {
  return (
    <div className={`screen meme-bg ${bg}`} style={style}>
      {children}
    </div>
  );
}

// ─── 手機狀態列 ────────────────────────────────────────────────
function StatusBar({ time = '9:41' }) {
  return (
    <div className="statusbar">
      <span>{time}</span>
      <span style={{ display: 'inline-flex', gap: 6 }}>
        <span>●●●</span><span>📶</span><span>🔋</span>
      </span>
    </div>
  );
}

// ─── 頭像 ──────────────────────────────────────────────────────
const AVATAR_BG = ['var(--pink)', 'var(--cyan)', 'var(--lime)', 'var(--orange)', 'var(--violet)', 'var(--red)'];
function Avatar({ name = '?', i = 0, size = '', emoji, style }) {
  const ch = (name[0] || '?').toUpperCase();
  const bg = AVATAR_BG[i % AVATAR_BG.length];
  return (
    <div className={`avatar ${size}`} style={{ background: bg, ...style }}>
      {emoji || ch}
    </div>
  );
}

// ─── 計時器 ────────────────────────────────────────────────────
function Timer({ seconds, max = 60 }) {
  const pct = Math.max(0, Math.min(1, seconds / max));
  // 短回合 (≤15s) 在最後 3 秒警示;長回合在最後 10 秒
  const warnAt = max <= 15 ? 3 : 10;
  const warn = seconds <= warnAt;
  return (
    <div className={`timer ${warn ? 'warn' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 120 }}>
      <span style={{ fontSize: 22, color: warn ? 'var(--red)' : 'var(--ink)' }}>
        {String(Math.floor(seconds/60))}:{String(seconds%60).padStart(2,'0')}
      </span>
      <div className={`timer-bar ${warn ? 'warn' : ''}`} style={{ flex: 1, minWidth: 40 }}>
        <div className="fill" style={{ width: `${pct*100}%` }} />
      </div>
    </div>
  );
}

// ─── Tag ───────────────────────────────────────────────────────
function Tag({ children, color = '', style }) {
  return <span className={`tag ${color}`} style={style}>{children}</span>;
}

// ─── 字數提示格 (字數多時自動縮小) ─────────────────────────────
function BlankRow({ answer = '', revealed = [], placeholder, size = '' }) {
  const chars = [...answer];
  const len = chars.length;
  // 動態降階: lg 超過 5 字降一般、超過 8 字進 tight;一般超過 8 字進 tight
  let effective = size;
  if (size === 'lg' && len > 5) effective = '';
  if (len > 8) effective = (effective === 'lg' ? 'sm' : 'tight');
  if (len > 12) effective = 'tight';
  // gap 也縮
  const gap = len > 8 ? 3 : len > 6 ? 4 : 6;
  return (
    <div className="blank-row" style={{ gap, flexWrap: 'wrap', justifyContent: 'center', maxWidth: '100%' }}>
      {chars.map((c, i) => (
        <span key={i} className={`blank ${effective} ${revealed[i] ? 'revealed' : 'empty'}`}>
          {revealed[i] ? c : (placeholder || '?')}
        </span>
      ))}
    </div>
  );
}

// ─── Sticker (絕對定位的歪斜貼紙) ──────────────────────────────
function Sticker({ children, top, left, right, bottom, rotate = -4, color = 'pink', style }) {
  return (
    <div className={`sticker`} style={{
      top, left, right, bottom,
      background: `var(--${color})`,
      color: 'var(--accent-ink)',
      transform: `rotate(${rotate}deg)`,
      ...style,
    }}>
      {children}
    </div>
  );
}

// ─── 爆炸星形 (POW! BOOM!) ────────────────────────────────────
function Starburst({ children, color = 'lime', size = 80, style }) {
  return (
    <div className="starburst" style={{
      width: size, height: size, background: `var(--${color})`,
      fontSize: size * 0.28, ...style,
    }}>{children}</div>
  );
}

// ─── Doodle 簡單線條符號 ──────────────────────────────────────
function Doodle({ name, style, size = 28, color }) {
  const c = color || 'var(--ink)';
  const common = { stroke: c, strokeWidth: 2.4, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
  const wrap = (vb, paths) => <svg viewBox={vb} width={size} height={size} style={style}>{paths}</svg>;
  if (name === 'arrow-curve') return wrap('0 0 60 30', <>
    <path {...common} d="M4 20 q12 -22 28 -14 q10 5 24 -2"/>
    <path {...common} d="M50 8 l8 -4 l-3 8"/>
  </>);
  if (name === 'arrow-down') return wrap('0 0 30 60', <>
    <path {...common} d="M15 6 q-10 18 0 28 q10 -10 0 -28 Z M5 26 l10 12 l10 -12"/>
  </>);
  if (name === 'sparkle') return wrap('0 0 24 24', <>
    <path {...common} d="M12 3v6M12 15v6M3 12h6M15 12h6M6 6l3 3M15 15l3 3M6 18l3-3M15 9l3-3"/>
  </>);
  if (name === 'circle') return wrap('0 0 30 30', <circle cx="15" cy="15" r="11" {...common} />);
  if (name === 'scribble') return wrap('0 0 60 14', <path {...common} d="M2 7 q3 -8 9 0 t9 0 t9 0 t9 0 t9 0 t9 0 t9 0"/>);
  if (name === 'fire') return wrap('0 0 24 24', <path {...common} fill="var(--orange)" d="M12 2 q4 5 4 9 q3 -2 3 -6 q4 10 -1 16 q-3 4 -8 4 q-6 0 -7 -7 q0 -5 3 -8 q0 4 2 5 q-1 -7 4 -13 z"/>);
  return null;
}

// ─── QR fake (沿用 v1 思路，邊框換暴力黑) ──────────────────────
function FakeQR({ size = 180, seed = 'BREH' }) {
  const rng = (() => {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h = Math.imul(h ^ (h >>> 13), 2654435761); return ((h >>> 0) % 1000) / 1000; };
  })();
  const N = 21;
  const cells = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const corner = (x < 7 && y < 7) || (x >= N-7 && y < 7) || (x < 7 && y >= N-7);
    let fill = false;
    if (corner) {
      const lx = x < 7 ? x : x - (N-7);
      const ly = y < 7 ? y : y - (N-7);
      const edge = lx === 0 || lx === 6 || ly === 0 || ly === 6;
      const core = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
      fill = edge || core;
    } else fill = rng() > 0.5;
    if (fill) cells.push(<rect key={`${x},${y}`} x={x} y={y} width="1.05" height="1.05" />);
  }
  return (
    <div style={{
      width: size + 20, height: size + 20, padding: 10,
      background: '#FFFFFF', border: '3px solid var(--ink)',
      borderRadius: 8, boxShadow: '4px 4px 0 var(--ink)',
    }}>
      <svg width={size} height={size} viewBox={`0 0 ${N} ${N}`} fill="#0A0A0A">{cells}</svg>
    </div>
  );
}

// ─── 聊天 ──────────────────────────────────────────────────────
function ChatRow({ name, color = 'var(--cyan)', text, you, system, emoji, kind }) {
  if (system) return <div className="chat-sys">— {text} —</div>;
  // kind: 'wrong' | 'correct' | 'guess'
  let bubbleBg = 'var(--white)';
  let textColor = 'var(--ink)';
  if (kind === 'correct') { bubbleBg = 'var(--lime)'; textColor = 'var(--accent-ink)'; }
  else if (you)          { bubbleBg = 'var(--cyan)'; textColor = 'var(--accent-ink)'; }
  return (
    <div className={`chat-row ${you ? 'you' : ''}`}>
      <div className="avatar sm" style={{ background: color, color: 'var(--accent-ink)' }}>{emoji || (name[0] || '?')}</div>
      <div className="chat-bubble" style={{ background: bubbleBg, color: textColor }}>
        {!you && <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.7 }}>{name}</div>}
        <div>
          {kind === 'guess' && <span className="f-mono" style={{ fontSize: 9, padding: '1px 4px', marginRight: 4, background: 'var(--accent-ink)', color: 'var(--pink)', borderRadius: 3 }}>GUESS</span>}
          {text}
          {kind === 'wrong'   && <span style={{ marginLeft: 4, fontSize: 12 }}>❌</span>}
          {kind === 'correct' && <span style={{ marginLeft: 4, fontSize: 12 }}>✅</span>}
        </div>
      </div>
    </div>
  );
}

// ─── 排隊提示三種樣式 ─────────────────────────────────────────
function QueueDisplay({ players, currentIndex, style = 'avatars' }) {
  if (style === 'spotlight') {
    const cur = players[currentIndex];
    return (
      <div className="meme-card flat tight" style={{ background: 'var(--lime)', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 16 }}>✏️</span>
        <span className="f-impact" style={{ fontSize: 18 }}>{cur.name}</span>
        <span style={{ fontSize: 11, color: 'var(--ink-soft)', fontWeight: 700 }}>在畫</span>
        <span style={{ fontSize: 11, color: 'var(--ink-faint)' }}>→ {players[(currentIndex+1)%players.length].name}</span>
      </div>
    );
  }
  if (style === 'ticker') {
    return (
      <div className="meme-card flat tight" style={{ background: 'var(--white)', display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px' }}>
        {players.map((p, i) => (
          <React.Fragment key={p.name}>
            <span style={{
              fontWeight: 900,
              fontSize: i === currentIndex ? 16 : 12,
              color: i === currentIndex ? 'var(--ink)' : 'var(--ink-faint)',
              background: i === currentIndex ? 'var(--lime)' : 'transparent',
              padding: i === currentIndex ? '2px 6px' : 0,
              borderRadius: 4,
              border: i === currentIndex ? '2px solid var(--ink)' : 'none',
            }}>{p.name}</span>
            {i < players.length - 1 && <span style={{ color: 'var(--ink-faint)' }}>›</span>}
          </React.Fragment>
        ))}
      </div>
    );
  }
  // default avatars
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {players.map((p, i) => (
        <div key={p.name} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Avatar name={p.name} i={p.c} size="sm" emoji={p.emoji}
            style={i === currentIndex ? { transform: 'scale(1.2)', outline: '2.5px dashed var(--ink)', outlineOffset: 3 } : { opacity: i < currentIndex ? 0.4 : 1 }} />
          {i < players.length - 1 && <span style={{ margin: '0 4px', color: 'var(--ink-faint)', fontWeight: 800 }}>›</span>}
        </div>
      ))}
    </div>
  );
}

// ─── 迷因圖卡 (有 image 用圖,否則 fallback 到 emoji) ────
function MemeCard({ emoji, image, caption, label, width, height, style, hideCaption = false }) {
  const [imgFailed, setImgFailed] = React.useState(false);
  const showImg = image && !imgFailed;
  return (
    <div className="meme-card" style={{ width, height, overflow: 'hidden', display: 'flex', flexDirection: 'column', ...style }}>
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative',
        background: showImg ? '#000' : 'linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.10))',
        borderBottom: hideCaption ? 0 : '2.5px solid var(--ink)',
        overflow: 'hidden',
      }}>
        {label && <span style={{ position: 'absolute', top: 6, left: 8, fontSize: 9, color: showImg ? 'rgba(255,255,255,0.7)' : 'var(--ink-faint)', fontFamily: 'Space Mono, monospace', zIndex: 2, background: 'rgba(0,0,0,0.4)', padding: '1px 5px', borderRadius: 3 }}>{label}</span>}
        {showImg
          ? <img src={image} alt="" onError={() => setImgFailed(true)}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}/>
          : <div style={{ fontSize: Math.min(width, height) * (hideCaption ? 0.7 : 0.55), lineHeight: 1 }}>{emoji}</div>
        }
      </div>
      {!hideCaption && (
        <div style={{ padding: '10px 8px', textAlign: 'center', background: 'var(--white)' }}>
          <span className="zh-impact" style={{ fontSize: Math.max(20, width * 0.09) }}>{caption}</span>
        </div>
      )}
    </div>
  );
}

// ─── 排行榜 (compact / detailed) ──────────────────────────────
function Leaderboard({ entries, layout = 'rows', highlight, showRank = true, dense = false, bumps = {} }) {
  if (layout === 'pills') {
    // horizontal scrollable pills
    return (
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
        {entries.map((p, i) => {
          const me = p.you;
          const onAccent = (i === 0) || me;
          const bump = p.pid && bumps[p.pid];
          return (
            <div key={p.pid || p.name} className="meme-card flat" style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '4px 8px', flexShrink: 0, position: 'relative',
              background: me ? 'var(--lime)' : i === 0 ? 'var(--pink)' : 'var(--white)',
              color: onAccent ? 'var(--accent-ink)' : 'var(--ink)',
            }}>
              {showRank && <span className="f-mono" style={{ fontSize: 10, opacity: 0.7 }}>{i+1}</span>}
              <span style={{ fontSize: 14 }}>{p.emoji || (p.name[0] || '?')}</span>
              <span style={{ fontWeight: 900, fontSize: 12 }}>{p.name}</span>
              <span className="zh-black" style={{ fontSize: 14 }}>{p.pts}</span>
              {bump && (
                <span key={bump.key} className="score-bump">+{bump.delta}</span>
              )}
            </div>
          );
        })}
      </div>
    );
  }
  // rows (vertical)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {entries.map((p, i) => {
        const me = p.you;
        const onAccent = (i === 0) || me;
        return (
          <div key={p.name} className="meme-card flat tight" style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: dense ? '4px 8px' : '6px 10px',
            background: me ? 'var(--lime)' : i === 0 ? 'var(--pink)' : 'var(--white)',
            color: onAccent ? 'var(--accent-ink)' : 'var(--ink)',
          }}>
            {showRank && (
              <span className="zh-impact" style={{ fontSize: dense ? 16 : 20, width: 22, textAlign: 'center' }}>{i+1}</span>
            )}
            <Avatar name={p.name} i={p.c} emoji={p.emoji} size="sm" />
            <span style={{ fontWeight: 900, fontSize: dense ? 12 : 14, flex: 1 }}>
              {p.name}{me && <span className="f-mono" style={{ fontSize: 9, marginLeft: 4, opacity: 0.7 }}>YOU</span>}
            </span>
            <span className="zh-black" style={{ fontSize: dense ? 16 : 20 }}>{p.pts}</span>
          </div>
        );
      })}
    </div>
  );
}

// ─── 畫布 ─────────────────────────────────────────────────────
function DrawingCanvas({ vw = 280, vh = 220, strokes = [], style, pending, label = 'CANVAS' }) {
  return (
    <div className="meme-card" style={{ background: '#fff', overflow: 'hidden', position: 'relative', ...style }}>
      <div style={{ position: 'absolute', top: 6, left: 8, zIndex: 2, fontSize: 9, color: 'var(--ink-faint)', fontFamily: 'Space Mono, monospace', letterSpacing: '0.1em' }}>● REC · {label}</div>
      <svg width="100%" height="100%" viewBox={`0 0 ${vw} ${vh}`} preserveAspectRatio="xMidYMid meet" style={{ display: 'block' }}>
        <defs>
          <filter id="wobble" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="6"/>
            <feDisplacementMap in="SourceGraphic" scale="2.2"/>
          </filter>
        </defs>
        {strokes.map((s, i) => (
          <path key={i} d={s.d} stroke={s.color} strokeWidth={s.w || 5}
            fill={s.fill || 'none'} opacity={s.opacity ?? 1}
            strokeLinecap="round" strokeLinejoin="round"
            filter={s.crisp ? undefined : 'url(#wobble)'} />
        ))}
        {pending && (
          <g opacity="0.7">
            <circle cx={pending.x} cy={pending.y} r="6" fill="var(--pink)" stroke="var(--ink)" strokeWidth="2"/>
            <circle cx={pending.x} cy={pending.y} r="14" fill="none" stroke="var(--pink)" strokeWidth="2.5" strokeDasharray="3 3">
              <animateTransform attributeName="transform" type="rotate"
                from={`0 ${pending.x} ${pending.y}`} to={`360 ${pending.x} ${pending.y}`} dur="3s" repeatCount="indefinite"/>
            </circle>
          </g>
        )}
      </svg>
    </div>
  );
}

// 「我裂開了」題目 -> 簡單的「裂開臉」筆畫（暫用幾何）
const SAD_STROKES = [
  // 臉外圈 (笑死, pink)
  { d: 'M 60 110 q -20 -70 80 -78 q 110 -8 110 80 q 0 90 -90 95 q -90 5 -100 -97', color: 'var(--ink)', w: 6 },
  // 裂縫 (87, cyan)
  { d: 'M 145 35 L 130 80 L 160 115 L 135 160 L 165 205', color: 'var(--red)', w: 5 },
  // 左眼淚 (LOL, lime)
  { d: 'M 100 100 q -8 25 0 35 q 8 -10 0 -35', color: 'var(--cyan)', w: 4, fill: 'var(--cyan)' },
  // 右眼 (Pog, orange)
  { d: 'M 175 100 q -8 25 0 35 q 8 -10 0 -35', color: 'var(--cyan)', w: 4, fill: 'var(--cyan)' },
  // 嘴巴 (你裂, violet)
  { d: 'M 100 175 q 40 20 80 0 q -40 -10 -80 0', color: 'var(--ink)', w: 4 },
];
const SAD_PARTIAL = SAD_STROKES.slice(0, 3);

// 5 個玩家 (meme 風名字)
const PLAYERS = [
  { name: '笑死',   c: 0, emoji: '😂' },
  { name: '87',     c: 1, emoji: '8️⃣' },
  { name: 'LOL',    c: 2, emoji: '🤣' },
  { name: 'ngmi',   c: 3, emoji: '💀' },
  { name: 'Sketch', c: 4, emoji: '🎯' },
];

// 題庫範例
const MEMES = [
  { ans: '我裂開了', emoji: '😭', cat: '情緒', len: 4 },
  { ans: '笑死',     emoji: '🤣', cat: '反應', len: 2 },
  { ans: '好家在',   emoji: '😅', cat: '反應', len: 3 },
  { ans: '崩潰中',   emoji: '😩', cat: '情緒', len: 3 },
  { ans: '我就爛',   emoji: '🙃', cat: '自嘲', len: 3 },
  { ans: '傻眼貓咪', emoji: '😼', cat: '經典', len: 4 },
];

Object.assign(window, {
  Screen, StatusBar, Avatar, Timer, Tag, BlankRow, Sticker, Starburst,
  Doodle, FakeQR, ChatRow, QueueDisplay, MemeCard, DrawingCanvas, Leaderboard,
  AVATAR_BG, PLAYERS, MEMES, SAD_STROKES, SAD_PARTIAL,
});
