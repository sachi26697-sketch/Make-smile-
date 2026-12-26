'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { Confetti, CopyMemoryButton, DemoCard, DemoImage, type DemoProps } from './demo-shared';

export function ValentinesDemo({ content, accent }: DemoProps) {
  const [active, setActive] = useState(false);
  return (
    <DemoCard accent={accent} className="valentines-demo">
      <div className="valentine-visual">
        <DemoImage src="/images/template-valentines-heart.jpg" alt="Paper hearts and a velvet ribbon" />
        <span className={`valentine-heart ${active ? 'is-active' : ''}`} aria-hidden="true"><Icon name="heart" /></span>
      </div>
      <div className="demo-copy">
        <p className="eyebrow">A Valentine’s note for {content.recipient}</p>
        <h2>A little love<br /><em>with a pulse.</em></h2>
        <p>{content.greeting}</p>
        <div className={`heartbeat-line ${active ? 'is-active' : ''}`} aria-hidden="true">
          <svg viewBox="0 0 320 64" preserveAspectRatio="none"><path d="M0 34h70l14-18 18 36 18-30 16 12h72l14-18 18 36 18-30 16 12h74" /></svg>
        </div>
        <button type="button" className="button button-primary" aria-pressed={active} aria-controls="valentines-note" onClick={() => setActive((value) => !value)}>
          {active ? 'Let the heart rest' : 'Tap the heart'} <Icon name="heart" />
        </button>
        {active ? <div id="valentines-note" className="valentines-note demo-disclosure"><span className="handwritten">For {content.recipient}</span><p>{content.note}</p></div> : null}
      </div>
    </DemoCard>
  );
}

export function MarriageProposalDemo({ content, accent }: DemoProps) {
  const [step, setStep] = useState(0);
  const acts = ['The moment', 'The question', 'The promise'];
  return (
    <DemoCard accent={accent} className="marriage-demo">
      <div className="marriage-visual">
        <DemoImage src="/images/template-marriage-rings.jpg" alt="Two gold rings beside a sealed envelope" />
        <span className="marriage-rings" aria-hidden="true"><Icon name="rings" /></span>
      </div>
      <div className="demo-copy marriage-copy">
        <p className="eyebrow">A proposal story for {content.recipient}</p>
        <h2>A forever<br /><em>worth planning.</em></h2>
        <ol className="marriage-progress" aria-label="Proposal story progress">
          {acts.map((act, index) => <li key={act} aria-current={index === step ? 'step' : undefined}><span>{index + 1}</span>{act}</li>)}
        </ol>
        <div id="marriage-story" className="marriage-story" aria-live="polite">
          {step === 0 ? <p>Every big moment begins with a little courage. Take the first step at your own pace.</p> : null}
          {step === 1 ? <div className="marriage-reveal demo-disclosure"><span className="handwritten">The question</span><h3>{content.question}</h3></div> : null}
          {step === 2 ? <div className="marriage-reveal demo-disclosure"><span className="handwritten">The promise</span><p>{content.promise}</p><p className="marriage-answer">{content.answer}</p></div> : null}
        </div>
        <div className="marriage-actions">
          {step > 0 ? <button type="button" className="button button-ghost" onClick={() => setStep((value) => value - 1)}>Back</button> : null}
          {step < 2 ? <button type="button" className="button button-primary" onClick={() => setStep((value) => value + 1)}>{step === 0 ? 'Begin the moment' : 'See the promise'} <Icon name="arrow-right" /></button> : <button type="button" className="button button-primary" onClick={() => setStep(0)}>Start again <Icon name="arrow-right" /></button>}
        </div>
      </div>
    </DemoCard>
  );
}

export function AnniversaryDemo({ content, accent }: DemoProps) {
  const [page, setPage] = useState(0);
  const pages = [content.memory, content.secondMemory, content.note];
  return (
    <DemoCard accent={accent} className="anniversary-demo anniversary-album">
      <DemoImage src="/images/template-anniversary-letter.jpg" alt="A note beside a vintage photo album" />
      <div className="demo-copy">
        <p className="eyebrow">Our album for {content.recipient}</p>
        <h2>All the little moments<br /><em>that made us.</em></h2>
        <div className="album-page demo-disclosure" key={page} aria-live="polite">
          <span className="album-page-number">Memory {page + 1} of 3</span>
          <p className={page === 2 ? 'handwritten' : ''}>{pages[page]}</p>
        </div>
        <div className="demo-pagination">
          <button type="button" className="button button-secondary button-sm" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</button>
          <button type="button" className="button button-primary button-sm" onClick={() => setPage(page === 2 ? 0 : page + 1)}>{page === 2 ? 'Read again' : 'Next memory'} <Icon name="arrow-right" /></button>
        </div>
        {page === 2 ? <CopyMemoryButton text={`${content.memory} ${content.secondMemory} ${content.note}`} label="Copy our memory" /> : null}
      </div>
    </DemoCard>
  );
}

export function ForgivenessDemo({ content, accent }: DemoProps) {
  const [open, setOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const steps = [
    { label: 'Name it', text: content.apology },
    { label: 'Own your part', text: content.promise },
    { label: 'Choose what comes next', text: content.hope },
  ];
  return (
    <DemoCard accent={accent} className="forgiveness-demo">
      <DemoImage src="/images/template-forgiveness-letter.jpg" alt="A paper note with a pressed blue flower" />
      <div className="demo-copy">
        <p className="eyebrow">A note for {content.recipient}</p>
        <h2>A gentle<br /><em>way back.</em></h2>
        <p>Some apologies need room to breathe. Open this one and take it one honest step at a time.</p>
        <button type="button" className="button button-primary" aria-expanded={open} aria-controls="forgiveness-note" onClick={() => setOpen((value) => !value)}>
          {open ? 'Close the apology' : 'Open the apology'} <Icon name={open ? 'close' : 'flower'} />
        </button>
        {open ? (
          <div id="forgiveness-note" className="forgiveness-note demo-disclosure">
            <div className="forgiveness-steps">
              {steps.map((step, index) => (
                <div className={`forgiveness-step ${activeStep === index ? 'active' : ''}`} key={step.label}>
                  <button type="button" aria-expanded={activeStep === index} aria-controls={`forgiveness-step-${index}`} onClick={() => setActiveStep(index)}>
                    <span>{index + 1}</span>{step.label}<Icon name="chevron-down" />
                  </button>
                  {activeStep === index ? <div id={`forgiveness-step-${index}`} className="forgiveness-step-panel demo-disclosure"><p>{step.text}</p></div> : null}
                </div>
              ))}
            </div>
            <CopyMemoryButton text={`${content.apology} ${content.promise} ${content.hope}`} label="Copy this apology" />
          </div>
        ) : null}
      </div>
    </DemoCard>
  );
}

export function LoveLetterDemo({ content, accent }: DemoProps) {
  const [page, setPage] = useState(0);
  const pages = [content.opening, content.middle, content.closing];
  return (
    <DemoCard accent={accent} className="love-letter-demo">
      <div className="love-letter-visual"><DemoImage src="/images/template-love-letter.jpg" alt="A ribboned love letter" /><span className="love-letter-seal" aria-hidden="true"><Icon name="heart" /></span></div>
      <div className="demo-copy love-letter-copy">
        <p className="eyebrow">A letter for {content.recipient}</p>
        <h2>Words worth<br /><em>keeping.</em></h2>
        <div className="love-letter-paper demo-disclosure" key={page} aria-live="polite">
          <span className="love-letter-page-number">Page {page + 1} of 3</span>
          <p>{pages[page]}</p>
          <span className="handwritten">{page === 2 ? 'Always, with love.' : 'Keep reading…'}</span>
        </div>
        <div className="demo-pagination">
          <button type="button" className="button button-secondary button-sm" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous page</button>
          <button type="button" className="button button-primary button-sm" onClick={() => setPage(page === 2 ? 0 : page + 1)}>{page === 2 ? 'Read again' : 'Next page'} <Icon name="arrow-right" /></button>
        </div>
        {page === 2 ? <CopyMemoryButton text={`${content.opening} ${content.middle} ${content.closing}`} label="Copy this letter" /> : null}
      </div>
    </DemoCard>
  );
}

export function FriendshipDemo({ content, accent }: DemoProps) {
  const [index, setIndex] = useState(0);
  const notes = [
    { label: 'The laugh', text: content.laugh },
    { label: 'The listener', text: content.listen },
    { label: 'The reminder', text: content.remember },
  ];
  return (
    <DemoCard accent={accent} className="friendship-demo friendship-shuffle">
      <DemoImage src="/images/template-friendship-note.jpg" alt="Friends laughing together with paper hearts" />
      <div className="demo-copy">
        <p className="eyebrow">A pocketful of you, for {content.recipient}</p>
        <h2>You make it<br /><em>brighter.</em></h2>
        <div className="friendship-joy demo-disclosure" key={index} aria-live="polite">
          <span className="handwritten">{notes[index].label}</span>
          <blockquote>“{notes[index].text}”</blockquote>
        </div>
        <button type="button" className="button button-primary" onClick={() => setIndex((value) => (value + 1) % notes.length)}>Shuffle the joy <Icon name="sparkles" /></button>
        <div className="friendship-dots" aria-label={`Friendship note ${index + 1} of ${notes.length}`}>
          {notes.map((note, noteIndex) => <span key={note.label} className={noteIndex === index ? 'active' : ''} />)}
        </div>
      </div>
    </DemoCard>
  );
}

export function CongratulationsDemo({ content, accent }: DemoProps) {
  const [celebration, setCelebration] = useState(0);
  const [celebrated, setCelebrated] = useState(false);
  function launch() {
    setCelebrated(true);
    setCelebration((value) => value + 1);
  }
  return (
    <DemoCard accent={accent} className="congratulations-demo">
      <div className="congratulations-visual">
        <DemoImage src="/images/template-congratulations.jpg" alt="A golden trophy and colorful confetti" />
        <span className="congratulations-star" aria-hidden="true"><Icon name="star" /></span>
      </div>
      <div className="demo-copy">
        <p className="eyebrow">Big news for {content.recipient}</p>
        <h2>{content.achievement}</h2>
        <button type="button" className="button button-primary" aria-expanded={celebrated} aria-controls="congratulations-message" onClick={launch}>
          {celebrated ? 'Celebrate again' : 'Launch the confetti'} <Icon name="sparkles" />
        </button>
        {celebrated ? <div id="congratulations-message" className="congratulations-message demo-disclosure" key={celebration}><Confetti count={24} /><p>{content.message}</p></div> : null}
        <span className="sr-only" aria-live="polite">{celebrated ? `Confetti launched for ${content.recipient}.` : ''}</span>
      </div>
    </DemoCard>
  );
}

export function SurpriseDemo({ content, accent }: DemoProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const choices = [
    { label: 'Blue ribbon', text: content.first, className: 'blue' },
    { label: 'Golden ribbon', text: content.second, className: 'gold' },
    { label: 'Rose ribbon', text: content.third, className: 'rose' },
  ];
  return (
    <DemoCard accent={accent} className="surprise-demo">
      <div className="surprise-visual"><DemoImage src="/images/template-surprise-box.jpg" alt="An open gift box with a ribbon and stars" /><span className="surprise-gift" aria-hidden="true"><Icon name="gift" /></span></div>
      <div className="demo-copy">
        <p className="eyebrow">A surprise for {content.recipient}</p>
        <h2>Pick a little<br /><em>magic.</em></h2>
        <p>{content.clue}</p>
        <div className="surprise-choices" aria-label="Choose a ribbon">
          {choices.map((choice, index) => <button type="button" key={choice.label} className={`surprise-choice ${choice.className} ${selected === index ? 'selected' : ''}`} aria-pressed={selected === index} aria-controls="surprise-reveal" onClick={() => setSelected(index)}><span aria-hidden="true" />{choice.label}</button>)}
        </div>
        {selected !== null ? <div id="surprise-reveal" className="surprise-reveal demo-disclosure" key={selected}><span className="handwritten">{choices[selected].label}</span><p>{choices[selected].text}</p><p className="surprise-keep">{content.keep}</p><CopyMemoryButton text={`${choices[selected].text} ${content.keep}`} label="Copy this surprise" /></div> : null}
      </div>
    </DemoCard>
  );
}
