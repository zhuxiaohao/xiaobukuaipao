/**
 * 生成 PWA 图标（纯 Node 实现，无第三方依赖）：frontend/public/icons/icon-192.png、icon-512.png、icon.svg
 */
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.resolve(__dirname, '../frontend/public/icons')
mkdirSync(outDir, { recursive: true })

// ---------------- 极简 PNG 编码器 ----------------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function encodePng(width, height, pixelFn) {
  const stride = width * 4 + 1
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const row = y * stride
    raw[row] = 0
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x, y)
      const o = row + 1 + x * 4
      raw[o] = r
      raw[o + 1] = g
      raw[o + 2] = b
      raw[o + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ---------------- 小狮子头像绘制 ----------------
const AMBER = [245, 158, 11]
const CREAM = [255, 247, 230]
const BROWN = [180, 83, 9]
const DARK = [74, 63, 53]
const PINK = [251, 113, 133]

function inCircle(nx, ny, cx, cy, r) {
  return (nx - cx) * (nx - cx) + (ny - cy) * (ny - cy) <= r * r
}

function makePixel(size, maskable) {
  const s = maskable ? 0.8 : 1
  const corner = maskable ? 0 : 0.22
  return (x, y) => {
    const ux = (x + 0.5) / size
    const uy = (y + 0.5) / size
    // 圆角矩形裁剪
    if (!maskable) {
      const dx = Math.max(0, Math.abs(ux - 0.5) - (0.5 - corner))
      const dy = Math.max(0, Math.abs(uy - 0.5) - (0.5 - corner))
      if (dx * dx + dy * dy > corner * corner) return [0, 0, 0, 0]
    }
    const nx = 0.5 + (ux - 0.5) / s
    const ny = 0.5 + (uy - 0.5) / s
    // 耳朵（画在脸后面）
    if (inCircle(nx, ny, 0.25, 0.27, 0.11) || inCircle(nx, ny, 0.75, 0.27, 0.11)) return [...BROWN, 255]
    if (inCircle(nx, ny, 0.25, 0.27, 0.055) || inCircle(nx, ny, 0.75, 0.27, 0.055)) return [...PINK, 255]
    // 脸
    if (inCircle(nx, ny, 0.5, 0.56, 0.31)) {
      // 眼睛
      if (inCircle(nx, ny, 0.395, 0.51, 0.036) || inCircle(nx, ny, 0.605, 0.51, 0.036)) return [...DARK, 255]
      // 鼻子
      if (inCircle(nx, ny, 0.5, 0.6, 0.052)) return [...BROWN, 255]
      // 腮红
      if (inCircle(nx, ny, 0.31, 0.63, 0.04) || inCircle(nx, ny, 0.69, 0.63, 0.04)) return [...PINK, 255]
      return [...CREAM, 255]
    }
    return [...AMBER, 255]
  }
}

for (const size of [192, 512]) {
  const png = encodePng(size, size, makePixel(size, false))
  writeFileSync(path.join(outDir, `icon-${size}.png`), png)
  console.log(`生成 icon-${size}.png (${png.length} bytes)`)
}

// 浏览器标签页用 SVG 图标
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#F59E0B"/>
  <circle cx="128" cy="138" r="56" fill="#B45309"/>
  <circle cx="384" cy="138" r="56" fill="#B45309"/>
  <circle cx="128" cy="138" r="28" fill="#FB7185"/>
  <circle cx="384" cy="138" r="28" fill="#FB7185"/>
  <circle cx="256" cy="287" r="159" fill="#FFF7E6"/>
  <circle cx="202" cy="261" r="18" fill="#4A3F35"/>
  <circle cx="310" cy="261" r="18" fill="#4A3F35"/>
  <circle cx="256" cy="307" r="27" fill="#B45309"/>
  <circle cx="159" cy="322" r="20" fill="#FB7185" opacity="0.75"/>
  <circle cx="353" cy="322" r="20" fill="#FB7185" opacity="0.75"/>
</svg>
`
writeFileSync(path.join(outDir, 'icon.svg'), svg, 'utf8')
console.log('生成 icon.svg')
