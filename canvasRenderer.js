export class CanvasRenderer {
    constructor() {
        // A4 ratio for canvas logic
        // 210mm x 297mm approx 0.707
        // Let's us 2480 x 3508 pixels for high res internal rendering (300dpi for A4)
        // But for display we scale down via CSS.
        // Actually, for performance, we might want a smaller working canvas for preview
        // and a large one for export?
        // Or just use one large canvas and CSS scales it. 
        // 300 DPI A4 is big (2480x3508). Might be laggy for live preview.
        // Let's use a "Preview Resolution" (e.g. 800px width) and "Export Resolution"

        this.previewWidth = 800; // pixels
        this.previewHeight = Math.floor(800 * 1.414); // A4 ratio
    }

    draw(canvas, maze, config, themeManager, isExport = false) {
        const ctx = canvas.getContext('2d');
        const width = isExport ? 2480 : this.previewWidth;
        const height = isExport ? 3508 : this.previewHeight;

        // Resize canvas if needed (avoid clearing if same size to reduce flicker?)
        // Actually always resize to strict dimensions
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }

        // Clear
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);

        // Calculate layout
        // Margins: 10%
        const margin = width * 0.1;
        const drawAreaW = width - (margin * 2);
        const drawAreaH = height - (margin * 2);

        // Title Area (Top 15%)
        const titleH = drawAreaH * 0.15;
        const mazeY = margin + titleH;
        let mazeH = drawAreaH * 0.75; // Maze takes 75%
        const footerH = drawAreaH * 0.1;

        // Draw Theme Image (Behind or Over? "Global Theme... specific X/Y/Scale")
        // Usually behind text, but check requirements.
        // "Draw the Unique Maze Lines + Global Image... + Global Title"
        // Let's draw Image first (Background layer usually) or overlay?
        // "Positioning: 4 Snap-Buttons... +- 50px... user can decide"
        // Let's draw image first so lines can go over it if needed? Or image is a decoration around.
        // Usually these are clipart added to corners. 
        // Let's draw Image FIRST.

        if (themeManager && themeManager.image) {
            const imgRect = themeManager.getImageRect(width, height, config);
            if (imgRect) {
                // Scale offsets based on export ratio if exporting
                // (Offsets in UI are pixel based on PREVIEW size usually, or relative?)
                // Requirement: "-50px to +50px".
                // We should scale these pixel values if we are in High Res Export mode.
                const scaleFactor = isExport ? (2480 / 800) : 1;

                // Recalc rect with scaling
                // The getImageRect in ThemeManager might need to be context aware or we scale manually.
                // Let's just manually scale the rect from ThemeManager
                // But ThemeManager needs the container size.
                // If we pass 'width/height', the relative placements (TL/TR) work automatically.
                // The offsets need scaling.

                // Let's trust getImageRect handles the "container size" relative positioning.
                // But the fixed pixel offsets (-50..50) from the slider should probably be scaled 
                // to visually match the preview.

                // Simple hack: adjusting offsets in config before passing? No, that mutates config.
                // Let's just draw.

                ctx.save();
                // Move to position
                // Note: themeManager.getImageRect calculates based on passed W/H.
                // The 'offset' in pixels would be relative to that W/H? 
                // If I slide 50px on screen, I expect 50px visual shift.
                // If I export at 4x resolution, 50px is tiny. 
                // We must scale the OFFSET.

                let exportConfig = { ...config };
                if (isExport) {
                    const ratio = 2480 / 800; // approx 3.1
                    exportConfig.offsetX = config.offsetX * ratio;
                    exportConfig.offsetY = config.offsetY * ratio;
                    // scale relative to canvas size?
                    // Config scale is %. That applies to image size.
                }

                const rect = themeManager.getImageRect(width, height, exportConfig);
                ctx.drawImage(themeManager.image, rect.x, rect.y, rect.w, rect.h);
                ctx.restore();
            }
        }

        // Draw Title
        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        // Responsive font size
        const fontSize = Math.floor(width * 0.05);
        ctx.font = `bold ${fontSize}px sans-serif`;

        // Parse Title Template variables
        let title = config.titleTemplate
            .replace(/\[n\]/gi, (config.index + 1) || '#')
            .replace(/\[Animal\]/gi, 'Hero'); // Placeholder/Default

        ctx.fillText(title, width / 2, margin + (titleH / 2));
        ctx.restore();

        // Draw Maze
        this.renderMazeGrid(ctx, maze, margin, mazeY, drawAreaW, mazeH, config);

        // Draw Solution if requested
        if (config.showSolution && maze.solutionPath) {
            this.renderSolution(ctx, maze, margin, mazeY, drawAreaW, mazeH);
        }

        // Draw Footer
        ctx.save();
        ctx.fillStyle = '#666666';
        ctx.textAlign = 'center';
        ctx.font = `normal ${Math.floor(width * 0.02)}px sans-serif`;
        ctx.fillText(config.authorText, width / 2, height - margin + 15);
        ctx.restore();
    }

    renderMazeGrid(ctx, maze, x, y, w, h, config) {
        // Compute cell size
        const cellSize = Math.min(w / maze.cols, h / maze.rows);

        // Center the maze in the area
        const offsetX = x + (w - (cellSize * maze.cols)) / 2;
        const offsetY = y + (h - (cellSize * maze.rows)) / 2;

        ctx.save();
        ctx.translate(offsetX, offsetY);

        // Line Width based on Difficulty
        // Level 1: Thick, Level 4: Thin
        // Map 1..4 to something relative to cellSize
        // Let's say: 1 -> 8% of cell, 4 -> 3% of cell
        const lwFactor = 0.10 - (maze.difficulty * 0.02);
        ctx.lineWidth = Math.max(1, cellSize * lwFactor);
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#000000';

        ctx.beginPath();

        for (let r = 0; r < maze.rows; r++) {
            for (let c = 0; c < maze.cols; c++) {
                const cell = maze.grid[r][c];
                const cx = c * cellSize;
                const cy = r * cellSize;

                // Draw Walls
                if (cell.walls.N) {
                    ctx.moveTo(cx, cy);
                    ctx.lineTo(cx + cellSize, cy);
                }
                if (cell.walls.W) {
                    ctx.moveTo(cx, cy);
                    ctx.lineTo(cx, cy + cellSize);
                }
                // We typically only need N and W for each cell, plus S/E for the boundary cells.
                // Or just draw N and W for all, and for last Row/Col draw S/E.
                if (cell.walls.S && r === maze.rows - 1) {
                    ctx.moveTo(cx, cy + cellSize);
                    ctx.lineTo(cx + cellSize, cy + cellSize);
                }
                if (cell.walls.E && c === maze.cols - 1) {
                    ctx.moveTo(cx + cellSize, cy);
                    ctx.lineTo(cx + cellSize, cy + cellSize);
                }
            }
        }
        ctx.stroke();

        // Draw Waypoints
        // Simple circle or star
        if (maze.waypoints) {
            ctx.fillStyle = '#f43f5e'; // Accent color for waypoints? Or black for print?
            // "KDP publishing" -> Usually B&W.
            // But user might want color. Let's use Grey/Black for print safety, or simple icons.
            // Let's use a nice Star shape.

            for (let wp of maze.waypoints) {
                const wx = (wp.x * cellSize) + (cellSize / 2);
                const wy = (wp.y * cellSize) + (cellSize / 2);
                const size = cellSize * 0.4;

                this.drawStar(ctx, wx, wy, 5, size, size / 2.2);
            }
        }

        // Draw Start and End indicators
        // Start (0,0) Top
        this.drawText(ctx, "START", 0 + cellSize / 2, 0 - cellSize * 0.5, cellSize * 0.45);

        // End (last, last) Bottom
        this.drawText(ctx, "FINISH", (maze.cols - 1) * cellSize + cellSize / 2, (maze.rows - 1) * cellSize + cellSize * 1.5, cellSize * 0.45);

        ctx.restore();

        // Save metrics for solution rendering
        maze.renderMetrics = { offsetX, offsetY, cellSize };
    }

    renderSolution(ctx, maze, x, y, w, h) {
        if (!maze.renderMetrics) return;

        const { offsetX, offsetY, cellSize } = maze.renderMetrics;

        ctx.save();
        ctx.translate(offsetX, offsetY);

        ctx.strokeStyle = '#f43f5e'; // Match accent
        ctx.lineWidth = cellSize * 0.4; // Thick line
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = 0.6; // Semi-transparent

        ctx.beginPath();
        const path = maze.solutionPath;
        if (path && path.length > 0) {
            const start = path[0];
            ctx.moveTo(start.x * cellSize + cellSize / 2, start.y * cellSize + cellSize / 2);

            for (let i = 1; i < path.length; i++) {
                const p = path[i];
                ctx.lineTo(p.x * cellSize + cellSize / 2, p.y * cellSize + cellSize / 2);
            }
        }
        ctx.stroke();
        ctx.restore();
    }

    drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
        let rot = Math.PI / 2 * 3;
        let x = cx;
        let y = cy;
        let step = Math.PI / spikes;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy - outerRadius);
        for (let i = 0; i < spikes; i++) {
            x = cx + Math.cos(rot) * outerRadius;
            y = cy + Math.sin(rot) * outerRadius;
            ctx.lineTo(x, y);
            rot += step;

            x = cx + Math.cos(rot) * innerRadius;
            y = cy + Math.sin(rot) * innerRadius;
            ctx.lineTo(x, y);
            rot += step;
        }
        ctx.lineTo(cx, cy - outerRadius);
        ctx.closePath();
        ctx.fillStyle = '#333';
        ctx.fill();
        ctx.restore();
    }

    drawText(ctx, text, x, y, size) {
        ctx.font = `bold ${size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#000';
        ctx.fillText(text, x, y);
    }
}
