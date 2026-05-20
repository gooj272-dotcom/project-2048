export type Direction = "up" | "right" | "down" | "left";

export type Tile = {
  id: string;
  value: number;
  row: number;
  col: number;
  previousRow: number;
  previousCol: number;
  isNew?: boolean;
  isMerged?: boolean;
};

export type Board = Array<Tile | null>;

export type MoveMeta = {
  direction: Direction;
  moved: boolean;
  scoreGained: number;
  spawnedTileId?: string;
};

export type MoveResult = {
  board: Board;
  moved: boolean;
  scoreGained: number;
  meta: MoveMeta;
};

const SIZE = 4;
let tileSequence = 0;

const indexOf = (row: number, col: number) => row * SIZE + col;

const createEmptyBoard = (): Board => Array.from({ length: SIZE * SIZE }, () => null);

const createRandom = (seed?: number) => {
  if (seed === undefined) {
    return Math.random;
  }

  let value = seed % 2147483647;
  if (value <= 0) {
    value += 2147483646;
  }

  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
};

const nextTileId = () => {
  tileSequence += 1;
  return `tile-${Date.now().toString(36)}-${tileSequence.toString(36)}`;
};

const normalizeBoard = (board: Board): Board =>
  board.map((tile) =>
    tile
      ? {
          ...tile,
          previousRow: tile.row,
          previousCol: tile.col,
          isNew: false,
          isMerged: false,
        }
      : null,
  );

const createTile = (value: number, row: number, col: number, isNew = true): Tile => ({
  id: nextTileId(),
  value,
  row,
  col,
  previousRow: row,
  previousCol: col,
  isNew,
});

const emptyCells = (board: Board) =>
  board.reduce<Array<{ row: number; col: number }>>((cells, tile, index) => {
    if (!tile) {
      cells.push({ row: Math.floor(index / SIZE), col: index % SIZE });
    }
    return cells;
  }, []);

const addRandomTile = (board: Board, random: () => number) => {
  const cells = emptyCells(board);
  if (cells.length === 0) {
    return { board, tileId: undefined };
  }

  const cell = cells[Math.floor(random() * cells.length)];
  const value = random() < 0.9 ? 2 : 4;
  const tile = createTile(value, cell.row, cell.col);
  const next = board.slice();
  next[indexOf(cell.row, cell.col)] = tile;

  return { board: next, tileId: tile.id };
};

export const createGame = (seed?: number): Board => {
  const random = createRandom(seed);
  const first = addRandomTile(createEmptyBoard(), random).board;
  return addRandomTile(first, random).board;
};

const positionsFor = (direction: Direction) => {
  const lines: Array<Array<{ row: number; col: number }>> = [];

  for (let line = 0; line < SIZE; line += 1) {
    const positions: Array<{ row: number; col: number }> = [];

    for (let offset = 0; offset < SIZE; offset += 1) {
      if (direction === "left") positions.push({ row: line, col: offset });
      if (direction === "right") positions.push({ row: line, col: SIZE - 1 - offset });
      if (direction === "up") positions.push({ row: offset, col: line });
      if (direction === "down") positions.push({ row: SIZE - 1 - offset, col: line });
    }

    lines.push(positions);
  }

  return lines;
};

const collapseLine = (tiles: Tile[]) => {
  const collapsed: Tile[] = [];
  let scoreGained = 0;

  for (let index = 0; index < tiles.length; index += 1) {
    const current = tiles[index];
    const next = tiles[index + 1];

    if (next && current.value === next.value) {
      collapsed.push({
        ...current,
        value: current.value * 2,
        isMerged: true,
      });
      scoreGained += current.value * 2;
      index += 1;
    } else {
      collapsed.push({ ...current });
    }
  }

  return { collapsed, scoreGained };
};

export const serializeBoard = (board: Board) =>
  board.map((tile) => (tile ? tile.value : 0)).join(",");

export const move = (
  board: Board,
  direction: Direction,
  random: () => number = Math.random,
): MoveResult => {
  const source = normalizeBoard(board);
  const next = createEmptyBoard();
  let totalScore = 0;

  for (const line of positionsFor(direction)) {
    const tiles = line
      .map((position) => source[indexOf(position.row, position.col)])
      .filter((tile): tile is Tile => tile !== null);
    const result = collapseLine(tiles);
    totalScore += result.scoreGained;

    result.collapsed.forEach((tile, offset) => {
      const target = line[offset];
      next[indexOf(target.row, target.col)] = {
        ...tile,
        row: target.row,
        col: target.col,
      };
    });
  }

  const moved = serializeBoard(source) !== serializeBoard(next);
  if (!moved) {
    return {
      board: source,
      moved: false,
      scoreGained: 0,
      meta: { direction, moved: false, scoreGained: 0 },
    };
  }

  const spawned = addRandomTile(next, random);

  return {
    board: spawned.board,
    moved: true,
    scoreGained: totalScore,
    meta: {
      direction,
      moved: true,
      scoreGained: totalScore,
      spawnedTileId: spawned.tileId,
    },
  };
};

export const canMove = (board: Board) => {
  if (emptyCells(board).length > 0) {
    return true;
  }

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const tile = board[indexOf(row, col)];
      const right = col < SIZE - 1 ? board[indexOf(row, col + 1)] : null;
      const down = row < SIZE - 1 ? board[indexOf(row + 1, col)] : null;

      if (tile && ((right && right.value === tile.value) || (down && down.value === tile.value))) {
        return true;
      }
    }
  }

  return false;
};

export const hasWon = (board: Board) => board.some((tile) => tile?.value === 2048);

export const getCells = () =>
  Array.from({ length: SIZE * SIZE }, (_, index) => ({
    row: Math.floor(index / SIZE),
    col: index % SIZE,
  }));

export const boardValues = (board: Board) => board.map((tile) => tile?.value ?? 0);
