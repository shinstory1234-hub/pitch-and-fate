'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Tv } from 'lucide-react';
import type { MatchHighlight } from '@/engine/types';

interface PixiHighlightPlayerProps {
  highlight: MatchHighlight;
  playerName: string;
}

function hexToNum(hex: string, fallback: number): number {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  return Number.isNaN(n) ? fallback : n;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * 60fps PixiJS v8 FM-Classic 2D Top-Down Live Match Highlight Player.
 * Zero probability bars — pure broadcast-style tactical replay with animated
 * players, through-ball / shot trajectory, net flash, and 3-beat commentary!
 */
export function PixiHighlightPlayer({ highlight, playerName }: PixiHighlightPlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [beat, setBeat] = useState(0);
  const [playId, setPlayId] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let destroyed = false;
    let cleanup: (() => void) | undefined;

    setBeat(0);
    setFinished(false);

    (async () => {
      const PIXI = await import('pixi.js');
      if (destroyed || !host) return;

      const W = 560;
      const H = 290;
      const app = new PIXI.Application();

      try {
        await app.init({
          width: W,
          height: H,
          background: '#17663b',
          antialias: true,
          resolution: Math.min(window.devicePixelRatio || 1, 2),
          autoDensity: true,
        });
      } catch {
        return;
      }

      if (destroyed) {
        app.destroy(true);
        return;
      }

      host.innerHTML = '';
      app.canvas.style.width = '100%';
      app.canvas.style.height = 'auto';
      app.canvas.style.display = 'block';
      app.canvas.style.borderRadius = '14px';
      host.appendChild(app.canvas);

      // 1. Pitch stripes & lines
      const pitch = new PIXI.Graphics();
      const stripes = 10;
      for (let i = 0; i < stripes; i++) {
        pitch
          .rect((W / stripes) * i, 0, W / stripes, H)
          .fill(i % 2 === 0 ? 0x197040 : 0x1d7c48);
      }
      const pad = 16;
      pitch
        .rect(pad, pad, W - pad * 2, H - pad * 2)
        .stroke({ width: 2, color: 0xffffff, alpha: 0.72 });
      // Halfway line & center circle
      pitch
        .moveTo(W / 2, pad)
        .lineTo(W / 2, H - pad)
        .stroke({ width: 2, color: 0xffffff, alpha: 0.72 });
      pitch
        .circle(W / 2, H / 2, 34)
        .stroke({ width: 2, color: 0xffffff, alpha: 0.72 });
      // Left & right penalty boxes + goal nets
      pitch
        .rect(pad, H / 2 - 58, 76, 116)
        .stroke({ width: 2, color: 0xffffff, alpha: 0.72 });
      pitch
        .rect(W - pad - 76, H / 2 - 58, 76, 116)
        .stroke({ width: 2, color: 0xffffff, alpha: 0.72 });
      pitch
        .rect(W - pad, H / 2 - 26, 10, 52)
        .fill({ color: 0xffffff, alpha: 0.25 })
        .stroke({ width: 2.5, color: 0xffffff, alpha: 0.95 });
      pitch
        .rect(pad - 10, H / 2 - 26, 10, 52)
        .fill({ color: 0xffffff, alpha: 0.25 })
        .stroke({ width: 2.5, color: 0xffffff, alpha: 0.95 });
      app.stage.addChild(pitch);

      // 2. Trail graphics for ball trajectory
      const trail = new PIXI.Graphics();
      app.stage.addChild(trail);

      const homeHex = hexToNum(highlight.homeColor, 0x3182f6);
      const awayHex = hexToNum(highlight.awayColor, 0xe11d48);

      const makeDot = (color: number, radius: number, ring?: number) => {
        const c = new PIXI.Container();
        const g = new PIXI.Graphics();
        if (ring) {
          g.circle(0, 0, radius + 4).fill({ color: ring, alpha: 0.32 });
        }
        g.circle(0, 0, radius)
          .fill(color)
          .stroke({ width: 2, color: 0xffffff });
        c.addChild(g);
        app.stage.addChild(c);
        return c;
      };

      // Teammates & Defenders
      const allies = [
        { dot: makeDot(homeHex, 7), x0: 190, y0: 155, x1: 270, y1: 145 },
        { dot: makeDot(homeHex, 7), x0: 250, y0: 75, x1: 375, y1: 92 },
        { dot: makeDot(homeHex, 7), x0: 270, y0: 220, x1: 395, y1: 210 },
        { dot: makeDot(homeHex, 7), x0: 105, y0: 145, x1: 140, y1: 145 },
      ];
      const enemies = [
        { dot: makeDot(awayHex, 7), x0: 360, y0: 112, x1: 428, y1: 130 },
        { dot: makeDot(awayHex, 7), x0: 382, y0: 182, x1: 446, y1: 168 },
        { dot: makeDot(awayHex, 7), x0: 310, y0: 145, x1: 360, y1: 148 },
        { dot: makeDot(awayHex, 8), x0: W - pad - 14, y0: H / 2, x1: W - pad - 18, y1: H / 2 - 14 }, // GK
      ];

      // Star Player (highlighted with golden/blue halo!)
      const hero = makeDot(homeHex, 9.5, 0xfacc15);
      const ball = new PIXI.Graphics();
      ball.circle(0, 0, 4.6).fill(0xffffff).stroke({ width: 1.5, color: 0x111827 });
      app.stage.addChild(ball);

      // Goal Flash Overlay
      const goalFlash = new PIXI.Graphics();
      app.stage.addChild(goalFlash);

      const duration = 5.4;
      let elapsed = 0;
      let lastBeat = 0;
      const trailPts: { x: number; y: number }[] = [];

      const isDefend = highlight.kind === 'SAVE' || highlight.kind === 'TACKLE';

      const tick = (ticker: { deltaMS: number }) => {
        elapsed += ticker.deltaMS / 1000;
        const p = Math.min(1, elapsed / duration);

        const nextBeat = p < 0.34 ? 0 : p < 0.7 ? 1 : 2;
        if (nextBeat !== lastBeat) {
          lastBeat = nextBeat;
          setBeat(nextBeat);
        }

        // Move supporting actors smoothly
        for (const a of allies) {
          a.dot.x = lerp(a.x0, a.x1, easeOutCubic(p));
          a.dot.y = lerp(a.y0, a.y1, easeOutCubic(p));
        }
        for (const e of enemies) {
          e.dot.x = lerp(e.x0, e.x1, easeOutCubic(p));
          e.dot.y = lerp(e.y0, e.y1, easeOutCubic(p));
        }

        // Choreograph hero + ball based on position highlight type
        let bx = 220;
        let by = 145;

        if (!isDefend) {
          // Attack / Assist sequence left -> right
          if (p < 0.36) {
            const t = easeOutCubic(p / 0.36);
            hero.x = lerp(240, 355, t);
            hero.y = lerp(180, 128, t);
            bx = lerp(allies[0].dot.x, hero.x, t);
            by = lerp(allies[0].dot.y, hero.y, t);
          } else if (p < 0.68) {
            const t = easeOutCubic((p - 0.36) / 0.32);
            hero.x = lerp(355, 442, t);
            hero.y = lerp(128, 134, t);
            bx = hero.x + 8;
            by = hero.y + 2;
          } else {
            const t = easeOutCubic((p - 0.68) / 0.32);
            hero.x = 446;
            hero.y = 136;
            const targetX = highlight.won ? W - pad + 4 : W - pad + 2;
            const targetY = highlight.won ? H / 2 - 14 : H / 2 - 34;
            // Curved shot!
            bx = lerp(450, targetX, t);
            by = lerp(136, targetY, t) - Math.sin(t * Math.PI) * 18;
            enemies[3].dot.y = lerp(H / 2, H / 2 + 12, t);
          }
        } else {
          // Defend / Save sequence right -> left
          const attacker = enemies[2];
          if (p < 0.55) {
            const t = easeOutCubic(p / 0.55);
            attacker.dot.x = lerp(320, 140, t);
            attacker.dot.y = lerp(135, 148, t);
            hero.x = highlight.kind === 'SAVE' ? pad + 18 : lerp(180, 125, t);
            hero.y = highlight.kind === 'SAVE' ? lerp(H / 2 + 10, H / 2 - 10, t) : lerp(190, 148, t);
            bx = attacker.dot.x - 7;
            by = attacker.dot.y;
          } else {
            const t = easeOutCubic((p - 0.55) / 0.45);
            if (highlight.kind === 'SAVE') {
              hero.x = pad + 16;
              hero.y = lerp(H / 2 - 10, H / 2 - 22, t);
              bx = t < 0.5 ? lerp(133, pad + 20, t * 2) : lerp(pad + 20, 110, (t - 0.5) * 2);
              by = t < 0.5 ? lerp(148, H / 2 - 18, t * 2) : lerp(H / 2 - 18, 40, (t - 0.5) * 2);
            } else {
              hero.x = lerp(125, 138, t);
              hero.y = 148;
              bx = lerp(133, 275, t);
              by = lerp(148, 86, t);
            }
          }
        }

        ball.x = bx;
        ball.y = by;

        trailPts.push({ x: bx, y: by });
        if (trailPts.length > 26) trailPts.shift();
        trail.clear();
        for (let i = 1; i < trailPts.length; i++) {
          const alpha = (i / trailPts.length) * 0.65;
          trail
            .moveTo(trailPts[i - 1].x, trailPts[i - 1].y)
            .lineTo(trailPts[i].x, trailPts[i].y)
            .stroke({ width: 2.5, color: 0xfef08a, alpha });
        }

        // Goal / Save celebration pulse
        goalFlash.clear();
        if (p > 0.85 && highlight.won) {
          const pulse = Math.sin(((p - 0.85) / 0.15) * Math.PI);
          goalFlash.rect(0, 0, W, H).fill({ color: 0xfef08a, alpha: pulse * 0.18 });
        }

        if (p >= 1) {
          app.ticker.remove(tick);
          setFinished(true);
        }
      };

      app.ticker.add(tick);
      cleanup = () => {
        app.ticker.remove(tick);
        app.destroy(true);
      };
    })();

    return () => {
      destroyed = true;
      cleanup?.();
    };
  }, [highlight, playId]);

  return (
    <div className="highlight-card">
      <div className="highlight-head">
        <div>
          <span className="highlight-kicker">
            <Tv size={13} /> {highlight.competition} · {highlight.minute}&apos;
          </span>
          <div className="highlight-title">{highlight.title}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="highlight-score num">
            {highlight.homeName} {highlight.scoreFor} : {highlight.scoreAgainst} {highlight.awayName}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }}
            onClick={() => setPlayId((v) => v + 1)}
            aria-label="하이라이트 다시 보기"
          >
            <RotateCcw size={13} /> 다시 보기
          </button>
        </div>
      </div>

      <div ref={hostRef} className="pixi-pitch-host" aria-label={`${playerName} 2D 경기 하이라이트`} />

      <div className={`highlight-commentary ${finished && highlight.won ? 'won' : ''}`}>
        <span className="highlight-live-dot" />
        <span>{highlight.commentary[beat]}</span>
      </div>
    </div>
  );
}
