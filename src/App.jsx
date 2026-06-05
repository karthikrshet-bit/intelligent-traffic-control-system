import { useState, useEffect, useRef, useCallback } from "react";

const STATES = {
  NS_GREEN:   { id: "NS_GREEN",   label: "N/S GREEN",  ns: "green",  ew: "red"    },
  NS_YELLOW:  { id: "NS_YELLOW",  label: "N/S YELLOW", ns: "yellow", ew: "red"    },
  EW_GREEN:   { id: "EW_GREEN",   label: "E/W GREEN",  ns: "red",    ew: "green"  },
  EW_YELLOW:  { id: "EW_YELLOW",  label: "E/W YELLOW", ns: "red",    ew: "yellow" },
  PEDESTRIAN: { id: "PEDESTRIAN", label: "PEDESTRIAN", ns: "red",    ew: "red"    },
  EMERGENCY:  { id: "EMERGENCY",  label: "EMERGENCY",  ns: "green",  ew: "red"    },
};

const TIMING = {
  low:    { green: 8000, yellow: 2000 },
  medium: { green: 5000, yellow: 2000 },
  high:   { green: 3000, yellow: 1500 },
};

const PEDESTRIAN_DURATION = 5000;
const EMERGENCY_DURATION  = 6000;

function TrafficLight({ color, direction }) {
  const lights = ["red", "yellow", "green"];
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
      background: "#111", borderRadius: 12, padding: "10px 8px",
      border: "2px solid #2a2a2a", boxShadow: "inset 0 2px 8px #000"
    }}>
      <span style={{ color: "#555", fontSize: 9, fontFamily: "monospace", letterSpacing: 2, marginBottom: 2 }}>
        {direction}
      </span>
      {lights.map(l => (
        <div key={l} style={{
          width: 28, height: 28, borderRadius: "50%",
          background: color === l
            ? l === "red" ? "#ff3333" : l === "yellow" ? "#ffcc00" : "#00ff88"
            : "#1a1a1a",
          boxShadow: color === l
            ? l === "red" ? "0 0 18px #ff3333, 0 0 40px #ff333366"
            : l === "yellow" ? "0 0 18px #ffcc00, 0 0 40px #ffcc0066"
            : "0 0 18px #00ff88, 0 0 40px #00ff8866"
            : "inset 0 2px 4px #000",
          transition: "all 0.3s ease",
        }} />
      ))}
    </div>
  );
}

function Intersection({ state, pedActive }) {
  const s = STATES[state];
  return (
    <svg width="200" height="200" viewBox="0 0 200 200">
      <rect x="80" y="0"   width="40" height="200" fill="#2a2a2a"/>
      <rect x="0"  y="80"  width="200" height="40" fill="#2a2a2a"/>
      <rect x="80" y="80"  width="40"  height="40" fill="#222"/>
      {[20,60,140,180].map(y => <rect key={y} x="98" y={y} width="4" height="14" fill="#444" rx="2"/>)}
      {[20,60,140,180].map(x => <rect key={x} x={x} y="98" width="14" height="4" fill="#444" rx="2"/>)}
      {pedActive && [84,90,96,102,108,114].map((x,i) => <rect key={i} x={x} y="68"  width="5" height="10" fill="#fff8" rx="1"/>)}
      {pedActive && [84,90,96,102,108,114].map((x,i) => <rect key={i} x={x} y="122" width="5" height="10" fill="#fff8" rx="1"/>)}
      <circle cx="100" cy="30"  r="8" fill={s.ns==="green"?"#00ff88":s.ns==="yellow"?"#ffcc00":"#ff3333"}/>
      <circle cx="100" cy="170" r="8" fill={s.ns==="green"?"#00ff88":s.ns==="yellow"?"#ffcc00":"#ff3333"}/>
      <circle cx="30"  cy="100" r="8" fill={s.ew==="green"?"#00ff88":s.ew==="yellow"?"#ffcc00":"#ff3333"}/>
      <circle cx="170" cy="100" r="8" fill={s.ew==="green"?"#00ff88":s.ew==="yellow"?"#ffcc00":"#ff3333"}/>
      {state === "EMERGENCY"  && <text x="100" y="105" textAnchor="middle" fontSize="18">🚑</text>}
      {state === "PEDESTRIAN" && <text x="100" y="105" textAnchor="middle" fontSize="18">🚶</text>}
    </svg>
  );
}

export default function App() {
  const [fsm, setFsm]               = useState("NS_GREEN");
  const [density, setDensity]       = useState("medium");
  const [pedPending, setPedPending] = useState(false);
  const [emergencyQ, setEmergencyQ] = useState(false);
  const [timer, setTimer]           = useState(0);
  const [log, setLog]               = useState(["[BOOT] FSM initialized → NS_GREEN"]);
  const pendingPed = useRef(false);
  const pendingEmg = useRef(false);

  const addLog = useCallback((msg) => {
    setLog(l => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...l.slice(0, 19)]);
  }, []);

  const transition = useCallback((nextState) => {
    setFsm(nextState);
    addLog(`FSM → ${nextState}`);
  }, [addLog]);

  useEffect(() => {
    const t = TIMING[density];
    let duration =
      fsm === "EMERGENCY"  ? EMERGENCY_DURATION :
      fsm === "PEDESTRIAN" ? PEDESTRIAN_DURATION :
      (fsm === "NS_GREEN" || fsm === "EW_GREEN") ? t.green : t.yellow;

    setTimer(Math.round(duration / 1000));
    let remaining = duration;
    const tick = setInterval(() => { remaining -= 500; setTimer(Math.ceil(remaining / 1000)); }, 500);

    const timeout = setTimeout(() => {
      clearInterval(tick);
      if (pendingEmg.current) {
        pendingEmg.current = false; setEmergencyQ(false); transition("EMERGENCY"); return;
      }
      if (pendingPed.current) {
        pendingPed.current = false; setPedPending(false); transition("PEDESTRIAN"); return;
      }
      if (fsm === "NS_GREEN")         transition("NS_YELLOW");
      else if (fsm === "NS_YELLOW")   transition("EW_GREEN");
      else if (fsm === "EW_GREEN")    transition("EW_YELLOW");
      else if (fsm === "EW_YELLOW")   transition("NS_GREEN");
      else if (fsm === "PEDESTRIAN")  transition("NS_GREEN");
      else if (fsm === "EMERGENCY")   transition("NS_GREEN");
    }, duration);

    return () => { clearTimeout(timeout); clearInterval(tick); };
  }, [fsm, density, transition]);

  const requestPed = () => {
    if (fsm === "PEDESTRIAN") return;
    pendingPed.current = true; setPedPending(true);
    addLog("EVENT: Pedestrian crossing requested → queued");
  };

  const triggerEmergency = () => {
    if (fsm === "EMERGENCY") return;
    pendingEmg.current = true; setEmergencyQ(true);
    addLog("EVENT: Emergency vehicle override → queued");
  };

  const s = STATES[fsm];
  const densityColor = { low: "#00ff88", medium: "#ffcc00", high: "#ff3333" };

  return (
    <div style={{
      minHeight: "100vh", background: "#0a0a0a",
      fontFamily: "'Courier New', monospace",
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "24px 16px", color: "#e0e0e0",
    }}>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <h1 style={{ fontSize: "clamp(14px, 4vw, 20px)", fontWeight: 700, letterSpacing: 3, color: "#00ff88", margin: 0, textTransform: "uppercase" }}>
          Finite-State Machine
        </h1>
        <h2 style={{ fontSize: "clamp(12px, 3vw, 16px)", fontWeight: 400, letterSpacing: 2, color: "#888", margin: "4px 0 0", textTransform: "uppercase" }}>
          Intelligent Traffic Control System
        </h2>
        <div style={{ fontSize: 9, letterSpacing: 4, color: "#333", marginTop: 6 }}>KARTHIK R SHET · MIT BENGALURU</div>
      </div>

      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", justifyContent: "center", width: "100%", maxWidth: 720 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <TrafficLight color={s.ns} direction="N/S" />
            <Intersection state={fsm} pedActive={fsm === "PEDESTRIAN"} />
            <TrafficLight color={s.ew} direction="E/W" />
          </div>
          <div style={{ background: "#111", border: "1px solid #222", borderRadius: 8, padding: "8px 20px", textAlign: "center", minWidth: 200 }}>
            <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: 2, color: fsm === "EMERGENCY" ? "#ff3333" : fsm === "PEDESTRIAN" ? "#ffcc00" : "#00ff88" }}>
              {s.label}
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, color: "#fff", lineHeight: 1.2 }}>
              {timer}<span style={{ fontSize: 12, color: "#555" }}>s</span>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1, minWidth: 220, maxWidth: 320 }}>
          <div style={{ background: "#111", border: "1px solid #1e1e1e", borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 9, letterSpacing: 3, color: "#555", marginBottom: 10 }}>ADAPTIVE TRAFFIC DENSITY</div>
            <div style={{ display: "flex", gap: 6 }}>
              {["low","medium","high"].map(d => (
                <button key={d} onClick={() => { setDensity(d); addLog(`DENSITY → ${d.toUpperCase()}`); }} style={{
                  flex: 1, padding: "8px 4px", borderRadius: 6, border: "1px solid",
                  borderColor: density === d ? densityColor[d] : "#2a2a2a",
                  background: density === d ? densityColor[d] + "22" : "transparent",
                  color: density === d ? densityColor[d] : "#444",
                  fontSize: 10, fontFamily: "monospace", cursor: "pointer",
                  textTransform: "uppercase", fontWeight: density === d ? 700 : 400,
                }}>{d}</button>
              ))}
            </div>
            <div style={{ marginTop: 8, fontSize: 10, color: "#444" }}>
              GREEN: {TIMING[density].green/1000}s · YELLOW: {TIMING[density].yellow/1000}s
            </div>
          </div>

          <button onClick={triggerEmergency} style={{
            padding: "14px", borderRadius: 10, border: "1px solid",
            borderColor: emergencyQ ? "#ff3333" : "#2a2a2a",
            background: emergencyQ ? "#ff333322" : "#111",
            color: emergencyQ ? "#ff3333" : "#555",
            fontFamily: "monospace", fontSize: 11, cursor: "pointer", textTransform: "uppercase", fontWeight: 700,
          }}>🚑 {emergencyQ ? "OVERRIDE QUEUED…" : "EMERGENCY OVERRIDE"}</button>

          <button onClick={requestPed} style={{
            padding: "14px", borderRadius: 10, border: "1px solid",
            borderColor: pedPending ? "#ffcc00" : "#2a2a2a",
            background: pedPending ? "#ffcc0022" : "#111",
            color: pedPending ? "#ffcc00" : "#555",
            fontFamily: "monospace", fontSize: 11, cursor: "pointer", textTransform: "uppercase", fontWeight: 700,
          }}>🚶 {pedPending ? "CROSSING QUEUED…" : "PEDESTRIAN CROSSING"}</button>

          <div style={{ background: "#080808", border: "1px solid #1a1a1a", borderRadius: 10, padding: 12, minHeight: 140 }}>
            <div style={{ fontSize: 9, letterSpacing: 3, color: "#333", marginBottom: 8 }}>SYSTEM LOG</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 3, overflowY: "auto", maxHeight: 160 }}>
              {log.map((entry, i) => (
                <div key={i} style={{
                  fontSize: 9, color: i === 0 ? "#00ff88" : "#333",
                  borderLeft: i === 0 ? "2px solid #00ff8844" : "2px solid #1a1a1a",
                  paddingLeft: 6, lineHeight: 1.4,
                }}>{entry}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* FSM Diagram */}
      <div style={{ marginTop: 24, background: "#0d0d0d", border: "1px solid #1a1a1a", borderRadius: 10, padding: 14, maxWidth: 720, width: "100%" }}>
        <div style={{ fontSize: 9, letterSpacing: 3, color: "#333", marginBottom: 10 }}>FSM STATE DIAGRAM</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", alignItems: "center" }}>
          {["NS_GREEN","NS_YELLOW","EW_GREEN","EW_YELLOW"].map((st, i, arr) => (
            <span key={st} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{
                padding: "4px 10px", borderRadius: 4,
                background: fsm === st ? "#00ff8822" : "#111",
                border: `1px solid ${fsm === st ? "#00ff88" : "#222"}`,
                color: fsm === st ? "#00ff88" : "#444",
                fontSize: 9, letterSpacing: 1, fontWeight: fsm === st ? 700 : 400,
                transition: "all 0.3s"
              }}>{st.replace("_"," ")}</span>
              {i < arr.length - 1 && <span style={{ color: "#2a2a2a", fontSize: 12 }}>→</span>}
            </span>
          ))}
          <span style={{ color: "#2a2a2a", fontSize: 12 }}>↺</span>
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 10, justifyContent: "center", flexWrap: "wrap" }}>
          {[
            { label: "EMERGENCY OVERRIDE", color: "#ff3333", active: fsm === "EMERGENCY" },
            { label: "PEDESTRIAN CROSSING", color: "#ffcc00", active: fsm === "PEDESTRIAN" },
          ].map(b => (
            <span key={b.label} style={{
              padding: "3px 10px", borderRadius: 4,
              background: b.active ? b.color + "22" : "#111",
              border: `1px solid ${b.active ? b.color : "#222"}`,
              color: b.active ? b.color : "#333",
              fontSize: 9, letterSpacing: 1,
            }}>{b.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}