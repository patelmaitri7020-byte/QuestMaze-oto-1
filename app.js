// --- UTILS & RNG ---
class Random {
    constructor(seed) { this.seed = seed || Date.now(); }
    next() {
        let t = this.seed += 0x6D2B79F5;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(min, max) { return Math.floor(this.next() * (max - min)) + min; }
}

// --- MASK GENERATOR ---
const MaskFactory = {
    cache: new Map(),
    generate(id, char, cols, rows, type = 'text') {
        const key = `${id}_${cols}x${rows}`;
        if (this.cache.has(key)) return this.cache.get(key);

        const cvs = document.createElement('canvas');
        cvs.width = cols; cvs.height = rows;
        const ctx = cvs.getContext('2d', { willReadFrequently: true });

        ctx.clearRect(0, 0, cols, rows);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

        // Font size slightly smaller to leave a safe margin for start/end arrows
        const fontSize = Math.floor(rows * (type === 'emoji' ? 0.9 : 0.85));
        ctx.font = `bold ${fontSize}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;

        ctx.fillText(char, cols / 2, rows / 2 + (type === 'text' ? rows * 0.05 : 0));

        const data = ctx.getImageData(0, 0, cols, rows).data;
        const mask = [];
        for (let y = 0; y < rows; y++) {
            const row = [];
            for (let x = 0; x < cols; x++) {
                // If the pixel is not transparent, it's part of the shape
                const a = data[(y * cols + x) * 4 + 3];
                row.push(a > 20 ? 1 : 0);
            }
            mask.push(row);
        }
        this.cache.set(key, mask);
        return mask;
    }
};

const NUMBER_MASKS = {
    '0': [[1, 1, 1, 1, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 1, 1, 1, 1]],
    '1': [[0, 0, 1, 0, 0], [0, 1, 1, 0, 0], [0, 0, 1, 0, 0], [0, 0, 1, 0, 0], [0, 0, 1, 0, 0], [0, 0, 1, 0, 0], [0, 1, 1, 1, 0]],
    '2': [[1, 1, 1, 1, 1], [0, 0, 0, 0, 1], [0, 0, 0, 0, 1], [1, 1, 1, 1, 1], [1, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 1, 1, 1, 1]],
    '3': [[1, 1, 1, 1, 1], [0, 0, 0, 0, 1], [0, 0, 0, 0, 1], [1, 1, 1, 1, 1], [0, 0, 0, 0, 1], [0, 0, 0, 0, 1], [1, 1, 1, 1, 1]],
    '4': [[1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 1, 1, 1, 1], [0, 0, 0, 1, 0], [0, 0, 0, 1, 0], [0, 0, 0, 1, 0]],
    '5': [[1, 1, 1, 1, 1], [1, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 1, 1, 1, 1], [0, 0, 0, 0, 1], [0, 0, 0, 0, 1], [1, 1, 1, 1, 1]],
    '6': [[1, 1, 1, 1, 1], [1, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 1, 1, 1, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 1, 1, 1, 1]],
    '7': [[1, 1, 1, 1, 1], [0, 0, 0, 0, 1], [0, 0, 0, 1, 0], [0, 0, 1, 0, 0], [0, 0, 1, 0, 0], [0, 0, 1, 0, 0], [0, 0, 1, 0, 0]],
    '8': [[1, 1, 1, 1, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 1, 1, 1, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 1, 1, 1, 1]],
    '9': [[1, 1, 1, 1, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 1, 1, 1, 1], [0, 0, 0, 0, 1], [0, 0, 0, 0, 1], [1, 1, 1, 1, 1]]
};

// --- MAZE ENGINE ---
class MazeGenerator {
    constructor(difficulty, type, subType, seed, index = 0) {
        this.difficulty = parseInt(difficulty);
        this.type = type || 'square';
        this.subType = subType;
        this.rng = new Random(seed);
        this.grid = [];
        this.solutionPath = [];
        this.waypoints = [];
        this.index = index;

        // Settings (Higher version -> more corridors)
        this.cols = [0, 15, 25, 40, 60][this.difficulty] || 15;
        // Increase resolution for objects/alphabet to make shapes recognizable
        if (this.type === 'object' || this.type === 'alphabet') {
            this.cols = Math.max(this.cols, 22);
        }
        this.rows = this.cols;
        this.waypointCount = [0, 1, 2, 3, 5][this.difficulty] || 1;

        this.initGrid();
    }

    initGrid() {
        let mask = null;
        if (this.type === 'number') {
            mask = NUMBER_MASKS[(this.index + 1) % 10];
        } else if (this.type === 'alphabet') {
            const char = this.subType || String.fromCharCode(65 + (this.index % 26));
            mask = MaskFactory.generate('alpha_' + char, char, this.cols, this.rows, 'text');
        } else if (this.type === 'object') {
            const char = this.subType || '🦆';
            mask = MaskFactory.generate('obj_' + char, char, this.cols, this.rows, 'emoji');
        }

        for (let y = 0; y < this.rows; y++) {
            let row = [];
            for (let x = 0; x < this.cols; x++) {
                let cell = { x, y, walls: { N: true, S: true, E: true, W: true }, visited: false, active: true };

                if (mask) {
                    if (this.type === 'number') {
                        let mx = Math.floor((x / this.cols) * 5);
                        let my = Math.floor((y / this.rows) * 7);
                        if (!mask[my] || !mask[my][mx]) cell.active = false;
                    } else {
                        if (!mask[y] || !mask[y][x]) cell.active = false;
                    }
                    if (!cell.active) cell.visited = true;
                }
                row.push(cell);
            }
            this.grid.push(row);
        }
    }

    getCell(x, y) {
        if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) return null;
        let cell = this.grid[y][x];
        return cell.active ? cell : null;
    }

    getNeighbors(cell) {
        let res = [];
        const dirs = [{ dx: 0, dy: -1, w: 'N', o: 'S' }, { dx: 0, dy: 1, w: 'S', o: 'N' }, { dx: 1, dy: 0, w: 'E', o: 'W' }, { dx: -1, dy: 0, w: 'W', o: 'E' }];
        for (let d of dirs) {
            let n = this.getCell(cell.x + d.dx, cell.y + d.dy);
            if (n) res.push({ node: n, wall: d.w, opp: d.o });
        }
        return res;
    }

    generate() {
        let activeCells = this.grid.flat().filter(c => c.active);
        if (activeCells.length === 0) return;

        // Choose start (Top-most) and end (Bottom-most)
        let sorted = [...activeCells].sort((a, b) => (a.y - b.y) || (a.x - b.x));
        let start = sorted[0];
        let end = sorted[sorted.length - 1];

        // Pick waypoints
        for (let i = 0; i < this.waypointCount; i++) {
            let wp = activeCells[this.rng.range(0, activeCells.length)];
            if (wp !== start && wp !== end) this.waypoints.push(wp);
        }

        let targets = [start, ...this.waypoints, end];
        let fullPath = [];
        start.visited = true;

        for (let i = 0; i < targets.length - 1; i++) {
            let segment = this.carvePath(targets[i], targets[i + 1]);
            if (segment) fullPath = fullPath.concat(segment);
        }

        this.solutionPath = [...new Set(fullPath)];
        this.fillRest();

        // Entrance/Exit
        start.walls.N = false;
        end.walls.S = false;
    }

    carvePath(start, target) {
        let stack = [start];
        while (stack.length > 0) {
            let curr = stack[stack.length - 1];
            if (curr === target) return [...stack];
            let neighbors = this.getNeighbors(curr).filter(n => !n.node.visited);
            if (neighbors.length > 0) {
                neighbors.sort((a, b) => {
                    let d1 = Math.abs(a.node.x - target.x) + Math.abs(a.node.y - target.y);
                    let d2 = Math.abs(b.node.x - target.x) + Math.abs(b.node.y - target.y);
                    return (d1 - d2) + this.rng.range(-3, 3);
                });
                let next = neighbors[0];
                curr.walls[next.wall] = false;
                next.node.walls[next.opp] = false;
                next.node.visited = true;
                stack.push(next.node);
            } else {
                stack.pop();
            }
        }
        return null;
    }

    fillRest() {
        while (true) {
            let candidates = this.grid.flat().filter(c => c.active && c.visited);
            let targetNode = null;
            for (let c of candidates) {
                if (this.getNeighbors(c).some(n => !n.node.visited)) { targetNode = c; break; }
            }
            if (!targetNode) break;

            let rbtStack = [targetNode];
            while (rbtStack.length > 0) {
                let curr = rbtStack[rbtStack.length - 1];
                let neighbors = this.getNeighbors(curr).filter(n => !n.node.visited);
                if (neighbors.length > 0) {
                    let next = neighbors[this.rng.range(0, neighbors.length)];
                    curr.walls[next.wall] = false;
                    next.node.walls[next.opp] = false;
                    next.node.visited = true;
                    rbtStack.push(next.node);
                } else {
                    rbtStack.pop();
                }
            }
        }
    }
}

// --- THEME ---
const ThemeManager = {
    image: null,
    loadImage(f) {
        return new Promise(r => {
            const rd = new FileReader();
            rd.onload = (e) => { const i = new Image(); i.onload = () => { this.image = i; r(i); }; i.src = e.target.result; };
            rd.readAsDataURL(f);
        });
    },
    getImageRect(w, h, config, resScale = 1) {
        if (!this.image) return null;
        const s = (config.scale / 100) * resScale, iw = this.image.width * s, ih = this.image.height * s, pad = 20 * resScale;
        let x = 0, y = 0;
        switch (config.imagePos) {
            case 'TL': x = pad; y = pad; break;
            case 'TR': x = w - iw - pad; y = pad; break;
            case 'BL': x = pad; y = h - ih - pad; break;
            case 'BR': x = w - iw - pad; y = h - ih - pad; break;
        }
        return { x: x + parseInt(config.offsetX) * resScale, y: y + parseInt(config.offsetY) * resScale, w: iw, h: ih };
    }
};

// --- RENDERER ---
class CanvasRenderer {
    draw(cvs, maze, config, isExport = false) {
        const ctx = cvs.getContext('2d'), w = isExport ? 2480 : cvs.width, h = isExport ? 3508 : cvs.height;
        ctx.fillStyle = config.bgColor || '#ffffff'; ctx.fillRect(0, 0, w, h);

        const margin = w * 0.1, dw = w - margin * 2, dh = h - margin * 2, th = dh * 0.12;
        let ys = parseInt(config.mazeOffsetY || 0) * (w / 800);
        const mazeY = margin + th + dh * 0.05 + ys;
        const mf = (config.mazeScale || 85) / 100, mh = dh * 0.75 * mf;

        if (ThemeManager.image) {
            const r = ThemeManager.getImageRect(w, h, config, w / 800);
            if (r) ctx.drawImage(ThemeManager.image, r.x, r.y, r.w, r.h);
        }

        ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center'; ctx.font = `bold ${Math.floor(w * 0.05)}px 'Outfit', sans-serif`;
        let text = (config.titleTemplate || "").replace(/\[n\]/gi, config.index + 1);

        const subLabel = maze.type === 'number' ? 'Number ' + ((config.index + 1) % 10) : (maze.subType || '');
        text = text.replace(/\[Animal\]/gi, subLabel || 'Hero');
        ctx.fillText(text, w / 2, margin + th / 2);

        this.renderMaze(ctx, maze, margin, mazeY, dw, mh, config.showSolution);

        ctx.fillStyle = '#64748b'; ctx.textAlign = 'center'; ctx.font = `normal ${Math.floor(w * 0.02)}px 'Inter', sans-serif`;
        ctx.fillText(config.authorText, w / 2, h - margin / 2);
    }

    renderMaze(ctx, maze, mx, my, mw, mh, showSolution) {
        const cs = Math.min(mw / maze.cols, mh / maze.rows);
        const ox = mx + (mw - cs * maze.cols) / 2;
        const oy = my + (mh - cs * maze.rows) / 2;
        ctx.save();
        ctx.translate(ox, oy);

        // Find visible start/end
        let active = maze.grid.flat().filter(c => c.active).sort((a, b) => (a.y - b.y) || (a.x - b.x));
        let startCell = active[0], endCell = active[active.length - 1];

        // 1. Draw Inner Walls (Thinner)
        ctx.lineWidth = Math.max(1, cs * 0.1);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0f172a';
        ctx.beginPath();
        for (let r = 0; r < maze.rows; r++) {
            for (let c = 0; c < maze.cols; c++) {
                let cell = maze.grid[r][c];
                if (!cell.active) continue;
                let x = c * cs, y = r * cs;
                // Only draw internal walls here (where there is a neighbor)
                if (cell.walls.N && maze.getCell(c, r - 1)) { ctx.moveTo(x, y); ctx.lineTo(x + cs, y); }
                if (cell.walls.W && maze.getCell(c - 1, r)) { ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
                if (cell.walls.S && maze.getCell(c, r + 1)) { ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y + cs); }
                if (cell.walls.E && maze.getCell(c + 1, r)) { ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs); }
            }
        }
        ctx.stroke();

        // 2. Draw Bold Shape Boundary
        ctx.lineWidth = Math.max(2.5, cs * 0.28);
        ctx.beginPath();
        for (let r = 0; r < maze.rows; r++) {
            for (let c = 0; c < maze.cols; c++) {
                let cell = maze.grid[r][c];
                if (!cell.active) continue;
                let x = c * cs, y = r * cs;

                // Draw boundaries where there's no neighbor
                if (!maze.getCell(c, r - 1) && cell !== startCell) { ctx.moveTo(x, y); ctx.lineTo(x + cs, y); }
                if (!maze.getCell(c - 1, r)) { ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
                if (!maze.getCell(c, r + 1) && cell !== endCell) { ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y + cs); }
                if (!maze.getCell(c + 1, r)) { ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs); }
            }
        }
        ctx.stroke();

        // 3. Draw Start/End Arrows (Reference style)
        if (startCell) {
            const sx = startCell.x * cs + cs / 2, sy = startCell.y * cs;
            this.drawArrow(ctx, sx, sy - cs * 0.8, sx, sy - cs * 0.1, cs * 0.4);
        }
        if (endCell) {
            const ex = endCell.x * cs + cs / 2, ey = endCell.y * cs + cs;
            this.drawArrow(ctx, ex, ey + cs * 0.1, ex, ey + cs * 0.8, cs * 0.4);
        }

        for (let wp of maze.waypoints) {
            this.drawStar(ctx, wp.x * cs + cs / 2, wp.y * cs + cs / 2, 5, cs * 0.35, cs * 0.15);
        }

        if (showSolution && maze.solutionPath.length > 0) {
            ctx.strokeStyle = '#f43f5e'; ctx.globalAlpha = 0.5; ctx.lineWidth = cs * 0.4;
            ctx.beginPath();
            ctx.moveTo(maze.solutionPath[0].x * cs + cs / 2, maze.solutionPath[0].y * cs + cs / 2);
            for (let p of maze.solutionPath) ctx.lineTo(p.x * cs + cs / 2, p.y * cs + cs / 2);
            ctx.stroke();
        }
        ctx.restore();
    }

    drawArrow(ctx, x1, y1, x2, y2, size) {
        const headlen = size;
        const angle = Math.atan2(y2 - y1, x2 - x1);
        ctx.save();
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = size * 0.4; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
        ctx.lineTo(x2 - headlen * Math.cos(angle - Math.PI / 6), y2 - headlen * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - headlen * Math.cos(angle + Math.PI / 6), y2 - headlen * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
        ctx.restore();
    }

    drawStar(ctx, cx, cy, sp, or, ir) {
        let r = Math.PI / 2 * 3, s = Math.PI / sp; ctx.beginPath();
        for (let i = 0; i < sp; i++) {
            ctx.lineTo(cx + Math.cos(r) * or, cy + Math.sin(r) * or); r += s;
            ctx.lineTo(cx + Math.cos(r) * ir, cy + Math.sin(r) * ir); r += s;
        }
        ctx.closePath(); ctx.fillStyle = '#334155'; ctx.fill();
    }
}

// --- APP ---
const SUB_TYPES = {
    alphabet: "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""),
    object: ["🦆 Duck", "🐻 Bear", "🐘 Elephant", "🦋 Butterfly", "🐢 Turtle", "🐱 Cat", "🧠 Brain", "🚚 Truck", "🐬 Dolphin", "🐟 Fish", "🦖 Dino", "🚀 Rocket", "🏠 House", "🍦 Ice Cream", "🦁 Lion", "🦉 Owl"]
};

class QuestMazeApp {
    constructor() {
        this.mazes = []; this.currentIndex = 0; this.renderer = new CanvasRenderer();
        this.config = { difficulty: 1, type: 'square', subType: '', bgColor: '#ffffff', pageCount: 20, imagePos: 'BR', offsetX: 0, offsetY: 0, scale: 100, mazeScale: 85, mazeOffsetY: 0, titleTemplate: "Quest #[n]: Help the [Animal]", authorText: "© 2026 Puzzle Master", showSolution: false };
        this.initDom(); this.initListeners(); this.generate(); this.render();
    }
    initDom() {
        const id = (s) => document.getElementById(s);
        this.cvs = id('editorCanvas'); this.thumbs = id('thumbnailsContainer');
        this.typeSel = id('mazeTypeSelect'); this.subTypeSel = id('mazeSubTypeSelect'); this.subTypeGroup = id('subTypeGroup');
        this.diffSel = id('difficultySelect'); this.pageInput = id('pageCount'); this.bgColorInput = id('bgColor');
        this.imgUp = id('imageUpload'); this.ox = id('offsetX'); this.oy = id('offsetY');
        this.sc = id('scale'); this.msc = id('mazeScale'); this.moy = id('mazeOffsetY');
        this.tt = id('titleTemplate'); this.at = id('authorText');
        this.sh = id('checkShowSolution'); this.snap = document.querySelectorAll('.snap-btn');
        this.cvs.width = 800; this.cvs.height = 1131;
    }
    initListeners() {
        const up = (p, v) => { this.config[p] = v; this.render(); };
        this.typeSel.onchange = (e) => {
            this.config.type = e.target.value;
            this.updateSubTypeUI();
            this.generate(); this.render();
        };
        this.subTypeSel.onchange = (e) => {
            this.config.subType = e.target.value;
            this.generate(); this.render();
        };
        this.diffSel.onchange = (e) => { this.config.difficulty = parseInt(e.target.value); this.generate(); this.render(); };
        this.pageInput.onchange = (e) => { this.config.pageCount = parseInt(e.target.value); this.generate(); this.render(); };
        this.bgColorInput.oninput = (e) => up('bgColor', e.target.value);

        this.imgUp.onchange = async (e) => { if (e.target.files[0]) { await ThemeManager.loadImage(e.target.files[0]); this.render(); } };
        this.ox.oninput = (e) => up('offsetX', e.target.value); this.oy.oninput = (e) => up('offsetY', e.target.value);
        this.sc.oninput = (e) => up('scale', e.target.value); this.msc.oninput = (e) => up('mazeScale', e.target.value);
        this.moy.oninput = (e) => up('mazeOffsetY', e.target.value); this.tt.oninput = (e) => up('titleTemplate', e.target.value);
        this.at.oninput = (e) => up('authorText', e.target.value); this.sh.onchange = (e) => up('showSolution', e.target.checked);
        this.snap.forEach(b => b.onclick = () => { this.snap.forEach(x => x.classList.remove('active')); b.classList.add('active'); this.config.imagePos = b.dataset.pos; this.render(); });
        document.getElementById('btnShuffle').onclick = () => { this.generate(); this.render(); };
        document.getElementById('btnExport').onclick = () => this.export();
    }
    updateSubTypeUI() {
        const options = SUB_TYPES[this.config.type];
        if (options) {
            this.subTypeGroup.style.display = 'block';
            this.subTypeSel.innerHTML = options.map(o => {
                const val = o.includes(" ") ? o.split(" ")[0] : o;
                return `<option value="${val}">${o}</option>`;
            }).join("");
            this.config.subType = this.subTypeSel.value;
        } else {
            this.subTypeGroup.style.display = 'none';
            this.config.subType = '';
        }
    }
    generate() {
        this.mazes = [];
        const count = this.config.pageCount || 20;
        for (let i = 0; i < count; i++) {
            const m = new MazeGenerator(this.config.difficulty, this.config.type, this.config.subType, Math.random() * 1e9, i);
            m.generate(); this.mazes.push(m);
        }
        this.thumbs.innerHTML = '';
        // Limit thumbnails to 50 for performance
        this.mazes.slice(0, 50).forEach((m, i) => {
            const d = document.createElement('div'); d.className = `thumbnail ${i === this.currentIndex ? 'active' : ''}`;
            const c = document.createElement('canvas'); c.width = 100; c.height = 141; d.appendChild(c);
            d.onclick = () => { this.currentIndex = i; this.thumbs.querySelectorAll('.thumbnail').forEach(t => t.classList.remove('active')); d.classList.add('active'); this.renderWorkspace(); };
            this.thumbs.appendChild(d); this.renderer.draw(c, m, { ...this.config, index: i });
        });
    }
    renderWorkspace() { this.renderer.draw(this.cvs, this.mazes[this.currentIndex], { ...this.config, index: this.currentIndex }); }
    render() {
        this.renderWorkspace();
        const ts = this.thumbs.querySelectorAll('canvas');
        this.mazes.slice(0, ts.length).forEach((m, i) => { if (ts[i]) this.renderer.draw(ts[i], m, { ...this.config, index: i }); });
    }
    async export() {
        const { jsPDF } = window.jspdf; const pdf = new jsPDF('p', 'mm', 'a4'); const c = document.createElement('canvas'); c.width = 2480; c.height = 3508;
        const count = this.mazes.length;
        // Puzzles
        for (let i = 0; i < count; i++) {
            if (i > 0) pdf.addPage();
            this.renderer.draw(c, this.mazes[i], { ...this.config, index: i, showSolution: false }, true);
            pdf.addImage(c.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, 210, 297);
        }
        // Solutions
        for (let i = 0; i < count; i++) {
            pdf.addPage();
            this.renderer.draw(c, this.mazes[i], { ...this.config, index: i, showSolution: true }, true);
            pdf.addImage(c.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, 210, 297);
        }
        pdf.save(`QuestMaze_Master_v2_${Date.now()}.pdf`);
    }
}
window.onload = () => new QuestMazeApp();
