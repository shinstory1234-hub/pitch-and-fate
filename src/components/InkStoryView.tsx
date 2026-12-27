'use client';

import React from 'react';
import { motion } from 'motion/react';
import { BookOpen, Sparkles } from 'lucide-react';
import type { InkStorySession } from '@/engine/types';

interface InkStoryViewProps {
  story: InkStorySession;
  seasonYear: number;
  onChoose: (choiceIndex: number) => void;
  onFinish: () => void;
}

/**
 * Multi-beat InkJS Interactive Narrative View.
 * Powered by inkle/ink (inkjs) + Motion spring reveals — ZERO probability bars!
 */
export function InkStoryView({ story, seasonYear, onChoose, onFinish }: InkStoryViewProps) {
  return (
    <motion.div
      key={`${story.storyId}-${story.paragraphs.length}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className="sheet-elevated"
      style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
    >
      <div style={{ paddingBottom: 14, borderBottom: '1px solid var(--border-subtle)' }}>
        <span className="rare-event-kicker">
          <Sparkles size={13} /> {story.badge} · {seasonYear} 시즌
        </span>
        <h2 style={{ fontSize: '1.38rem', fontWeight: 770, marginTop: 10, letterSpacing: '-0.02em' }}>
          {story.title}
        </h2>
      </div>

      {/* Story Beats */}
      <div className="ink-prose">
        {story.paragraphs.map((p, idx) => (
          <motion.p
            key={idx}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(0.25, idx * 0.06), duration: 0.22 }}
            className={idx === story.paragraphs.length - 1 ? 'ink-latest' : 'ink-past'}
          >
            {p}
          </motion.p>
        ))}
      </div>

      {/* Applied Deterministic Outcomes */}
      {story.appliedEffects.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {story.appliedEffects.map((eff, idx) => (
            <span key={idx} className="stat-delta-chip">
              {eff}
            </span>
          ))}
        </div>
      )}

      {/* Choices or Continue to Season Recap */}
      {!story.completed ? (
        <div className="choice-grid">
          {story.choices.map((ch) => (
            <motion.button
              key={ch.index}
              id={`ink-choice-${ch.index}`}
              whileHover={{ scale: 1.008 }}
              whileTap={{ scale: 0.99 }}
              className="choice-card ink-choice"
              onClick={() => onChoose(ch.index)}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 690, color: '#191f28' }}>
                <BookOpen size={16} color="#3182f6" />
                {ch.text}
              </span>
            </motion.button>
          ))}
        </div>
      ) : (
        <button
          id="btn-ink-finish"
          className="btn btn-primary btn-lg btn-block"
          onClick={onFinish}
        >
          시즌 결산 확인하기
        </button>
      )}
    </motion.div>
  );
}
