'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { Confetti, CopyMemoryButton, DemoCard, DemoImage, type DemoProps } from './demo-shared';

export function BirthdayDemo({ content, accent }: DemoProps) {
  const [open, setOpen] = useState(false);
  return (
    <DemoCard accent={accent} className="birthday-demo">
      <DemoImage src="/images/template-birthday-bloom.jpg" alt="A cream birthday cake with blush flowers" />
      <div className="demo-copy">
        <p className="eyebrow">A little birthday note for {content.recipient}</p>
        <h2>Happy birthday,<br /><em>{content.recipient}.</em></h2>
        <p>{content.message}</p>
        <button type="button" className="button button-primary" aria-expanded={open} aria-controls="birthday-wish" onClick={() => setOpen((value) => !value)}>
          {open ? 'Close the wish' : 'Make a wish'} <Icon name={open ? 'close' : 'sparkles'} />
        </button>
        {open ? (
          <div id="birthday-wish" className="wish-reveal demo-disclosure">
            <Confetti />
            <span className="handwritten">A wish just for you</span>
            <p>{content.wish}</p>
          </div>
        ) : null}
      </div>
    </DemoCard>
  );
}

export function ProposalDemo({ content, accent }: DemoProps) {
  const [open, setOpen] = useState(false);
  return (
    <DemoCard accent={accent} className="proposal-demo">
      <div className="proposal-visual">
        <DemoImage src="/images/template-proposal-letter.jpg" alt="A sealed proposal letter with rose petals" />
        <span className="envelope-seal" aria-hidden="true"><Icon name="heart" /></span>
      </div>
      <div className="demo-copy">
        <p className="eyebrow">A letter for {content.recipient}</p>
        <h2>Some questions<br /><em>deserve a little courage.</em></h2>
        {!open ? <p>There is something I have been meaning to say. Open when you are ready.</p> : null}
        <button type="button" className="button button-primary" aria-expanded={open} aria-controls="proposal-letter" onClick={() => setOpen((value) => !value)}>
          {open ? 'Fold the letter' : 'Open our letter'} <Icon name={open ? 'close' : 'mail'} />
        </button>
        {open ? (
          <div id="proposal-letter" className="letter-reveal demo-disclosure">
            <span className="handwritten">For {content.recipient},</span>
            <h3>{content.question}</h3>
            <p>{content.letter}</p>
          </div>
        ) : null}
      </div>
    </DemoCard>
  );
}

export function FestivalDemo({ content, accent }: DemoProps) {
  const [lit, setLit] = useState(false);
  return (
    <DemoCard accent={accent} className="festival-demo">
      <div className="festival-visual">
        <DemoImage src="/images/template-festival-lights.jpg" alt="Festival diyas and marigold flowers" />
        <div className={`demo-diya ${lit ? 'lit' : ''}`} aria-hidden="true"><span className="flame" /><span className="lamp" /></div>
      </div>
      <div className="demo-copy">
        <p className="eyebrow">A festival wish for {content.recipient}</p>
        <h2>Let a little<br /><em>light in.</em></h2>
        <p>{content.greeting}</p>
        <button type="button" className="button button-primary" aria-pressed={lit} aria-controls="festival-wish" onClick={() => setLit((value) => !value)}>
          {lit ? 'Blow out the diya' : 'Light a diya'} <Icon name="sparkles" />
        </button>
        {lit ? <p id="festival-wish" className="festival-wish handwritten demo-disclosure">{content.wish}</p> : null}
      </div>
    </DemoCard>
  );
}

export function InvitationDemo({ content, accent }: DemoProps) {
  const [open, setOpen] = useState(false);
  return (
    <DemoCard accent={accent} className="invitation-demo">
      <DemoImage src="/images/template-celebration-invite.jpg" alt="A floral celebration invitation envelope" />
      <div className="demo-copy">
        <p className="eyebrow">{content.recipient}</p>
        <h2>Come for<br /><em>the moment.</em></h2>
        <p>{content.event}</p>
        <button type="button" className="button button-primary" aria-expanded={open} aria-controls="invitation-details" onClick={() => setOpen((value) => !value)}>
          {open ? 'Close the invitation' : 'Peek inside'} <Icon name={open ? 'close' : 'mail'} />
        </button>
        {open ? (
          <div id="invitation-details" className="invitation-details demo-disclosure">
            <p>{content.details}</p><CopyMemoryButton text={`${content.recipient}: ${content.event}. ${content.details}`} label="Copy invitation" />
          </div>
        ) : null}
      </div>
    </DemoCard>
  );
}
