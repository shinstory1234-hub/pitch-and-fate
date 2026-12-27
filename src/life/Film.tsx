'use client';
import { useEffect, useRef, useState } from 'react';
import { animate, defending, type Play, type Situation } from '../engine/duel';
import { X, RotateCcw } from 'lucide-react';
import css from './life.module.css';

// Short, optional dramatization of an action recorded in the season.
export function Film({
  kind,
  age,
  name,
  close,
}: {
  kind: Play;
  age: number;
  name: string;
  close: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const [failed, error] = useState(false),
    [again, repeat] = useState(0);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    let disposed = false,
      id = 0,
      release: (() => void) | undefined;
    import('../components/football3d')
      .then(({ liveStadium }) => {
        if (disposed) return;
        const scene = liveStadium(
          canvas.current!,
          '#1368e5',
          '#d63342',
          defending(kind),
          kind === 'SAVE',
        );
        release = () => scene.dispose();
        const side = age % 2 ? 1 : -1;
        const shot: Situation = {
          kind,
          repeated: false,
          side,
          origin: { x: -side * 10, y: 49 },
          phase: -side * 2,
          speed: 1,
          wall: false,
          penalty: kind === 'SAVE',
          goal: { x: side * 12, y: 0 },
          line: kind === 'CUT' ? 18 : kind === 'PASS' ? 16 : 3,
          flight: 1.08,
          special: false,
          flexible: false,
          available: false,
          skill: 80,
          gap: 0,
          second: false,
          title: '',
        };
        const start = performance.now();
        function render(now: number) {
          if (disposed) return;
          const t = (now - start) / 1000;
          const f = animate(
            shot,
            { time: 0, aim: kind === 'CUT' ? side * 4 : side * 12, reaction: 0.08 },
            Math.max(0, t - 0.32),
            {
              duration: 1.08,
              hit: true,
              title: '',
              reason: '',
              end: { x: kind === 'PASS' ? side * 18 : side * 14, y: kind === 'PASS' ? 16 : -2 },
            },
          );
          if (kind === 'PASS') {
            f.runner.x = side * 18;
            f.runner.y = 16;
          }
          scene.draw(f);
          if (t < 2.2) id = requestAnimationFrame(render);
        }
        id = requestAnimationFrame(render);
      })
      .catch(() => {
        if (!disposed) error(true);
      });
    return () => {
      disposed = true;
      cancelAnimationFrame(id);
      release?.();
    };
  }, [kind, age, again]);
  return (
    <dialog ref={dialog} className={css.dialog} onCancel={close}>
      <div className={css.flex}>
        <b>
          {name}　{age}세
        </b>
        <button aria-label="닫기" onClick={close}>
          <X />
        </button>
      </div>
      {failed ? (
        <p>이 기기에서는 3D 장면을 재생할 수 없어요.</p>
      ) : (
        <canvas ref={canvas} aria-label="하이라이트 재구성" />
      )}
      <div className={css.flex}>
        <small>{{ SHOT: '골', PASS: '도움', SAVE: '선방', CUT: '차단' }[kind]} 장면 재구성</small>
        <button
          onClick={() => {
            error(false);
            repeat(again + 1);
          }}
        >
          <RotateCcw size={16} /> 다시 보기
        </button>
      </div>
    </dialog>
  );
}
