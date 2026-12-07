import * as THREE from 'three'

const cache = new Map<string, THREE.Sprite>()

/** Canvas-texture label sprite (no external font assets required). */
export function makeLabelSprite(text: string, opts: { color?: string; bg?: string; size?: number; weight?: number } = {}) {
  const key = `${text}|${opts.color}|${opts.bg}|${opts.size}|${opts.weight}`
  const hit = cache.get(key)
  if (hit) {
    const clone = hit.clone()
    clone.material = hit.material
    return clone
  }
  const fontPx = 44
  const pad = 18
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = `${opts.weight ?? 600} ${fontPx}px "Inter Variable", Inter, system-ui, sans-serif`
  const w = Math.ceil(ctx.measureText(text).width) + pad * 2
  const h = fontPx + pad * 2
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  c.font = `${opts.weight ?? 600} ${fontPx}px "Inter Variable", Inter, system-ui, sans-serif`
  if (opts.bg) {
    c.fillStyle = opts.bg
    const r = 14
    c.beginPath()
    c.roundRect(0, 0, w, h, r)
    c.fill()
  }
  c.fillStyle = opts.color ?? '#eaf2ff'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.fillText(text, w / 2, h / 2 + 2)
  const tex = new THREE.CanvasTexture(canvas)
  tex.anisotropy = 4
  tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, sizeAttenuation: true })
  const sprite = new THREE.Sprite(mat)
  const scale = (opts.size ?? 26) / fontPx
  sprite.scale.set(w * scale, h * scale, 1)
  cache.set(key, sprite)
  const clone = sprite.clone()
  clone.material = mat
  return clone
}

/** A simple extruded gopuram-ish silhouette used for temples. */
export function gopuramGeometry() {
  const layers: THREE.BufferGeometry[] = []
  let y = 0
  let w = 8
  for (let i = 0; i < 5; i++) {
    const g = new THREE.BoxGeometry(w, 2.4, w * 0.72)
    g.translate(0, y, 0)
    layers.push(g)
    y += 2.4
    w *= 0.82
  }
  return layers
}
