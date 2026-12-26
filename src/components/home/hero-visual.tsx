import Image from 'next/image';
import { Icon } from '@/components/ui/icon';
import { homepageContent } from '@/lib/content/homepage';

export function HeroVisual() {
  return (
    <div className="hero-visual" aria-label={homepageContent.hero.imageAlt}>
      <div className="hero-image-backdrop" />
      <div className="hero-image-wrap hero-image-enter">
        <Image src={homepageContent.hero.image} alt={homepageContent.hero.imageAlt} fill priority sizes="(max-width: 900px) 90vw, 44vw" />
      </div>
      <div className="hero-note-card glass hero-note-enter">
        <span className="hero-note-icon"><Icon name="heart" /></span>
        <div><span>For someone special</span><p className="handwritten">{homepageContent.hero.note}</p></div>
      </div>
      <div className="hero-share-card glass hero-share-enter">
        <span className="hero-share-icon"><Icon name="share" /></span>
        <div><strong>{homepageContent.hero.badge}</strong><span>Link it. QR it. Make their day.</span></div>
      </div>
      <span className="hero-spark hero-spark-one" aria-hidden="true"><Icon name="sparkles" /></span>
      <span className="hero-spark hero-spark-two" aria-hidden="true"><Icon name="star" /></span>
    </div>
  );
}
