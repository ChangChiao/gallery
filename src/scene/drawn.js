// Textures drawn with the 2D canvas: wall text, labels, door, exit sign.
import * as THREE from 'three';

// keep in step with the font stacks in styles/main.css
export const SERIF = '"Noto Serif TC","Songti TC","PMingLiU",serif';
export const SANS = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const FONT_TIMEOUT = 5000;

/** Waits for the web fonts, but only so long: offline the system fonts take over. */
export function loadFonts(text) {
  const fonts = ['700 80px "Noto Serif TC"', '500 40px "Noto Serif TC"', '400 30px "Noto Sans TC"'];
  return Promise.race([
    Promise.all(fonts.map((font) => document.fonts.load(font, text).catch(() => null))),
    new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT)),
  ]);
}

/** @param draw called with (context, width, height) */
export function drawnTexture(width, height, anisotropy, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}
