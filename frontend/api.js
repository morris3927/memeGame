// api.js — WebSocket client + 全域 state (掛在 window.MG)

(function () {
  // session_id 一台裝置一份,放 localStorage
  const SID_KEY = 'mg_session_id';
  function getSessionId() {
    let sid = localStorage.getItem(SID_KEY);
    if (!sid) {
      sid = 's_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(SID_KEY, sid);
    }
    return sid;
  }

  const listeners = new Set();
  let state = {
    // local-only
    screen: 'home',  // home | join | qr | lobby | settings | play | result | final
    code: '',
    nickname: '',
    emoji: '😎',
    error: '',
    chat: [],       // 收到的最近聊天
    revealHint: null, // {before, after, idx, char}
    // server-pushed
    you_pid: null,
    serverState: null,
  };
  let ws = null;

  function setState(patch) {
    state = { ...state, ...patch };
    listeners.forEach((fn) => fn(state));
  }

  function subscribe(fn) {
    listeners.add(fn);
    fn(state);
    return () => listeners.delete(fn);
  }

  // ── API calls ──────────────────────────────────────────────────────────
  async function apiCreateRoom() {
    const r = await fetch('/api/rooms', { method: 'POST' });
    if (!r.ok) throw new Error('create failed');
    return (await r.json()).code;
  }

  async function apiCheckRoom(code) {
    const r = await fetch('/api/rooms/' + code);
    if (!r.ok) return null;
    return await r.json();
  }

  // ── WebSocket ──────────────────────────────────────────────────────────
  let reconnectTimer = null;
  let reconnectAttempt = 0;
  let intentionalClose = false;
  let currentParams = null;

  function connect({ code, nickname, emoji }, onError) {
    intentionalClose = false;
    currentParams = { code, nickname, emoji };
    if (ws) try { ws.close(); } catch (e) {}
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }

    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws/${code}`);
    ws.onopen = () => {
      reconnectAttempt = 0;
      ws.send(JSON.stringify({
        type: 'join', name: nickname, emoji,
        session_id: getSessionId(),
      }));
    };
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      handleMessage(msg);
    };
    ws.onerror = () => {};  // 別把 transient error 顯示給用戶
    ws.onclose = () => {
      if (intentionalClose) return;
      // 自動重連: 1s, 2s, 4s, 8s, 最多 8s 退避
      reconnectAttempt++;
      const delay = Math.min(8000, 1000 * Math.pow(2, reconnectAttempt - 1));
      if (reconnectAttempt > 6) {
        setState({ error: '連線中斷,請重新整理' });
        return;
      }
      setState({ error: `連線中斷,${Math.round(delay/1000)}s 後重連…` });
      reconnectTimer = setTimeout(() => {
        if (currentParams) connect(currentParams, onError);
      }, delay);
    };
  }

  function disconnect() {
    intentionalClose = true;
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    if (ws) try { ws.close(); } catch (e) {}
    ws = null;
    currentParams = null;
  }

  function handleMessage(msg) {
    if (msg.type === 'joined') {
      const patch = { you_pid: msg.pid };
      if (state.error.startsWith('連線中斷')) patch.error = '';
      setState(patch);
    } else if (msg.type === 'state') {
      const s = msg.serverState = msg.state;
      // 根據 server phase 決定畫面
      const phase = s.phase;
      let screen = state.screen;
      if (phase === 'lobby') screen = (state.screen === 'settings' ? 'settings' : 'lobby');
      else if (phase === 'round_start' || phase === 'playing') screen = 'play';
      else if (phase === 'round_end') screen = 'play';     // 同 play 畫面下方加結算層 (簡化)
      else if (phase === 'game_over') screen = 'final';
      setState({ serverState: s, code: s.code, screen });
    } else if (msg.type === 'chat') {
      const next = [...state.chat, msg.entry].slice(-40);
      setState({ chat: next });
      // 系統 hint 訊息可以額外觸發動畫,但這版先用 chat 顯示
    } else if (msg.type === 'error') {
      setState({ error: msg.msg });
      setTimeout(() => setState({ error: '' }), 3500);
    }
  }

  function send(obj) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
  }

  // ── high-level actions ─────────────────────────────────────────────────
  const actions = {
    goto(screen) { setState({ screen }); },
    setNickname(nickname) { setState({ nickname }); },
    setEmoji(emoji) { setState({ emoji }); },
    setCode(code) { setState({ code: code.toUpperCase().slice(0, 4) }); },
    clearError() { setState({ error: '' }); },
    clearChat() { setState({ chat: [] }); },

    async createAndJoin({ nickname, emoji }) {
      if (!nickname) { setState({ error: '請輸入暱稱' }); return; }
      try {
        const code = await apiCreateRoom();
        setState({ code, nickname, emoji, chat: [] });
        connect({ code, nickname, emoji }, (err) => setState({ error: err }));
        setState({ screen: 'qr' });
      } catch (e) {
        setState({ error: '建立房間失敗' });
      }
    },

    async joinExisting({ code, nickname, emoji }) {
      const c = code.toUpperCase();
      if (c.length !== 4) { setState({ error: '請輸入 4 碼' }); return; }
      if (!nickname) { setState({ error: '請輸入暱稱' }); return; }
      const info = await apiCheckRoom(c);
      if (!info) { setState({ error: '找不到房間' }); return; }
      setState({ code: c, nickname, emoji, chat: [] });
      connect({ code: c, nickname, emoji }, (err) => setState({ error: err }));
      setState({ screen: 'lobby' });
    },

    updateSettings(patch) { send({ type: 'update_settings', patch }); },
    startGame() { send({ type: 'start_game' }); },
    playAgain() { send({ type: 'play_again' }); },
    sendGuess(text) {
      if (!text || !text.trim()) return;
      send({ type: 'guess', text });
    },

    leaveAndGoHome() {
      disconnect();
      setState({
        screen: 'home', code: '', chat: [], serverState: null, you_pid: null, error: '',
      });
    },
  };

  // hook
  function useStore() {
    const [s, set] = React.useState(state);
    React.useEffect(() => subscribe(set), []);
    return s;
  }

  window.MG = { actions, useStore, subscribe, getState: () => state };
})();
