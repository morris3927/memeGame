// app.jsx — 主編排 (DesignCanvas + Tweaks)

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "timerSec": 60,
  "hintReveal": "50%"
}/*EDITMODE-END*/;

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);

  return (
    <>
      <DesignCanvas>
        <DCSection id="entry" title="① 進入遊戲" subtitle="開房 / 加入 / QR 邀請">
          <DCArtboard id="home"  label="01 · 首頁"             width={360} height={780}><ScreenHome /></DCArtboard>
          <DCArtboard id="join"  label="02 · 輸入代碼加入"      width={360} height={780}><ScreenJoin /></DCArtboard>
          <DCArtboard id="qr-m"  label="03 · QR 邀請 (手機)"   width={360} height={780}><ScreenQRMobile /></DCArtboard>
          <DCArtboard id="qr-d"  label="03b · QR 邀請 (桌機)"  width={1100} height={680}><ScreenQRDesktop /></DCArtboard>
        </DCSection>

        <DCSection id="lobby" title="② 等待 & 設定">
          <DCArtboard id="lobby"    label="04 · 等待室"      width={360} height={780}><ScreenLobby /></DCArtboard>
          <DCArtboard id="settings" label="05 · 規則設定"    width={360} height={780}><ScreenSettings /></DCArtboard>
        </DCSection>

        <DCSection id="play" title="③ 遊戲進行" subtitle="迷因圖 + 字數提示 + 即時排行榜 + 聊天搶答">
          <DCArtboard id="rs"     label="06 · 回合開始"             width={360} height={780}><ScreenRoundStart /></DCArtboard>
          <DCArtboard id="game-m" label="07 · 主遊戲畫面 (手機)"     width={360} height={780}><ScreenGameMobile revealed={[false,false,false,false]} /></DCArtboard>
          <DCArtboard id="game-h" label="07b · 主遊戲 · 揭一字後"    width={360} height={780}><ScreenGameMobile revealed={[true,false,false,false]} /></DCArtboard>
          <DCArtboard id="game-d" label="08 · 主遊戲畫面 (桌機)"     width={1100} height={680}><ScreenGameDesktop /></DCArtboard>
          <DCArtboard id="hint"   label="09 · 提示揭露時刻"          width={360} height={780}><ScreenHintReveal /></DCArtboard>
        </DCSection>

        <DCSection id="result" title="④ 結算">
          <DCArtboard id="r-ok"  label="10 · 結算 · 有人搶到"    width={360} height={780}><ScreenResultCorrect /></DCArtboard>
          <DCArtboard id="r-bad" label="10b · 結算 · 沒人答對"   width={360} height={780}><ScreenResultTimeout /></DCArtboard>
          <DCArtboard id="lb"    label="11 · 最終排行榜"         width={360} height={780}><ScreenLeaderboard /></DCArtboard>
        </DCSection>

        <DCPostIt top={20} left={32} rotate={-3} width={240}>
          <b>迷因猜猜 · meme guess</b><br/>
          黑 / 深藍主題<br/>
          系統出題 → 大家看著迷因圖<br/>
          聊天室搶答 · 第一個猜中得分
        </DCPostIt>
      </DesignCanvas>

      <TweaksPanel>
        <TweakSection label="回合節奏" />
        <TweakSlider label="每回合計時" value={t.timerSec} min={20} max={180} step={10} unit="秒"
          onChange={(v) => setTweak('timerSec', v)} />

        <TweakSection label="提示揭露" />
        <TweakRadio label="揭一字的時機" value={t.hintReveal}
          options={[
            { value: 'off', label: '不揭' },
            { value: '50%', label: '50%' },
            { value: '30%', label: '30%' },
          ]}
          onChange={(v) => setTweak('hintReveal', v)} />
      </TweaksPanel>
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
