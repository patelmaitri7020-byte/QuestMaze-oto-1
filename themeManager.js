export const ThemeManager = {
    image: null,

    loadImage(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    this.image = img;
                    resolve(img);
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
    },

    // Helper to calculate image bounds
    getImageRect(containerW, containerH, config) {
        if (!this.image) return null;

        const scale = config.scale / 100;
        // Limit max size?
        // Let's assume natural size * scale
        // But if natural size is huge (4000px), 100% is too big.
        // Maybe fit to container?
        // "Scaling: A slider to resize the image (from 50% to 200%)"
        // Base size: let's normalize to something like 20% of canvas width?
        // Or just trust the user's image size. 
        // Better: Contain within 30% of canvas initially?
        // Let's just use raw pixels but maybe limit max initial size.

        // Actually, for "Bulk Logic", the user adjusts it.
        // Let's assume the user uploads a reasonably sized asset or scales it.
        // But I should probably map "100%" to "Original Size" OR "100% of reasonable target".
        // Let's stick to original size * scale for now, user can resize.

        const imgW = this.image.width * scale;
        const imgH = this.image.height * scale;

        let x = 0, y = 0;

        switch (config.imagePos) {
            case 'TL': x = 20; y = 20; break;
            case 'TR': x = containerW - imgW - 20; y = 20; break;
            case 'BL': x = 20; y = containerH - imgH - 20; break;
            case 'BR': x = containerW - imgW - 20; y = containerH - imgH - 20; break;
            default: x = containerW - imgW - 20; y = containerH - imgH - 20;
        }

        x += parseInt(config.offsetX);
        y += parseInt(config.offsetY);

        return { x, y, w: imgW, h: imgH };
    }
};
