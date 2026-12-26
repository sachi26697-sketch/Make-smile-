'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/icon';

export function FaqAccordion({ items }: { items: readonly { question: string; answer: string }[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  return (
    <div className="faq-list">
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        return (
          <div className={`faq-item ${isOpen ? 'open' : ''}`} key={item.question}>
            <h3>
              <button type="button" aria-expanded={isOpen} aria-controls={`faq-answer-${index}`} onClick={() => setOpenIndex(isOpen ? null : index)}>
                <span>{item.question}</span><span className="faq-toggle"><Icon name={isOpen ? 'close' : 'plus'} /></span>
              </button>
            </h3>
            {isOpen ? (
              <div id={`faq-answer-${index}`} className="faq-answer">
                <p>{item.answer}</p>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
