'use client';

import Hero from './Hero';
import { About, Marquee } from './Sections';
import { Collection } from './Collection';
import { Impact } from './Impact';
import { Training } from './Training';
import { Gallery, News } from './Gallery';
import { Placement } from './Placement';
import { Partners } from './Partners';
import { Workwear } from './Workwear';
import { WhyUs } from './WhyUs';
import { Contact } from './Contact';
import { Categories, CustomBand, ManufacturingSteps, Testimonials } from './Platform';

/** The home page: a tour of the whole hub, each part leading to its own page. */
export default function HomeSections() {
  return (
    <>
      <Hero />
      <Marquee />
      <About />
      <Categories />
      <Collection />
      <ManufacturingSteps compact />
      <Workwear />
      <CustomBand />
      <WhyUs />
      <Training />
      <Placement />
      <Impact />
      <Gallery />
      <Partners />
      <Testimonials />
      <News />
      <Contact />
    </>
  );
}
