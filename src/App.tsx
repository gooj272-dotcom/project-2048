import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gauge,
  Orbit,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, TouchEvent } from "react";
import {
  type Board,
  type Direction,
  type MoveMeta,
  type Tile,
  canMove,
  createGame,
  getCells,
  hasWon,
  move,
} from "./game";

type Status = "playing" | "won" | "lost";

type Snapshot = {
  board: Board;
  score: number;
  status: Status;
  hasWonOnce: boolean;
};

type GameState = Snapshot & {
  bestScore: number;
  previousState: Snapshot | null;
  lastMoveMeta: MoveMeta | null;
};

const BEST_SCORE_KEY = "cyberglass-2048-best";

const readBestScore = () => {
  const raw = window.localStorage.getItem(BEST_SCORE_KEY);
  const parsed = raw ? Number.parseInt(raw, 10) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
};

const createInitialState = (): GameState => ({
  board: createGame(),
  score: 0,
  bestScore: readBestScore(),
  previousState: null,
  status: "playing",
  hasWonOnce: false,
  lastMoveMeta: null,
});

const keyToDirection = (key: string): Direction | null => {
  const normalized = key.toLowerCase();
  if (normalized === "arrowup" || normalized === "w") return "up";
  if (normalized === "arrowright" || normalized === "d") return "right";
  if (normalized === "arrowdown" || normalized === "s") return "down";
  if (normalized === "arrowleft" || normalized === "a") return "left";
  return null;
};

const directionIcons = {
  up: ArrowUp,
  right: ArrowRight,
  down: ArrowDown,
  left: ArrowLeft,
};

const tileTone = (value: number) => `tile tile-${Math.min(value, 4096)}`;

function App() {
  const [game, setGame] = useState<GameState>(() => createInitialState());
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const cells = useMemo(() => getCells(), []);
  const activeTiles = game.board.filter((tile): tile is Tile => tile !== null);

  const commitMove = useCallback((direction: Direction) => {
    setGame((current) => {
      if (current.status !== "playing") {
        return current;
      }

      const result = move(current.board, direction);
      if (!result.moved) {
        return {
          ...current,
          lastMoveMeta: result.meta,
        };
      }

      const nextScore = current.score + result.scoreGained;
      const nextBest = Math.max(current.bestScore, nextScore);
      const wonNow = !current.hasWonOnce && hasWon(result.board);
      const lostNow = !wonNow && !canMove(result.board);
      const nextStatus: Status = wonNow ? "won" : lostNow ? "lost" : "playing";

      window.localStorage.setItem(BEST_SCORE_KEY, String(nextBest));

      return {
        board: result.board,
        score: nextScore,
        bestScore: nextBest,
        previousState: {
          board: current.board,
          score: current.score,
          status: current.status,
          hasWonOnce: current.hasWonOnce,
        },
        status: nextStatus,
        hasWonOnce: current.hasWonOnce || wonNow,
        lastMoveMeta: result.meta,
      };
    });
  }, []);

  const startNewGame = useCallback(() => {
    setGame((current) => ({
      board: createGame(),
      score: 0,
      bestScore: current.bestScore,
      previousState: null,
      status: "playing",
      hasWonOnce: false,
      lastMoveMeta: null,
    }));
  }, []);

  const undo = useCallback(() => {
    setGame((current) => {
      if (!current.previousState) {
        return current;
      }

      return {
        ...current,
        ...current.previousState,
        previousState: null,
        lastMoveMeta: null,
      };
    });
  }, []);

  const continueGame = useCallback(() => {
    setGame((current) => ({
      ...current,
      status: "playing",
      hasWonOnce: true,
    }));
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const direction = keyToDirection(event.key);
      if (!direction) {
        return;
      }

      event.preventDefault();
      commitMove(direction);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commitMove]);

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.changedTouches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    if (!start) {
      return;
    }

    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const distance = Math.max(Math.abs(dx), Math.abs(dy));
    touchStart.current = null;

    if (distance < 34) {
      return;
    }

    commitMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  };

  const statusCopy =
    game.status === "won"
      ? {
          kicker: "SYNC COMPLETE",
          title: "2048 核心已点亮",
          body: "能量矩阵进入超导状态。继续冲更高分，或者重启一局重新编排。",
          action: "继续游戏",
        }
      : {
          kicker: "GRID LOCKED",
          title: "矩阵无路可走",
          body: "所有通道都被数字占满了。刷新算法，从第一枚能量块重新开始。",
          action: "再来一局",
        };

  return (
    <main className="app-shell">
      <div className="ambient ambient-a" />
      <div className="ambient ambient-b" />
      <div className="scanlines" />

      <section className="game-layout" aria-label="2048 cyberglass game">
        <header className="hero-panel">
          <div>
            <p className="eyebrow">Neon Merge Protocol</p>
            <h1>2048</h1>
            <p className="subtitle">滑动数字晶体，让相同频率合并成更高能级。</p>
          </div>
          <div className="orbital-mark" aria-hidden="true">
            <Orbit size={34} />
          </div>
        </header>

        <section className="board-stage">
          <div
            className="board"
            data-testid="game-board"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            role="application"
            aria-label="2048 board"
          >
            <div className="cell-grid" aria-hidden="true">
              {cells.map((cell) => (
                <span className="cell" key={`${cell.row}-${cell.col}`} />
              ))}
            </div>

            <div className="tile-layer">
              {activeTiles.map((tile) => (
                <div
                  className={`${tileTone(tile.value)}${tile.isNew ? " tile-new" : ""}${
                    tile.isMerged ? " tile-merged" : ""
                  }`}
                  key={tile.id}
                  style={
                    {
                      "--row": tile.row,
                      "--col": tile.col,
                    } as CSSProperties
                  }
                  aria-label={`${tile.value}`}
                >
                  <span>{tile.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="direction-dock" aria-hidden="true">
            {(["up", "left", "down", "right"] as Direction[]).map((direction) => {
              const Icon = directionIcons[direction];
              const isActive = game.lastMoveMeta?.direction === direction && game.lastMoveMeta.moved;
              return (
                <span className={isActive ? "dock-key active" : "dock-key"} key={direction}>
                  <Icon size={18} />
                </span>
              );
            })}
          </div>
        </section>

        <aside className="control-panel">
          <div className="score-grid">
            <div className="metric">
              <span>Score</span>
              <strong>{game.score}</strong>
            </div>
            <div className="metric hot">
              <span>Best</span>
              <strong>{game.bestScore}</strong>
            </div>
          </div>

          <div className="command-row">
            <button className="command primary" onClick={startNewGame} type="button">
              <Sparkles size={18} />
              新局
            </button>
            <button className="command" disabled={!game.previousState} onClick={undo} type="button">
              <RotateCcw size={18} />
              撤销
            </button>
          </div>

          <div className="status-card">
            <div className="status-header">
              <Gauge size={18} />
              <span>Signal</span>
            </div>
            <strong>{game.lastMoveMeta?.scoreGained ? `+${game.lastMoveMeta.scoreGained}` : "Awaiting input"}</strong>
            <p>方向键、WASD 或触控滑动均可驱动矩阵。</p>
          </div>

          <div className="legend">
            <span>
              <Zap size={16} />
              合并脉冲
            </span>
            <span>
              <Trophy size={16} />
              2048 点火
            </span>
          </div>
        </aside>
      </section>

      {game.status !== "playing" ? (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="result-title">
          <div className="result-modal">
            <p>{statusCopy.kicker}</p>
            <h2 id="result-title">{statusCopy.title}</h2>
            <span>{statusCopy.body}</span>
            <div className="modal-actions">
              {game.status === "won" ? (
                <button className="command" onClick={continueGame} type="button">
                  <Zap size={18} />
                  {statusCopy.action}
                </button>
              ) : null}
              <button className="command primary" onClick={startNewGame} type="button">
                <Sparkles size={18} />
                新局
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

export default App;
