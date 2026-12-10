export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeKb: number;
}

/**
 * Compresses and scales an uploaded image using HTML5 <canvas>
 * to a maximum width of 800px and JPEG quality 0.7 so localStorage never overflows.
 */
export function compressInspirationImage(
  file: File,
  maxWidth = 800,
  quality = 0.7
): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Molimo izaberite validnu sliku (JPG, PNG, WEBP).'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const naturalWidth = img.naturalWidth || img.width;
        const naturalHeight = img.naturalHeight || img.height;

        if (!naturalWidth || !naturalHeight) {
          throw new Error('Nije moguće učitati dimenzije slike.');
        }

        const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
        const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
        const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Pregledač ne podržava obradu slike.');
        }

        // Fill warm ivory backdrop in case source PNG has transparency
        ctx.fillStyle = '#FAF7F2';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        const sizeKb = Math.max(1, Math.round(approxBytes / 1024));

        resolve({
          dataUrl,
          width: targetWidth,
          height: targetHeight,
          sizeKb,
        });
      } catch (err) {
        reject(
          err instanceof Error
            ? err
            : new Error('Greška pri obradi odabrane fotografije.')
        );
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Nije moguće učitati odabranu fotografiju.'));
    };

    img.src = objectUrl;
  });
}
