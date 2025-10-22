/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

/**
 * Converts a File object to a base64 data URL string.
 * @param file The file to convert.
 * @returns A promise that resolves with the data URL.
 */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}

/**
 * Resizes an image from a data URL to a maximum dimension, preserving aspect ratio.
 * @param dataUrl The image data URL.
 * @param maxDimension The maximum width or height.
 * @returns A promise that resolves with the resized image data URL.
 */
export function resizeImage(dataUrl: string, maxDimension: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = img;
      if (width <= maxDimension && height <= maxDimension) {
        resolve(dataUrl);
        return;
      }

      let newWidth, newHeight;
      if (width > height) {
        newWidth = maxDimension;
        newHeight = (height * maxDimension) / width;
      } else {
        newHeight = maxDimension;
        newWidth = (width * maxDimension) / height;
      }

      const canvas = document.createElement('canvas');
      canvas.width = newWidth;
      canvas.height = newHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }

      ctx.drawImage(img, 0, 0, newWidth, newHeight);
      resolve(canvas.toDataURL('image/jpeg', 0.9)); // Use JPEG for better compression
    };
    img.onerror = (error) => reject(error);
    img.src = dataUrl;
  });
}

/**
 * Triggers a browser download for a given image URL.
 * @param imageUrl The URL of the image to download (can be a data URL).
 * @param filename The desired filename for the downloaded file.
 */
export function downloadImage(imageUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = imageUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}