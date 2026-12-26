import { ButtonLink } from '@/components/ui/button-link';
import { Icon } from '@/components/ui/icon';
import { Reveal } from '@/components/motion/reveal';
import { homepageContent } from '@/lib/content/homepage';
import type { TemplateCategoryOption, TemplateSummary } from '@/lib/templates/types';
import { FaqAccordion } from './faq-accordion';
import { HeroVisual } from './hero-visual';
import { TemplateCard } from './template-card';
import { TemplateExplorer } from './template-explorer';

export function Hero() {
  const content = homepageContent.hero;
  return (
    <section id="top" className="hero-section">
      <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
      <div className="site-container hero-layout">
        <Reveal className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" />{content.eyebrow}</p>
          <h1>{content.title} <br /><em>{content.titleAccent}</em></h1>
          <p className="hero-description">{content.description}</p>
          <div className="hero-actions"><ButtonLink href={content.primaryCta.href} size="lg" icon="arrow-right">{content.primaryCta.label}</ButtonLink><ButtonLink href={content.secondaryCta.href} variant="secondary" size="lg" icon="play">{content.secondaryCta.label}</ButtonLink></div>
          <div className="hero-assurance"><span><Icon name="check" /> No sign-up to explore</span><span><Icon name="heart" /> Made for the heart</span></div>
        </Reveal>
        <Reveal className="hero-visual-wrap" delay={0.12}><HeroVisual /></Reveal>
      </div>
      <div className="site-container hero-bottom-note"><span className="handwritten">For the big questions & the tiny joys.</span><span className="hero-scroll-cue">Scroll to find your feeling <Icon name="arrow-right" /></span></div>
    </section>
  );
}

export function Featured({ templates }: { templates: TemplateSummary[] }) {
  const featured = templates.filter((template) => template.featured).slice(0, 4);
  return (
    <section className="section featured-section">
      <div className="site-container">
        <Reveal className="section-heading featured-heading"><div><p className="eyebrow">{homepageContent.featured.eyebrow}</p><h2>{homepageContent.featured.title}</h2></div><p>{homepageContent.featured.description}</p></Reveal>
        <div className="featured-grid">{featured.map((template, index) => <TemplateCard key={template.id} template={template} index={index} featured />)}</div>
        <Reveal className="featured-footer"><span className="handwritten">A starting point, not a finished story.</span><ButtonLink href="/templates" variant="ghost" icon="arrow-right">See every template</ButtonLink></Reveal>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section className="section how-section">
      <div className="site-container">
        <Reveal className="section-heading centered-heading"><p className="eyebrow">{homepageContent.howItWorks.eyebrow}</p><h2>{homepageContent.howItWorks.title}</h2></Reveal>
        <div className="steps-grid">{homepageContent.howItWorks.steps.map((step, index) => <Reveal key={step.number} delay={index * 0.08} className="step-item"><span className="step-number">{step.number}</span><div className="step-icon"><Icon name={index === 0 ? 'sparkles' : index === 1 ? 'palette' : 'share'} /></div><h3>{step.title}</h3><p>{step.description}</p>{index < homepageContent.howItWorks.steps.length - 1 ? <span className="step-connector" aria-hidden="true" /> : null}</Reveal>)}</div>
      </div>
    </section>
  );
}

export function Benefits() {
  return (
    <section className="section benefits-section">
      <div className="site-container benefits-layout">
        <Reveal className="benefits-quote"><p className="eyebrow">{homepageContent.benefits.eyebrow}</p><h2>{homepageContent.benefits.title}</h2><blockquote>“{homepageContent.benefits.quote}”</blockquote><span className="handwritten">That’s the whole idea.</span><div className="benefits-flower" aria-hidden="true"><Icon name="flower" /></div></Reveal>
        <div className="benefits-list">{homepageContent.benefits.items.map((item, index) => <Reveal key={item.title} delay={index * 0.07} className="benefit-item"><span className="benefit-number">0{index + 1}</span><div><h3>{item.title}</h3><p>{item.description}</p></div></Reveal>)}</div>
      </div>
    </section>
  );
}

export function PricingPreview() {
  const content = homepageContent.pricing;
  return (
    <section id="pricing" className="section pricing-section">
      <div className="site-container">
        <Reveal className="section-heading centered-heading"><p className="eyebrow">{content.eyebrow}</p><h2>{content.title}</h2><p>{content.description}</p></Reveal>
        <div className="pricing-grid">{content.plans.map((plan) => <Reveal key={plan.id} className={`price-card ${plan.featured ? 'price-card-featured' : ''}`}>{plan.featured ? <span className="price-ribbon">Most loved</span> : null}<p className="price-name">{plan.name}</p><div className="price-amount">{plan.price}<span>/ one-time</span></div><p className="price-duration"><Icon name="clock" />{plan.duration} of editing access</p><p>{plan.description}</p><span className="price-check"><Icon name="check" /> Editing access after verified payment</span><span className="price-check"><Icon name="check" /> Publish while access is active</span></Reveal>)}</div>
        <Reveal className="pricing-footer"><p>{content.note}</p><ButtonLink href="/signup" variant="secondary" icon="arrow-right">Create your account</ButtonLink></Reveal>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section className="section faq-section">
      <div className="site-container faq-layout"><Reveal className="faq-heading"><p className="eyebrow">{homepageContent.faq.eyebrow}</p><h2>{homepageContent.faq.title}</h2><p>Good to know before you begin.</p><span className="handwritten">No silly questions here.</span></Reveal><Reveal delay={0.1}><FaqAccordion items={homepageContent.faq.items} /></Reveal></div>
    </section>
  );
}

export function LandingSections({ templates, categories }: { templates: TemplateSummary[]; categories?: readonly TemplateCategoryOption[] }) {
  return <><Hero /><Featured templates={templates} /><TemplateExplorer templates={templates} categories={categories} /><HowItWorks /><Benefits /><PricingPreview /><Faq /></>;
}
