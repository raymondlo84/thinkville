/**
 * Thought-bubble sprites: one canvas-textured sprite per villager,
 * redrawn only when the text changes. Bubbles float above heads and
 * render on top (depthTest off) for readability.
 */
import * as THREE from 'three';

const DPR = 2;
const PX_PER_UNIT = 0.0115; // canvas px -> world units

function wrapText(g, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawBubble(canvas, text) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  const font = `600 ${15 * DPR}px system-ui, sans-serif`;
  g.font = font;
  const maxTextW = 120 * DPR;
  const lines = wrapText(g, text, maxTextW);
  const lineH = 19 * DPR;
  const padX = 10 * DPR;
  const padY = 7 * DPR;
  let wMax = 0;
  for (const l of lines) wMax = Math.max(wMax, g.measureText(l).width);
  const w = wMax + padX * 2;
  const h = lines.length * lineH + padY * 2;

  const cw = Math.ceil(w + 16 * DPR);
  const ch = Math.ceil(h + 22 * DPR);
  if (canvas.width !== cw) canvas.width = cw;
  if (canvas.height !== ch) canvas.height = ch;

  const x0 = (cw - w) / 2;
  const y0 = 6 * DPR;

  // Rounded box
  g.fillStyle = '#fdfcf6';
  g.strokeStyle = '#26221a';
  g.lineWidth = 2.5 * DPR;
  g.beginPath();
  g.roundRect(x0, y0, w, h, 8 * DPR);
  g.fill();
  g.stroke();

  // Tail
  const cx = cw / 2;
  g.beginPath();
  g.moveTo(cx - 6 * DPR, y0 + h);
  g.lineTo(cx, y0 + h + 9 * DPR);
  g.lineTo(cx + 6 * DPR, y0 + h);
  g.closePath();
  g.fillStyle = '#fdfcf6';
  g.fill();
  g.strokeStyle = '#26221a';
  g.stroke();

  // Text
  g.font = font;
  g.fillStyle = '#33301f';
  g.textAlign = 'center';
  g.textBaseline = 'top';
  lines.forEach((l, i) => {
    g.fillText(l, cw / 2, y0 + padY + i * lineH);
  });
}

export function createBubbleLayer(scene) {
  const items = [];

  function acquire(v) {
    const canvas = document.createElement('canvas');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, depthTest: false,
    }));
    sprite.renderOrder = 30;
    sprite.visible = false;
    scene.add(sprite);
    const item = { canvas, tex, sprite, lastText: null, villagerId: v.id };
    items.push(item);
    return item;
  }

  function sync(villagers) {
    for (let i = 0; i < villagers.length; i++) {
      const v = villagers[i];
      const item = items[i] ?? acquire(v);
      if (v.bubble && v.bubbleT > 0) {
        if (item.lastText !== v.bubble) {
          drawBubble(item.canvas, v.bubble);
          item.tex.needsUpdate = true;
          item.lastText = v.bubble;
        }
        const scale = PX_PER_UNIT;
        item.sprite.scale.set(item.canvas.width * scale, item.canvas.height * scale, 1);
        item.sprite.position.set(v.x, 2.62, v.z);
        // Fade out over the last game-minute of the bubble's life.
        item.sprite.material.opacity = Math.min(1, v.bubbleT);
        item.sprite.visible = true;
      } else {
        item.sprite.visible = false;
        item.lastText = null;
      }
    }
  }

  return { sync };
}