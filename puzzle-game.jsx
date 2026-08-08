import { useState, useEffect, useCallback, useRef } from "react";

const SIZE = 4;

const TILE_STYLES = {
  2:    { bg: "#EDE6D8", fg: "#3D3529", glow: "none" },
  4:    { bg: "#E3D6BC", fg: "#3D3529", glow: "none" },
  8:    { bg: "#D4A574", fg: "#2E2417", glow: "none" },
  16:   { bg: "#C88B52", fg: "#FFF8EE", glow: "none" },
  32:   { bg: "#BC7239", fg: "#FFF8EE", glow: "none" },
  64:   { bg: "#A85A2A", fg: "#FFF8EE", glow: "0 0 14px rgba(168,90,42,0.5)" },
  128:  { bg: "#7A9E7E", fg: "#FFF8EE", glow: "0 0 14px rgba(122,158,126,0.55)" },
  256:  { bg: "#5F8B68", fg: "#FFF8EE", glow: "0 0 16px rgba(95,139,104,0.6)" },
  512:  { bg: "#4A7A5C", fg: "#FFF8EE", glow: "0 0 18px rgba(74,122,92,0.65)" },
  1024: { bg: "#3B6B87", fg: "#FFF8EE", glow: "0 0 20px rgba(59,107,135,0.7)" },
  2048: { bg: "#2C4A6E", fg: "#FFD98E", glow: "0 0 26px rgba(255,217,142,0.75)" },
};

function emptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function cloneBoard(b) {
  return b.map((row) => row.slice());
}

function getEmptyCells(b) {
  const cells = [];
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) if (b[r][c] === 0) cells.push([r, c]);
  return cells;
}

function addRandomTile(b) {
  const empties = getEmptyCells(b);
  if (empties.length === 0) return b;
  const [r, c] = empties[Math.floor(Math.random() * empties.length)];
  const nb = cloneBoard(b);
  nb[r][c] = Math.random() < 0.9 ? 2 : 4;
  return nb;
}

function transpose(b) {
  const nb = emptyBoard();
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) nb[c][r] = b[r][c];
  return nb;
}

function reverseRows(b) {
  return b.map((row) => row.slice().reverse());
}

// Slide + merge a single row to the left, return { row, gained, moved }
function slideRowLeft(row) {
  const filtered = row.filter((v) => v !== 0);
  const result = [];
  let gained = 0;
  let i = 0;
  while (i < filtered.length) {
    if (filtered[i] === filtered[i + 1]) {
      const merged = filtered[i] * 2;
      result.push(merged);
      gained += merged;
      i += 2;
    } else {
      result.push(filtered[i]);
      i += 1;
    }
  }
  while (result.length < SIZE) result.push(0);
  const moved = result.some((v, idx) => v !== row[idx]);
  return { row: result, gained, moved };
}

function moveLeft(b) {
  let gained = 0;
  let moved = false;
  const nb = b.map((row) => {
    const res = slideRowLeft(row);
    gained += res.gained;
    if (res.moved) moved = true;
    return res.row;
  });
  return { board: nb, gained, moved };
}

function moveRight(b) {
  const rev = reverseRows(b);
  const { board, gained, moved } = moveLeft(rev);
  return { board: reverseRows(board), gained, moved };
}

function moveUp(b) {
  const t = transpose(b);
  const { board, gained, moved } = moveLeft(t);
  return { board: transpose(board), gained, moved };
}

function moveDown(b) {
  const t = transpose(b);
  const { board, gained, moved } = moveRight(t);
  return { board: transpose(board), gained, moved };
}

function canMove(b) {
  if (getEmptyCells(b).length > 0) return true;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const v = b[r][c];
      if (c < SIZE - 1 && b[r][c + 1] === v) return true;
      if (r < SIZE - 1 && b[r + 1][c] === v) return true;
    }
  }
  return false;
}

function hasWon(b) {
  return b.some((row) => row.some((v) => v >= 2048));
}

export default function PuzzleGame() {
  const [board, setBoard] = useState(() => {
    let b = emptyBoard();
    b = addRandomTile(b);
    b = addRandomTile(b);
    return b;
  });
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing"); // playing | won | over
  const [continued, setContinued] = useState(false);
  const touchStart = useRef(null);
  const [popTiles, setPopTiles] = useState({});

  const applyMove = useCallback(
    (dir) => {
      if (status === "over") return;
      let result;
      if (dir === "left") result = moveLeft(board);
      else if (dir === "right") result = moveRight(board);
      else if (dir === "up") result = moveUp(board);
      else result = moveDown(board);

      if (!result.moved) return;

      let nb = addRandomTile(result.board);
      setBoard(nb);
      setScore((s) => {
        const ns = s + result.gained;
        setBest((b) => Math.max(b, ns));
        return ns;
      });

      if (!continued && hasWon(nb)) {
        setStatus("won");
      } else if (!canMove(nb)) {
        setStatus("over");
      }
    },
    [board, status, continued]
  );

  useEffect(() => {
    const onKey = (e) => {
      const map = {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowUp: "up",
        ArrowDown: "down",
        a: "left",
        d: "right",
        w: "up",
        s: "down",
      };
      if (map[e.key]) {
        e.preventDefault();
        applyMove(map[e.key]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [applyMove]);

  const onTouchStart = (e) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e) => {
    if (!touchStart.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const threshold = 24;
    if (Math.max(absX, absY) > threshold) {
      if (absX > absY) applyMove(dx > 0 ? "right" : "left");
      else applyMove(dy > 0 ? "down" : "up");
    }
    touchStart.current = null;
  };

  const restart = () => {
    let b = emptyBoard();
    b = addRandomTile(b);
    b = addRandomTile(b);
    setBoard(b);
    setScore(0);
    setStatus("playing");
    setContinued(false);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        background:
          "radial-gradient(ellipse at top, #2A2620 0%, #1B1814 60%, #14110D 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        fontFamily:
          "'Iowan Old Style','Palatino Linotype',Georgia,serif",
        color: "#EDE6D8",
        padding: "28px 16px 40px",
        boxSizing: "border-box",
        userSelect: "none",
        touchAction: "none",
      }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <style>{`
        @keyframes tilePop {
          0% { transform: scale(0.5); opacity: 0.4; }
          70% { transform: scale(1.08); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .tile-pop { animation: tilePop 160ms ease-out; }
        @media (prefers-reduced-motion: reduce) {
          .tile-pop { animation: none; }
        }
      `}</style>

      <div style={{ width: "min(420px, 92vw)" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            marginBottom: 18,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11,
                letterSpacing: "0.28em",
                textTransform: "uppercase",
                color: "#A8987C",
                marginBottom: 2,
              }}
            >
              Tablet of Doubling
            </div>
            <div
              style={{
                fontSize: 34,
                fontWeight: 700,
                letterSpacing: "0.02em",
                color: "#F1E7D0",
              }}
            >
              2048
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <ScoreBox label="Score" value={score} />
            <ScoreBox label="Best" value={best} />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <p style={{ margin: 0, fontSize: 13, color: "#A8987C", maxWidth: 240 }}>
            Swipe or use arrow keys. Merge matching stones to reach 2048.
          </p>
          <button
            onClick={restart}
            style={{
              background: "#3D3529",
              color: "#EDE6D8",
              border: "1px solid #55493A",
              borderRadius: 8,
              padding: "8px 14px",
              fontSize: 13,
              fontFamily: "inherit",
              cursor: "pointer",
            }}
          >
            New Game
          </button>
        </div>

        <div
          style={{
            position: "relative",
            background: "#241F18",
            border: "1px solid #4A3F30",
            borderRadius: 14,
            padding: 10,
            boxShadow: "inset 0 2px 10px rgba(0,0,0,0.5)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${SIZE}, 1fr)`,
              gap: 10,
            }}
          >
            {board.map((row, r) =>
              row.map((val, c) => {
                const style = TILE_STYLES[val];
                return (
                  <div
                    key={`${r}-${c}`}
                    style={{
                      aspectRatio: "1 / 1",
                      borderRadius: 8,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: val ? style.bg : "rgba(255,255,255,0.04)",
                      color: val ? style.fg : "transparent",
                      fontWeight: 700,
                      fontSize: val >= 1024 ? 22 : val >= 128 ? 26 : 30,
                      boxShadow: val ? style.glow : "none",
                      transition: "background 120ms ease",
                    }}
                    className={val ? "tile-pop" : ""}
                  >
                    {val || ""}
                  </div>
                );
              })
            )}
          </div>

          {(status === "won" || status === "over") && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(20,17,13,0.86)",
                borderRadius: 14,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                textAlign: "center",
                padding: 20,
              }}
            >
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 700,
                  color: status === "won" ? "#FFD98E" : "#EDE6D8",
                }}
              >
                {status === "won" ? "The tablet is complete" : "No moves remain"}
              </div>
              <div style={{ fontSize: 14, color: "#A8987C" }}>
                Score: {score}
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                {status === "won" && (
                  <button
                    onClick={() => {
                      setContinued(true);
                      setStatus("playing");
                    }}
                    style={{
                      background: "#5F8B68",
                      color: "#FFF8EE",
                      border: "none",
                      borderRadius: 8,
                      padding: "10px 16px",
                      fontSize: 14,
                      fontFamily: "inherit",
                      cursor: "pointer",
                    }}
                  >
                    Keep going
                  </button>
                )}
                <button
                  onClick={restart}
                  style={{
                    background: "#3D3529",
                    color: "#EDE6D8",
                    border: "1px solid #55493A",
                    borderRadius: 8,
                    padding: "10px 16px",
                    fontSize: 14,
                    fontFamily: "inherit",
                    cursor: "pointer",
                  }}
                >
                  Restart
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ScoreBox({ label, value }) {
  return (
    <div
      style={{
        background: "#241F18",
        border: "1px solid #4A3F30",
        borderRadius: 8,
        padding: "6px 12px",
        minWidth: 64,
        textAlign: "center",
      }}
    >
      <div
        style={{
          fontSize: 10,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: "#A8987C",
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, color: "#F1E7D0" }}>
        {value}
      </div>
    </div>
  );
}
