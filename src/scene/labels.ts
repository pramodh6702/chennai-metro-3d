import * as THREE from "three";

export interface LabelTexture {
  texture: THREE.CanvasTexture;
  /** width / height of the rendered label. */
  aspect: number;
}

const cache = new Map<string, LabelTexture>();

/**
 * Draw a station or landmark name into a canvas texture. Sprites avoid a
 * network font fetch (drei's Text uses a CDN font) and stay legible at any
 * distance, which matters for an offline-friendly simulator.
 */
export function getLabelTexture(
  text: string,
  options: { accent?: string; muted?: boolean; badge?: string } = {},
): LabelTexture {
  const key = `${text}|${options.accent ?? ""}|${options.muted ? 1 : 0}|${options.badge ?? ""}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const scale = 2;
  const fontPx = 34 * scale;
  const padding = 18 * scale;
  const lineHeight = 44 * scale;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    const fallback = new THREE.CanvasTexture(canvas);
    const result = { texture: fallback, aspect: 4 };
    cache.set(key, result);
    return result;
  }

  const font = `600 ${fontPx}px "Segoe UI", system-ui, sans-serif`;
  context.font = font;
  const textWidth = context.measureText(text).width;
  const badgeWidth = options.badge ? context.measureText(options.badge).width + 20 * scale : 0;
  const width = Math.ceil(Math.max(textWidth + badgeWidth, 80 * scale) + padding * 2);
  const height = Math.ceil(lineHeight + padding * 1.15);
  canvas.width = width;
  canvas.height = height;

  // Re-apply the font after resizing the canvas, which resets 2D state.
  context.font = font;
  context.textBaseline = "middle";
  context.textAlign = "left";

  const radius = 12 * scale;
  context.beginPath();
  context.moveTo(radius, 0);
  context.lineTo(width - radius, 0);
  context.quadraticCurveTo(width, 0, width, radius);
  context.lineTo(width, height - radius);
  context.quadraticCurveTo(width, height, width - radius, height);
  context.lineTo(radius, height);
  context.quadraticCurveTo(0, height, 0, height - radius);
  context.lineTo(0, radius);
  context.quadraticCurveTo(0, 0, radius, 0);
  context.closePath();
  context.fillStyle = options.muted ? "rgba(8, 13, 22, 0.55)" : "rgba(6, 11, 20, 0.86)";
  context.fill();
  context.lineWidth = 2.5 * scale;
  context.strokeStyle = options.accent ?? "rgba(148, 163, 184, 0.55)";
  context.stroke();

  let cursor = padding;
  if (options.badge) {
    context.fillStyle = options.accent ?? "#e2e8f0";
    context.font = `700 ${26 * scale}px "Segoe UI", system-ui, sans-serif`;
    context.fillText(options.badge, cursor, height / 2 + 1);
    cursor += badgeWidth + 8 * scale;
  }

  context.font = font;
  context.fillStyle = options.muted ? "rgba(203, 213, 225, 0.72)" : "#f1f5f9";
  context.fillText(text, cursor, height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  const result = { texture, aspect: width / height };
  cache.set(key, result);
  return result;
}
