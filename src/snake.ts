/**
 * A snake that plays by itself on a grid over the whole panel. It turns by a
 * heuristic: of the moves that don't crash, those that leave it room to live
 * (a flood fill at least as big as its body), and of those the one nearest to
 * the food, with a little chance thrown in. Good enough to grow long, rarely
 * good enough to fill the board: when it does, it has won. Pure: no drawing.
 */

/** Right, down, left, up. */
const DX = [1, 0, -1, 0] as const;
const DY = [0, 1, 0, -1] as const;

export interface Game {
  cols: number;
  rows: number;
  /** Cell indices, head first. */
  body: number[];
  /** 1 where the body is. */
  taken: Uint8Array;
  /** 0–3, see DX/DY. */
  dir: number;
  /** Cell of the food, -1 once the board is full. */
  food: number;
  /** How it ended, or 'playing'. */
  state: 'playing' | 'won' | 'lost';
  /** The longest snake so far on this board. */
  best: number;
  /** Steps since it last ate: past a board's worth it gets reckless (see chooseMove). */
  hungry: number;
  rand: () => number;
}

/** mulberry32: small, fast, good enough for turns and food. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A new game: three cells in the middle heading right, and a food. */
export function newGame(cols: number, rows: number, seed: number, best = 0): Game {
  const y = Math.floor(rows / 2);
  const x = Math.floor(cols / 2);
  const body = [y * cols + x, y * cols + x - 1, y * cols + x - 2];
  const taken = new Uint8Array(cols * rows);
  for (const c of body) taken[c] = 1;
  const g: Game = { cols, rows, body, taken, dir: 0, food: -1, state: 'playing', best: Math.max(best, body.length), hungry: 0, rand: rng(seed) };
  placeFood(g);
  return g;
}

/** Food on a free cell; none when the board is full. */
function placeFood(g: Game): void {
  const free = g.taken.length - g.body.length;
  if (free <= 0) {
    g.food = -1;
    return;
  }
  let k = Math.floor(g.rand() * free);
  for (let c = 0; c < g.taken.length; c++) {
    if (g.taken[c]) continue;
    if (k-- === 0) {
      g.food = c;
      return;
    }
  }
}

/** The cell one step from `c` in `dir`, or -1 off the board. */
function next(g: Game, c: number, dir: number): number {
  const x = (c % g.cols) + DX[dir]!;
  const y = Math.floor(c / g.cols) + DY[dir]!;
  return x < 0 || y < 0 || x >= g.cols || y >= g.rows ? -1 : y * g.cols + x;
}

/** How many free cells can be reached from `from` (the tail's cell counted free if it moves away). */
function room(g: Game, from: number, freeTail: number, limit: number): number {
  const seen = new Uint8Array(g.taken.length);
  const stack = [from];
  seen[from] = 1;
  let n = 0;
  while (stack.length && n < limit) {
    const c = stack.pop()!;
    n++;
    for (let d = 0; d < 4; d++) {
      const m = next(g, c, d);
      if (m < 0 || seen[m] || (g.taken[m] && m !== freeTail)) continue;
      seen[m] = 1;
      stack.push(m);
    }
  }
  return n;
}

const distance = (g: Game, a: number, b: number) => Math.abs((a % g.cols) - (b % g.cols)) + Math.abs(Math.floor(a / g.cols) - Math.floor(b / g.cols));

/**
 * After moving to `c`, can the head still reach the tail? Then it can always
 * follow it and never box itself in. A breadth-first search over the body as
 * it would be, the tail's cell being the goal.
 */
function tailInReach(g: Game, c: number, eats: boolean): boolean {
  const body = eats ? [c, ...g.body] : [c, ...g.body.slice(0, -1)];
  if (body.length >= g.taken.length) return true;
  const tail = body[body.length - 1]!;
  const blocked = new Uint8Array(g.taken.length);
  for (let k = 0; k < body.length - 1; k++) blocked[body[k]!] = 1;
  const seen = new Uint8Array(g.taken.length);
  const queue = [c];
  seen[c] = 1;
  for (let q = 0; q < queue.length; q++) {
    const at = queue[q]!;
    for (let d = 0; d < 4; d++) {
      const m = next(g, at, d);
      if (m < 0 || seen[m]) continue;
      if (m === tail && (at !== c || body.length > 2)) return true;
      if (blocked[m]) continue;
      seen[m] = 1;
      queue.push(m);
    }
  }
  return false;
}

/**
 * The heuristic's turn: a direction, or null when every move crashes. Of the
 * moves that don't crash, those after which it can still reach its tail; of
 * those, the nearest to the food (now and then, with chance `whim`, any of
 * them). With none safe that way, the one with most room around. After a
 * board's worth of steps without eating, safety goes: it goes for the food,
 * and may lose. It plays well, not perfectly: it grows long, and fills the
 * board only now and then.
 */
export function chooseMove(g: Game, whim = 0.06): number | null {
  const head = g.body[0]!;
  const tail = g.body[g.body.length - 1]!;
  const options: { dir: number; room: number; dist: number; safe: boolean }[] = [];
  for (const dir of [g.dir, (g.dir + 1) % 4, (g.dir + 3) % 4]) {
    const c = next(g, head, dir);
    if (c < 0) continue;
    const eats = c === g.food;
    const freeTail = eats ? -1 : tail;
    if (g.taken[c] && c !== freeTail) continue;
    options.push({ dir, room: room(g, c, freeTail, g.body.length + 1), dist: g.food < 0 ? 0 : distance(g, c, g.food), safe: tailInReach(g, c, eats) });
  }
  if (!options.length) return null;
  // Too long chasing its own tail (the food out of safe reach): it takes the risk and goes for it.
  const safe = g.hungry > g.taken.length ? options : options.filter((o) => o.safe);
  if (!safe.length) return options.reduce((a, b) => (b.room > a.room ? b : a)).dir;
  if (safe.length > 1 && g.rand() < whim) return safe[Math.floor(g.rand() * safe.length)]!.dir;
  const best = Math.min(...safe.map((o) => o.dist));
  const nearest = safe.filter((o) => o.dist === best);
  // Ties: keep going straight, which draws calmer lines.
  return (nearest.find((o) => o.dir === g.dir) ?? nearest[Math.floor(g.rand() * nearest.length)]!).dir;
}

/** One step: moves, eats, wins or loses. */
export function advance(g: Game): Game['state'] {
  if (g.state !== 'playing') return g.state;
  const dir = chooseMove(g);
  if (dir === null) return (g.state = 'lost');
  g.dir = dir;
  const c = next(g, g.body[0]!, dir);
  g.hungry++;
  if (c === g.food) {
    g.hungry = 0;
    g.body.unshift(c);
    g.taken[c] = 1;
    g.best = Math.max(g.best, g.body.length);
    if (g.body.length === g.taken.length) {
      g.food = -1;
      return (g.state = 'won');
    }
    placeFood(g);
  } else {
    const tail = g.body.pop()!;
    g.taken[tail] = 0;
    g.body.unshift(c);
    g.taken[c] = 1;
  }
  return 'playing';
}

/** The board for a panel: square cells, about `across` on the short side, centred. */
export function snakeBoard(width: number, height: number, across: number): { cols: number; rows: number; cell: number; ox: number; oy: number } {
  const cell = Math.max(4, Math.floor(Math.min(width, height) / across));
  const cols = Math.max(6, Math.floor(width / cell));
  const rows = Math.max(6, Math.floor(height / cell));
  return { cols, rows, cell, ox: Math.floor((width - cols * cell) / 2), oy: Math.floor((height - rows * cell) / 2) };
}
