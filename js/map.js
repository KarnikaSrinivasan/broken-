/**
 * Tile-based Mansion Map for BROKEN DOLL.
 * Legend:
 *  # = Wall
 *  . = Floor (wood)
 *  , = Carpet / Rug
 *  T = Furniture / Obstacle (solid)
 *  D = Locked Door (Study / Nursery)
 *  E = Main Exit Door (locked until Front Door Key)
 */
const TILE_SIZE = 48;

const RAW_MAP = [
  "############################",
  "#......#..........#........#",
  "#.TT...#..,,,,,,..#..TT....#",
  "#......#..,,,,,,..D........#",
  "#......#..........#......T.#",
  "#..T...###D########........#",
  "#.................#..,,,,..#",
  "#.................#..,,,,..#",
  "####..#######..#######..####",
  "#..........#...............#",
  "#.TT.......#...............#",
  "#..........#....,,,,,,.....#",
  "#....,,,,..#....,,,,,,.....#",
  "#....,,,,..........T.......#",
  "#..........#...............#",
  "#..T.......#...............#",
  "#..........#.......TT......#",
  "#####..#####################",
  "#...........#..............#",
  "#############E##############"
];

class GameMap {
  constructor() {
    this.rows = RAW_MAP.length;
    this.cols = RAW_MAP[0].length;
    this.width = this.cols * TILE_SIZE;
    this.height = this.rows * TILE_SIZE;
    this.grid = [];
    this.doors = [];
    this.candles = [];
    this.reset();
  }

  reset() {
    this.grid = RAW_MAP.map(row => row.split(''));
    this.doors = [
      {
        id: 'study_door',
        col: 10,
        row: 5,
        requiredKey: 'rusty_key',
        label: 'Study Door (Needs Rusty Key)',
        unlocked: false
      },
      {
        id: 'nursery_door',
        col: 18,
        row: 3,
        requiredKey: 'silver_key',
        label: 'Nursery Door (Needs Silver Key)',
        unlocked: false
      },
      {
        id: 'exit_door',
        col: 13,
        row: 19,
        requiredKey: 'exit_key',
        label: 'Front Exit (Needs Brass Exit Key)',
        unlocked: false,
        isExit: true
      }
    ];

    this.candles = [
      { x: 13.5 * TILE_SIZE, y: 18 * TILE_SIZE },
      { x: 5.5 * TILE_SIZE, y: 12 * TILE_SIZE },
      { x: 13.5 * TILE_SIZE, y: 2.5 * TILE_SIZE },
      { x: 22.5 * TILE_SIZE, y: 6.5 * TILE_SIZE }
    ];
  }

  getTile(col, row) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return '#';
    return this.grid[row][col];
  }

  isSolidTile(col, row) {
    const t = this.getTile(col, row);
    if (t === '#' || t === 'T') return true;
    if (t === 'D' || t === 'E') {
      const door = this.doors.find(d => d.col === col && d.row === row);
      return door ? !door.unlocked : true;
    }
    return false;
  }

  isSolidCircle(x, y, radius) {
    const left = Math.floor((x - radius) / TILE_SIZE);
    const right = Math.floor((x + radius) / TILE_SIZE);
    const top = Math.floor((y - radius) / TILE_SIZE);
    const bottom = Math.floor((y + radius) / TILE_SIZE);

    for (let r = top; r <= bottom; r++) {
      for (let c = left; c <= right; c++) {
        if (this.isSolidTile(c, r)) return true;
      }
    }
    return false;
  }

  render(ctx, time) {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        const tile = this.grid[r][c];

        // Base floor
        ctx.fillStyle = (r + c) % 2 === 0 ? '#1b161b' : '#171217';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

        // Floorboard lines
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);

        if (tile === ',') {
          ctx.fillStyle = '#331419';
          ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          ctx.strokeStyle = '#522229';
          ctx.strokeRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        } else if (tile === '#') {
          ctx.fillStyle = '#0c090e';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = '#231b26';
          ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 8);
        } else if (tile === 'T') {
          // Wooden furniture
          ctx.fillStyle = '#2c1e16';
          ctx.fillRect(x + 6, y + 6, TILE_SIZE - 12, TILE_SIZE - 12);
          ctx.strokeStyle = '#4a3325';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 6, y + 6, TILE_SIZE - 12, TILE_SIZE - 12);
        } else if (tile === 'D' || tile === 'E') {
          const door = this.doors.find(d => d.col === c && d.row === r);
          if (door && !door.unlocked) {
            ctx.fillStyle = tile === 'E' ? '#5e3c1b' : '#3d241c';
            ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
            ctx.strokeStyle = tile === 'E' ? '#c9a86a' : '#8a5543';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 6, y + 6, TILE_SIZE - 12, TILE_SIZE - 12);
            // Keyhole dot
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(x + TILE_SIZE / 2, y + TILE_SIZE / 2, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Flickering candles
    for (const candle of this.candles) {
      const flicker = Math.sin(time * 0.012 + candle.x) * 1.5;
      ctx.fillStyle = '#d9c7a3';
      ctx.fillRect(candle.x - 3, candle.y - 3, 6, 8);
      ctx.fillStyle = '#ffaa33';
      ctx.beginPath();
      ctx.arc(candle.x, candle.y - 6 + flicker * 0.3, 4 + flicker * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
