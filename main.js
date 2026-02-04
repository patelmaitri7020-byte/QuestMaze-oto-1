import { MazeGenerator } from './mazeGenerator.js';
import { ThemeManager } from './themeManager.js';
import { CanvasRenderer } from './canvasRenderer.js';

const BATCH_SIZE = 10;

class QuestMazeApp {
    constructor() {
        this.mazes = [];
        this.currentIndex = 0;
        this.renderer = new CanvasRenderer();

        this.config = {
            difficulty: 1,
            imagePos: 'BR',
            offsetX: 0,
            offsetY: 0,
            scale: 100,
            titleTemplate: "Quest #[n]: Help the [Animal]",
            authorText: "© 2026 Puzzle Master",
            showSolution: false // Toggle for key pages
        };

        this.initDom();
        this.initEventListeners();
        this.generateBatch();
        this.renderAll();
    }

    initDom() {
        this.canvas = document.getElementById('editorCanvas');
        this.thumbnailsContainer = document.getElementById('thumbnailsContainer');
        this.difficultySelect = document.getElementById('difficultySelect');
        this.difficultyInfo = document.getElementById('difficultyInfo');
        this.imageUpload = document.getElementById('imageUpload');
        this.offsetX = document.getElementById('offsetX');
        this.offsetY = document.getElementById('offsetY');
        this.scale = document.getElementById('scale');
        this.titleTemplate = document.getElementById('titleTemplate');
        this.authorText = document.getElementById('authorText');
        this.btnShuffle = document.getElementById('btnShuffle');
        this.btnExport = document.getElementById('btnExport');
        this.snapBtns = document.querySelectorAll('.snap-btn');
        this.checkShowSolution = document.getElementById('checkShowSolution');
    }

    initEventListeners() {
        // Difficulty
        this.difficultySelect.addEventListener('change', (e) => {
            this.config.difficulty = parseInt(e.target.value);
            this.updateDifficultyInfo();
            this.generateBatch();
            this.renderAll();
        });

        // Image Upload
        this.imageUpload.addEventListener('change', async (e) => {
            if (e.target.files && e.target.files[0]) {
                await ThemeManager.loadImage(e.target.files[0]);
                this.renderAll();
            }
        });

        // Sliders
        const updateConfigAndRender = (prop, val) => {
            this.config[prop] = val;
            this.renderAll();
        };

        this.offsetX.addEventListener('input', (e) => updateConfigAndRender('offsetX', e.target.value));
        this.offsetY.addEventListener('input', (e) => updateConfigAndRender('offsetY', e.target.value));
        this.scale.addEventListener('input', (e) => updateConfigAndRender('scale', e.target.value));

        // Text
        this.titleTemplate.addEventListener('input', (e) => updateConfigAndRender('titleTemplate', e.target.value));
        this.authorText.addEventListener('input', (e) => updateConfigAndRender('authorText', e.target.value));

        // Show Solution Toggle
        this.checkShowSolution.addEventListener('change', (e) => {
            this.config.showSolution = e.target.checked;
            this.renderAll();
        });

        // Snap Buttons
        this.snapBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.snapBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.config.imagePos = btn.dataset.pos;
                this.renderAll();
            });
        });

        // Actions
        this.btnShuffle.addEventListener('click', () => {
            this.generateBatch();
            this.renderAll();
        });

        this.btnExport.addEventListener('click', () => {
            this.exportPDF();
        });
    }

    updateDifficultyInfo() {
        const specs = {
            1: "10x10 Grid • 1 Waypoint",
            2: "20x20 Grid • 2 Waypoints",
            3: "35x35 Grid • 3 Waypoints",
            4: "50x50 Grid • 5 Waypoints"
        };
        this.difficultyInfo.textContent = specs[this.config.difficulty];
    }

    generateBatch() {
        this.mazes = [];
        for (let i = 0; i < BATCH_SIZE; i++) {
            const seed = Math.random() * 1000000;
            const maze = new MazeGenerator(null, null, this.config.difficulty, seed);
            maze.generate();
            this.mazes.push(maze);
        }
        this.createThumbnails();
    }

    createThumbnails() {
        this.thumbnailsContainer.innerHTML = '';
        this.mazes.forEach((maze, idx) => {
            const div = document.createElement('div');
            div.className = `thumbnail ${idx === this.currentIndex ? 'active' : ''}`;

            const thumbCanvas = document.createElement('canvas');
            // Small canvas for preview
            thumbCanvas.width = 100;
            thumbCanvas.height = 141;
            div.appendChild(thumbCanvas);

            div.addEventListener('click', () => {
                this.currentIndex = idx;
                document.querySelectorAll('.thumbnail').forEach(t => t.classList.remove('active'));
                div.classList.add('active');
                this.renderWorkspace();
            });

            this.thumbnailsContainer.appendChild(div);

            // Draw thumbnail content (static snapshot)
            this.renderer.draw(thumbCanvas, maze, { ...this.config, index: idx }, ThemeManager);
        });
    }

    renderWorkspace() {
        const maze = this.mazes[this.currentIndex];
        this.renderer.draw(this.canvas, maze, { ...this.config, index: this.currentIndex }, ThemeManager);
    }

    renderAll() {
        this.renderWorkspace();
        // Update thumbnails (only need title/image changes if they affect thumbnails)
        const thumbs = this.thumbnailsContainer.querySelectorAll('canvas');
        this.mazes.forEach((maze, idx) => {
            this.renderer.draw(thumbs[idx], maze, { ...this.config, index: idx }, ThemeManager);
        });
    }

    async exportPDF() {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });

        const exportCanvas = document.createElement('canvas');
        // 300 DPI A4
        exportCanvas.width = 2480;
        exportCanvas.height = 3508;

        // Loop 1 - Puzzles
        for (let i = 0; i < BATCH_SIZE; i++) {
            if (i > 0) pdf.addPage();

            this.renderer.draw(exportCanvas, this.mazes[i], { ...this.config, index: i, showSolution: false }, ThemeManager, true);
            const imgData = exportCanvas.toDataURL('image/jpeg', 0.9);
            pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
        }

        // Loop 2 - Solutions
        for (let i = 0; i < BATCH_SIZE; i++) {
            pdf.addPage();
            this.renderer.draw(exportCanvas, this.mazes[i], { ...this.config, index: i, showSolution: true }, ThemeManager, true);
            const imgData = exportCanvas.toDataURL('image/jpeg', 0.9);
            pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
        }

        pdf.save(`QuestMaze_Batch_${Date.now()}.pdf`);
    }
}

// Initialize on load
window.addEventListener('DOMContentLoaded', () => {
    window.app = new QuestMazeApp();
});
