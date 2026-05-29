// admin.jsx — 題庫管理 (圖片中心,inline 編輯答案)

const TOKEN_KEY = 'mg_admin_token';

function App() {
  const [token, setToken] = React.useState(localStorage.getItem(TOKEN_KEY) || '');
  const [authed, setAuthed] = React.useState(false);
  const [questions, setQuestions] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [filter, setFilter] = React.useState('');

  const api = async (path, opts = {}, isMultipart = false) => {
    const headers = { 'X-Admin-Token': token, ...(opts.headers || {}) };
    if (!isMultipart) headers['Content-Type'] = 'application/json';
    const res = await fetch(path, { ...opts, headers });
    if (res.status === 401) {
      setAuthed(false);
      localStorage.removeItem(TOKEN_KEY);
      throw new Error('Unauthorized');
    }
    if (!res.ok) {
      const t = await res.text();
      throw new Error(t || res.statusText);
    }
    return res.status === 204 ? null : await res.json();
  };

  const refresh = async (hardReload = false) => {
    setLoading(true); setError('');
    try {
      if (hardReload) {
        await api('/api/admin/reload', { method: 'POST' });
      }
      const data = await api('/api/admin/questions');
      setQuestions(data.questions);
      setAuthed(true);
    } catch (e) {
      if (e.message !== 'Unauthorized') setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const login = async () => {
    localStorage.setItem(TOKEN_KEY, token);
    await refresh();
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(''); setAuthed(false); setQuestions([]);
  };

  React.useEffect(() => { if (token) refresh(); }, []);

  // ── single-question operations ─────────────────────────────────────────
  const patchOne = async (qid, patch) => {
    try {
      const updated = await api(`/api/admin/questions/${qid}`, {
        method: 'PATCH', body: JSON.stringify(patch),
      });
      setQuestions((qs) => qs.map((q) => q.id === qid ? updated : q));
    } catch (e) { setError(e.message); }
  };

  const delOne = async (qid, answer) => {
    if (!confirm(`刪除「${answer}」?`)) return;
    try {
      await api(`/api/admin/questions/${qid}`, { method: 'DELETE' });
      setQuestions((qs) => qs.filter((q) => q.id !== qid));
    } catch (e) { setError(e.message); }
  };

  const uploadImage = async (qid, file) => {
    try {
      const fd = new FormData(); fd.append('file', file);
      const updated = await api(`/api/admin/questions/${qid}/image`, {
        method: 'POST', body: fd,
      }, true);
      setQuestions((qs) => qs.map((q) => q.id === qid ? updated : q));
    } catch (e) { setError(e.message); }
  };

  const deleteImage = async (qid) => {
    try {
      const updated = await api(`/api/admin/questions/${qid}/image`, { method: 'DELETE' });
      setQuestions((qs) => qs.map((q) => q.id === qid ? updated : q));
    } catch (e) { setError(e.message); }
  };

  const [addingYear, setAddingYear] = React.useState(null);
  const addNew = async (answer, year) => {
    if (!answer.trim()) return;
    try {
      const created = await api('/api/admin/questions', {
        method: 'POST',
        body: JSON.stringify({
          answer: answer.trim(),
          emoji: '🖼️',
          category: year || (new Date().getFullYear() + ' 年'),
        }),
      });
      setQuestions((qs) => [...qs, created]);
      setAddingYear(null);
    } catch (e) { setError(e.message); }
  };

  // ── filter + group by year ─────────────────────────────────────────────
  const visible = questions.filter((q) =>
    !filter || q.answer.toLowerCase().includes(filter.toLowerCase()) || q.id.includes(filter)
  );

  // 按年份分組 (年份大到小,經典→未分類在最後)
  const grouped = {};
  visible.forEach((q) => {
    const y = q.category || '未分類';
    if (!grouped[y]) grouped[y] = [];
    grouped[y].push(q);
  });
  // 確保「未分類」永遠有一區 (即使空的)
  if (!grouped['未分類']) grouped['未分類'] = [];

  const yearKeys = Object.keys(grouped).sort((a, b) => {
    // 未分類 永遠排最後
    if (a === '未分類') return 1;
    if (b === '未分類') return -1;
    const ay = parseInt(a), by = parseInt(b);
    if (isNaN(ay) && isNaN(by)) return a.localeCompare(b);
    if (isNaN(ay)) return 1;
    if (isNaN(by)) return -1;
    return by - ay;
  });

  // ── login screen ───────────────────────────────────────────────────────
  if (!authed) {
    return (
      <div className="login-box">
        <div className="zh-impact thick" style={{ fontSize: 36, textAlign: 'center', marginBottom: 6 }}>題庫管理</div>
        <div className="f-mono" style={{ fontSize: 11, color: 'var(--ink-soft)', textAlign: 'center', marginBottom: 20 }}>請輸入 Admin Token</div>
        <div className="field">
          <label>TOKEN</label>
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && login()}
            placeholder="MG_ADMIN_TOKEN" autoFocus/>
        </div>
        {error && <div className="f-mono" style={{ color: 'var(--red)', fontSize: 11, marginBottom: 10 }}>⚠ {error}</div>}
        <button className="btn pink lg" style={{ width: '100%' }} onClick={login}>登入</button>
        <div className="f-mono" style={{ fontSize: 10, color: 'var(--ink-faint)', marginTop: 14, textAlign: 'center' }}>
          開發預設: <span style={{ color: 'var(--pink)' }}>admin</span><br/>
          正式請設 <code>MG_ADMIN_TOKEN</code>
        </div>
      </div>
    );
  }

  // ── main view ──────────────────────────────────────────────────────────
  const withImg = questions.filter((q) => q.image).length;
  const withoutImg = questions.length - withImg;

  return (
    <div className="admin-wrap">
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 22, flexWrap: 'wrap' }}>
        <div className="zh-impact thick" style={{ fontSize: 40 }}>題庫管理</div>
        <div className="f-mono" style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
          {questions.length} 題 · 已上傳圖片 {withImg} / 缺圖 {withoutImg}
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <button className="btn sm" onClick={() => location.href = '/'}>← 回遊戲</button>
          <button className="btn sm" onClick={logout}>登出</button>
        </div>
      </div>

      <div className="toolbar">
        <input type="search" placeholder="搜尋答案 / ID…" value={filter}
          onChange={(e) => setFilter(e.target.value)}/>
        <button className="btn" title="從硬碟重讀題庫 (執行抓圖腳本後用)" onClick={() => refresh(true)}>↻ 重讀</button>
      </div>

      {error && (
        <div style={{ background: 'var(--red)', color: 'var(--accent-ink)', padding: 10, borderRadius: 6, marginBottom: 14, fontWeight: 900, display: 'flex', justifyContent: 'space-between' }}>
          <span>⚠ {error}</span>
          <span style={{ cursor: 'pointer' }} onClick={() => setError('')}>✕</span>
        </div>
      )}
      {loading && <div className="f-mono" style={{ color: 'var(--ink-soft)' }}>載入中…</div>}

      {yearKeys.map((year) => (
        <YearSection key={year} year={year} questions={grouped[year]}
          onAdd={(ans) => addNew(ans, year)}
          isAdding={addingYear === year}
          setAdding={(b) => setAddingYear(b ? year : null)}
          renderCard={(q) => (
            <Card key={q.id} q={q}
              onPatch={(patch) => patchOne(q.id, patch)}
              onDel={() => delOne(q.id, q.answer)}
              onUpload={(file) => uploadImage(q.id, file)}
              onDeleteImage={() => deleteImage(q.id)}/>
          )}/>
      ))}

      {visible.length === 0 && !loading && (
        <div style={{ textAlign: 'center', padding: 40, color: 'var(--ink-soft)' }}>
          沒有符合條件的題目
        </div>
      )}
    </div>
  );
}

// ── 年份分區 ────────────────────────────────────────────────────────────
function YearSection({ year, questions, onAdd, isAdding, setAdding, renderCard }) {
  const [collapsed, setCollapsed] = React.useState(false);
  const withImg = questions.filter((q) => q.image).length;

  return (
    <div className="year-section">
      <div className="year-head" onClick={() => setCollapsed(!collapsed)}>
        <span className="zh-impact thick" style={{ fontSize: 28 }}>{year}</span>
        <span className="f-mono" style={{ fontSize: 11, color: 'var(--ink-soft)', marginLeft: 10 }}>
          {questions.length} 題 · 有圖 {withImg}
        </span>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <button className="btn sm pink" onClick={(e) => { e.stopPropagation(); setAdding(!isAdding); }}>
            + 加題
          </button>
          <button className="btn sm" onClick={(e) => e.stopPropagation()}>
            {collapsed ? '▼' : '▲'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {isAdding && <AddInline onCancel={() => setAdding(false)} onAdd={onAdd} year={year}/>}
          <div className="grid">
            {questions.map(renderCard)}
          </div>
        </>
      )}
    </div>
  );
}

function AddInline({ onCancel, onAdd, year }) {
  const [answer, setAnswer] = React.useState('');
  return (
    <div className="meme-card pad" style={{ marginBottom: 14, padding: 12, background: 'var(--bg-soft)', display: 'flex', gap: 10, alignItems: 'center' }}>
      <span className="f-mono" style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{year} 新題目:</span>
      <input value={answer} autoFocus
        onChange={(e) => setAnswer(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onAdd(answer);
          if (e.key === 'Escape') onCancel();
        }}
        placeholder="輸入答案" maxLength={20}
        style={{ flex: 1, padding: '6px 10px', fontSize: 15, fontWeight: 700,
          background: 'var(--bg)', color: 'var(--ink)', border: '2.5px solid var(--ink)', borderRadius: 6, outline: 'none' }}/>
      <button className="btn sm" onClick={onCancel}>取消</button>
      <button className="btn sm pink" onClick={() => onAdd(answer)}>建立</button>
    </div>
  );
}

// ── Card ────────────────────────────────────────────────────────────────
function Card({ q, onPatch, onDel, onUpload, onDeleteImage }) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(q.answer);
  const [dragOver, setDragOver] = React.useState(false);
  const fileRef = React.useRef(null);

  React.useEffect(() => { setDraft(q.answer); }, [q.answer]);

  const commitEdit = () => {
    const v = draft.trim();
    setEditing(false);
    if (v && v !== q.answer) onPatch({ answer: v });
    else setDraft(q.answer);
  };

  const onDrop = (e) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) onUpload(file);
  };
  const onPickFile = (e) => {
    const file = e.target.files?.[0];
    if (file) onUpload(file);
    e.target.value = '';
  };
  const onPasteUrl = () => {
    const url = prompt('貼上圖片 URL:', q.image && !q.image.startsWith('/') ? q.image : '');
    if (url !== null) onPatch({ image: url.trim() });
  };

  return (
    <div className="qcard">
      <div className={`imgbox ${dragOver ? 'drag' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => fileRef.current?.click()}>
        {q.image
          ? <img src={q.image} alt={q.answer} onError={(e) => e.target.style.opacity = 0.3}/>
          : <div className="placeholder">
              <div style={{ fontSize: 56, lineHeight: 1 }}>{q.emoji || '❓'}</div>
              <div className="f-mono" style={{ fontSize: 10, marginTop: 6, color: 'var(--ink-faint)' }}>
                點此 / 拖放圖片
              </div>
            </div>
        }
        <input ref={fileRef} type="file" accept="image/*" onChange={onPickFile} style={{ display: 'none' }}/>
      </div>

      <div className="answer-row" onClick={() => !editing && setEditing(true)}>
        {editing
          ? <input value={draft} autoFocus
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitEdit();
                if (e.key === 'Escape') { setDraft(q.answer); setEditing(false); }
              }}/>
          : <span className="answer-text">{q.answer}</span>
        }
      </div>

      <div className="card-foot">
        <span className="f-mono" style={{ fontSize: 10, color: 'var(--ink-faint)' }}>{q.id}</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button className="iconbtn xs" title="貼 URL" onClick={onPasteUrl}>🔗</button>
          {q.image && <button className="iconbtn xs" title="移除圖片" onClick={onDeleteImage}>🗑</button>}
          <button className="iconbtn xs danger" title="刪題目" onClick={onDel}>×</button>
        </div>
      </div>
    </div>
  );
}


ReactDOM.createRoot(document.getElementById('root')).render(<App />);
