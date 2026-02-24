import { useState, useCallback, useEffect, useRef } from "react";

const DAYS_JP = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAYS_LABEL = { mon: "月", tue: "火", wed: "水", thu: "木", fri: "金", sat: "土", sun: "日" };
const MONTH_EN = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const EVENT_COLORS = [
  { name: "水色", value: "#7fdbff" },
  { name: "ピンク", value: "#ffb6c1" },
  { name: "黄色", value: "#fff59d" },
  { name: "薄緑", value: "#a5d6a7" },
  { name: "薄紫", value: "#ce93d8" },
  { name: "オレンジ", value: "#ffcc80" },
];

function getDaysInMonth(y, m) { return new Date(y, m, 0).getDate(); }
function getStartDow(y, m) { const d = new Date(y, m - 1, 1).getDay(); return d === 0 ? 6 : d - 1; }
function getDowKey(y, m, day) {
  const d = new Date(y, m - 1, day).getDay();
  return DAYS_JP[[6, 0, 1, 2, 3, 4, 5][d]];
}

/* ======== Pure HTML/CSS Calendar Renderer ======== */
function CalendarPreview({ year, month, dayData, fullscreen, onClose }) {
  const daysInMonth = getDaysInMonth(year, month);
  const startDow = getStartDow(year, month);
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const wrapStyle = fullscreen ? {
    position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999,
    background: "#fff", display: "flex", flexDirection: "column",
    overflow: "hidden", cursor: "pointer",
  } : {};

  const calStyle = {
    width: "100%",
    aspectRatio: "1 / 1",
    maxWidth: fullscreen ? "100vmin" : "100%",
    margin: "0 auto",
    background: "#fff",
    display: "flex",
    flexDirection: "column",
    fontFamily: "Helvetica, Arial, sans-serif",
    boxSizing: "border-box",
    ...(fullscreen ? { height: "100vmin" } : {}),
  };

  return (
    <div style={wrapStyle} onClick={fullscreen ? onClose : undefined}>

      <div style={calStyle}>
        {/* Header */}
        <div style={{
          display: "flex", alignItems: "flex-end", padding: "4% 4% 1% 4%",
          flex: "0 0 auto",
        }}>
          <span style={{ fontSize: "8vmin", fontWeight: 300, lineHeight: 1 }}>{month}</span>
          <span style={{ fontSize: "4vmin", fontWeight: 300, margin: "0 0.5vmin", lineHeight: 1, paddingBottom: "0.3vmin" }}>/</span>
          <div style={{ display: "flex", flexDirection: "column", paddingBottom: "0.2vmin" }}>
            <span style={{ fontSize: "2.8vmin", fontWeight: 400, lineHeight: 1.2 }}>{year}</span>
            <span style={{ fontSize: "2.4vmin", fontWeight: 300, lineHeight: 1.2 }}>{MONTH_EN[month - 1]}</span>
          </div>
        </div>

        {/* DOW header */}
        <div style={{ display: "flex", padding: "0 3%", flex: "0 0 auto" }}>
          {DAYS_JP.map((d, i) => (
            <div key={d} style={{
              flex: 1, textAlign: "center", fontSize: "1.6vmin", fontWeight: 400, padding: "0.8vmin 0",
              color: i === 5 ? "#1e90ff" : i === 6 ? "#e53935" : "#666",
              fontStyle: i >= 5 ? "italic" : "normal",
            }}>{d}</div>
          ))}
        </div>

        {/* Grid */}
        <div style={{
          flex: 1, display: "flex", flexDirection: "column",
          borderTop: "1px solid #ccc", borderLeft: "1px solid #ccc",
          margin: "0 3% 3% 3%",
          minHeight: 0,
        }}>
          {weeks.map((week, wi) => {
            // Find runs of consecutive closed days (no events) in this week
            const closedRuns = [];
            let ri = 0;
            while (ri < 7) {
              const day = week[ri];
              const dd = day ? (dayData[day] || {}) : null;
              const isClosed = dd?.closed && !(dd?.events?.length > 0);
              if (isClosed) {
                const start = ri;
                while (ri < 7) {
                  const d2 = week[ri];
                  const dd2 = d2 ? (dayData[d2] || {}) : null;
                  if (dd2?.closed && !(dd2?.events?.length > 0)) ri++;
                  else break;
                }
                closedRuns.push({ start, len: ri - start });
              } else { ri++; }
            }
            // Build set of columns that are part of a multi-day run
            const mergedCols = new Set();
            closedRuns.filter(r => r.len >= 2).forEach(r => {
              for (let c = r.start; c < r.start + r.len; c++) mergedCols.add(c);
            });
            // Single closed days (not merged)
            const singleClosed = new Set();
            closedRuns.filter(r => r.len === 1).forEach(r => singleClosed.add(r.start));

            return (
              <div key={wi} style={{ display: "flex", flex: 1, minHeight: 0, position: "relative" }}>
                {week.map((day, di) => {
                  const dd = day ? (dayData[day] || {}) : null;
                  const isSat = di === 5, isSun = di === 6;
                  const hasEvents = dd?.events?.length > 0;
                  const bgColor = "transparent";
                  const showSingleKyu = singleClosed.has(di);

                  return (
                    <div key={di} style={{
                      flex: 1, borderRight: "1px solid #ccc", borderBottom: "1px solid #ccc",
                      background: bgColor, padding: "0.3vmin 0.4vmin",
                      display: "flex", flexDirection: "column", overflow: "hidden",
                      position: "relative", minWidth: 0, minHeight: 0,
                    }}>
                      {day && (
                        <>
                          <div style={{
                            fontSize: "2.2vmin", fontWeight: 500, lineHeight: 1.2,
                            color: isSat ? "#1e90ff" : isSun ? "#e53935" : "#222",
                            flexShrink: 0,
                          }}>{day}</div>

                          {hasEvents && dd.events.map((ev, ei) => (
                            <div key={ei} style={{
                              fontSize: "1.8vmin", fontWeight: 600, color: "#333",
                              lineHeight: 1.3, wordBreak: "break-all", flexShrink: 0,
                              background: ev.color + "88",
                              display: "inline-block", padding: "0.1vmin 0.3vmin",
                              borderRadius: "0.3vmin", marginTop: "0.2vmin",
                            }}>{ev.text}</div>
                          ))}

                          {showSingleKyu && (
                            <div style={{
                              fontSize: "3vmin", color: "#e53935", fontWeight: 700,
                              textAlign: "center", flex: 1, display: "flex",
                              alignItems: "center", justifyContent: "center",
                            }}>休</div>
                          )}

                          {dd?.hours && !dd?.closed && (
                            <div style={{
                              marginTop: "auto", fontSize: "2.4vmin", color: "#444", lineHeight: 1,
                              fontWeight: 500,
                            }}>{dd.hours}</div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
                {/* Overlay merged 休 for consecutive closed days */}
                {closedRuns.filter(r => r.len >= 2).map((run, idx) => {
                  const leftPct = (run.start / 7 * 100) + "%";
                  const widthPct = (run.len / 7 * 100) + "%";
                  return (
                    <div key={"kyu" + idx} style={{
                      position: "absolute",
                      left: leftPct, width: widthPct,
                      top: 0, bottom: 0,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      pointerEvents: "none",
                    }}>
                      <span style={{
                        fontSize: "3vmin", color: "#e53935", fontWeight: 700,
                      }}>休</span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ======== Main App ======== */
export default function CalendarMaker() {
  const now = new Date();
  const nM = now.getMonth() + 2;
  const [year, setYear] = useState(nM > 12 ? now.getFullYear() + 1 : now.getFullYear());
  const [month, setMonth] = useState(nM > 12 ? nM - 12 : nM);
  const [tab, setTab] = useState(0);
  const [defaultHours, setDefaultHours] = useState({
    mon: "13-17", tue: "16-19", wed: "", thu: "", fri: "17-20", sat: "13-19", sun: ""
  });
  const [dayData, setDayData] = useState({});
  const [init, setInit] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!init) {
      const days = getDaysInMonth(year, month);
      const nd = {};
      for (let d = 1; d <= days; d++) {
        const dow = getDowKey(year, month, d);
        nd[d] = { hours: defaultHours[dow] || "", closed: !defaultHours[dow], events: [] };
      }
      setDayData(nd);
      setInit(true);
    }
  }, []);

  useEffect(() => {
    if (init) {
      const days = getDaysInMonth(year, month);
      const nd = {};
      for (let d = 1; d <= days; d++) {
        const dow = getDowKey(year, month, d);
        nd[d] = { hours: defaultHours[dow] || "", closed: !defaultHours[dow], events: [] };
      }
      setDayData(nd);
    }
  }, [year, month]);

  const applyDefaults = useCallback(() => {
    const days = getDaysInMonth(year, month);
    const nd = {};
    for (let d = 1; d <= days; d++) {
      const dow = getDowKey(year, month, d);
      nd[d] = { hours: defaultHours[dow] || "", closed: !defaultHours[dow], events: dayData[d]?.events || [] };
    }
    setDayData(nd);
  }, [year, month, defaultHours, dayData]);

  const updateDay = (day, f, v) => setDayData(p => ({ ...p, [day]: { ...p[day], [f]: v } }));
  const addEvent = (day) => setDayData(p => ({
    ...p, [day]: { ...p[day], events: [...(p[day]?.events || []), { text: "", color: EVENT_COLORS[0].value }] }
  }));
  const updateEvent = (day, i, f, v) => setDayData(p => {
    const e = [...p[day].events]; e[i] = { ...e[i], [f]: v };
    return { ...p, [day]: { ...p[day], events: e } };
  });
  const removeEvent = (day, i) => setDayData(p => ({
    ...p, [day]: { ...p[day], events: p[day].events.filter((_, j) => j !== i) }
  }));

  const tabLabels = ["① 設定", "② 日別", "③ 出力"];
  const daysInMonth = getDaysInMonth(year, month);

  // Fullscreen overlay
  if (fullscreen) {
    return <CalendarPreview year={year} month={month} dayData={dayData} fullscreen onClose={() => setFullscreen(false)} />;
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f7f5f2", fontFamily: "-apple-system, 'Hiragino Sans', 'Noto Sans JP', sans-serif" }}>
      <div style={{ background: "#1a1a1a", color: "#fff", padding: "14px 16px", textAlign: "center" }}>
        <div style={{ fontSize: 17, fontWeight: 700 }}>📅 営業日カレンダー</div>
        <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>Instagram用カレンダー画像メーカー</div>
      </div>

      <div style={{ display: "flex", background: "#fff", borderBottom: "1px solid #e0dcd8", position: "sticky", top: 0, zIndex: 10 }}>
        {tabLabels.map((t, i) => (
          <button key={i} onClick={() => setTab(i)} style={{
            flex: 1, padding: "11px 0", border: "none", fontSize: 14, cursor: "pointer",
            fontWeight: tab === i ? 700 : 400, color: tab === i ? "#1a1a1a" : "#999",
            background: tab === i ? "#fff" : "#faf9f7",
            borderBottom: tab === i ? "3px solid #1a1a1a" : "3px solid transparent",
          }}>{t}</button>
        ))}
      </div>

      <div style={{ padding: "14px 16px", maxWidth: 520, margin: "0 auto" }}>

        {/* TAB 0 */}
        {tab === 0 && (<div>
          <Card title="年月選択">
            <div style={{ display: "flex", gap: 10 }}>
              <select value={year} onChange={e => setYear(+e.target.value)} style={sel}>
                {[2025, 2026, 2027, 2028].map(y => <option key={y}>{y}</option>)}
              </select>
              <select value={month} onChange={e => setMonth(+e.target.value)} style={sel}>
                {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}月</option>)}
              </select>
            </div>
          </Card>
          <Card title="曜日デフォルト営業時間">
            <div style={{ fontSize: 12, color: "#999", marginBottom: 10 }}>空欄 = 休み（例: 13-17）</div>
            {DAYS_JP.map(d => (
              <div key={d} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span style={{ width: 28, fontWeight: 700, fontSize: 14, textAlign: "center", color: d === "sat" ? "#1976d2" : d === "sun" ? "#d32f2f" : "#444" }}>{DAYS_LABEL[d]}</span>
                <input type="text" value={defaultHours[d]} onChange={e => setDefaultHours(p => ({ ...p, [d]: e.target.value }))} placeholder="休み" style={{ ...inp, flex: 1 }} />
              </div>
            ))}
          </Card>
          <Card title="出力サイズ">
            <div style={{ fontSize: 12, color: "#888" }}>正方形（1:1）で出力されます。Instagramフィード投稿に最適です。</div>
          </Card>
          <button onClick={() => { applyDefaults(); setTab(1); }} style={{ ...btn, width: "100%" }}>
            デフォルト適用 → 日別編集へ
          </button>
        </div>)}

        {/* TAB 1 */}
        {tab === 1 && (<div>
          <div style={{ fontSize: 12, color: "#999", marginBottom: 10 }}>各日の時間・休み・イベントを編集</div>
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
            const dd = dayData[day] || { hours: "", closed: false, events: [] };
            const dow = getDowKey(year, month, day);
            const isSat = dow === "sat", isSun = dow === "sun";
            return (
              <div key={day} style={{
                background: "#fff", borderRadius: 10, padding: "10px 12px", marginBottom: 6,
                boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                borderLeft: `3px solid ${isSun ? "#d32f2f" : isSat ? "#1976d2" : "#ddd"}`,
              }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontWeight: 700, fontSize: 15, color: isSun ? "#d32f2f" : isSat ? "#1976d2" : "#333" }}>
                    {day}日（{DAYS_LABEL[dow]}）
                  </span>
                  <label style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 4, color: "#d32f2f" }}>
                    <input type="checkbox" checked={dd.closed} onChange={e => updateDay(day, "closed", e.target.checked)} style={{ accentColor: "#d32f2f" }} /> 休み
                  </label>
                </div>
                {!dd.closed && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5 }}>
                    <span style={{ fontSize: 12, color: "#999" }}>時間:</span>
                    <input type="text" value={dd.hours} onChange={e => updateDay(day, "hours", e.target.value)} placeholder="13-17" style={{ ...inp, flex: 1 }} />
                  </div>
                )}
                {(dd.events || []).map((ev, ei) => (
                  <div key={ei} style={{ marginTop: 5, display: "flex", gap: 4, alignItems: "center", flexWrap: "wrap" }}>
                    <input type="text" value={ev.text} onChange={e => updateEvent(day, ei, "text", e.target.value)} placeholder="イベント名" style={{ ...inp, flex: 1, minWidth: 100 }} />
                    <div style={{ display: "flex", gap: 2 }}>
                      {EVENT_COLORS.map(c => (
                        <button key={c.value} onClick={() => updateEvent(day, ei, "color", c.value)} style={{
                          width: 22, height: 22, borderRadius: "50%", padding: 0, cursor: "pointer",
                          background: c.value, border: ev.color === c.value ? "2.5px solid #333" : "1.5px solid #ccc",
                        }} />
                      ))}
                    </div>
                    <button onClick={() => removeEvent(day, ei)} style={{
                      background: "none", border: "none", color: "#d32f2f", fontSize: 16, cursor: "pointer",
                    }}>✕</button>
                  </div>
                ))}
                <button onClick={() => addEvent(day)} style={{
                  background: "none", border: "1px dashed #ccc", borderRadius: 6,
                  padding: "3px 8px", fontSize: 11, color: "#999", cursor: "pointer", marginTop: 5,
                }}>＋ イベント</button>
              </div>
            );
          })}
          <div style={{ display: "flex", gap: 8, marginTop: 10, position: "sticky", bottom: 10 }}>
            <button onClick={() => setTab(0)} style={{ ...btnSec, flex: 1 }}>← 設定</button>
            <button onClick={() => setTab(2)} style={{ ...btn, flex: 1 }}>プレビュー →</button>
          </div>
        </div>)}

        {/* TAB 2 */}
        {tab === 2 && (<div>
          {/* Mini preview */}
          <div style={{ background: "#e8e5e0", borderRadius: 12, padding: 10, marginBottom: 14 }}>
            <CalendarPreview year={year} month={month} dayData={dayData} fullscreen={false} onClose={() => {}} />
          </div>

          {/* Fullscreen button */}
          <button onClick={() => setFullscreen(true)} style={{
            ...btn, width: "100%", background: "#d32f2f", fontSize: 16, padding: "16px 0", marginBottom: 10,
          }}>
            📸 フルスクリーンで表示 → スクショ保存
          </button>

          <div style={{
            background: "#e8f5e9", borderRadius: 10, padding: "14px", marginBottom: 14,
            fontSize: 13, color: "#2e7d32", lineHeight: 1.8,
          }}>
            <strong>📱 保存手順（3ステップ）</strong><br />
            ① 上のボタンでフルスクリーン表示<br />
            ② スクリーンショットを撮る<br />
            <span style={{ fontSize: 11, color: "#666" }}>　（電源＋音量↑ / サイドボタン同時押し）</span><br />
            ③ 画面をタップして戻る<br />
            <span style={{ fontSize: 11, color: "#666" }}>　→ 写真アプリでトリミングしてInstagramへ！</span>
          </div>

          <button onClick={() => setTab(1)} style={{ ...btnSec, width: "100%", marginTop: 4 }}>
            ← 編集に戻る
          </button>
        </div>)}
      </div>
    </div>
  );
}

const inp = { padding: "7px 10px", borderRadius: 7, border: "1px solid #d5d0ca", fontSize: 14, background: "#faf9f7", outline: "none", boxSizing: "border-box" };
const sel = { padding: "8px 10px", borderRadius: 7, border: "1px solid #d5d0ca", fontSize: 14, background: "#faf9f7", outline: "none", flex: 1 };
const btn = { padding: "12px 20px", borderRadius: 10, border: "none", background: "#1a1a1a", color: "#fff", fontSize: 15, fontWeight: 600, cursor: "pointer" };
const btnSec = { padding: "12px 20px", borderRadius: 10, border: "1.5px solid #ccc", background: "#fff", color: "#666", fontSize: 15, fontWeight: 500, cursor: "pointer" };

function Card({ title, children }) {
  return (
    <div style={{ background: "#fff", borderRadius: 12, padding: "14px 16px", marginBottom: 12, boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", marginBottom: 10 }}>{title}</div>
      {children}
    </div>
  );
}
