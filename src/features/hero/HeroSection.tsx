import type { RefObject } from 'react';
import { HeroSplitSequence } from '../../components/SplitText.jsx';
import { TagStage3D } from '../../components/ThreeStage.jsx';
import { DomRefractSurface } from '../../components/DomRefractSurface.jsx';

export interface HeroSectionProps {
  heroShowcaseRef: RefObject<HTMLDivElement | null>;
}

export function HeroSection({ heroShowcaseRef }: HeroSectionProps) {
  return (
    <section className="hero" id="top" aria-labelledby="hero-heading">
      <div className="hero-fullbleed-grid">
        <DomRefractSurface className="hero-copy-refract">
          <div className="hero-copy">
            <HeroSplitSequence
              lines={['SMALL TAGS', 'CLEARER INSTRUCTIONS']}
              subtitle="Twelve reusable prompt tags you can add to your bag, combine, and copy in one click."
            />
          </div>
        </DomRefractSurface>

        <div className="hero-showcase" ref={heroShowcaseRef}>
          <TagStage3D
            tagId="HERO"
            radius={0}
            isHero
            className="hero-stage"
            ariaLabel="Interactive 4-stage Tiny Tags 3D prism"
          />
        </div>
      </div>
    </section>
  );
}
