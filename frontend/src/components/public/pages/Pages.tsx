'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, BadgeCheck, ClipboardCheck, Cog, Gauge, Leaf, ShieldCheck, Users } from 'lucide-react';
import { useSite } from '../SiteContext';
import { PageHero } from '../PublicShell';
import Reveal from '../Reveal';
import { Tilt } from '../Cinema';
import { About } from '../Sections';
import { Vision } from '../Vision';
import { WhyUs } from '../WhyUs';
import { Partners } from '../Partners';
import { Production } from '../Production';
import { Workwear } from '../Workwear';
import { Collection } from '../Collection';
import { Admissions, Training } from '../Training';
import { Placement } from '../Placement';
import { Impact } from '../Impact';
import { Gallery, News } from '../Gallery';
import { Careers } from '../Careers';
import { Contact } from '../Contact';
import { CustomBand, Faq, ManufacturingSteps, Testimonials } from '../Platform';

const em = (s: string) => s.split('*').map((p, i) => (i % 2 ? <em key={i}>{p}</em> : p));

/** Facts that still need the client's confirmation are shown with a visible marker. */
function Pending() {
  const { tx } = useSite();
  return <span className="ml-2 rounded-full bg-[#FFF4DC] px-2 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wider text-[#6B4A00]">{tx('Pending confirmation', 'ማረጋገጫ በመጠበቅ ላይ')}</span>;
}

export function AboutPage() {
  const { tx } = useSite();
  const facts: [string, string, boolean][] = [
    [tx('Founded by', 'መሥራች'), 'Dr. Senait Mario', false],
    [tx('Location', 'አድራሻ'), tx('Wolaita Sodo, South Ethiopia', 'ወላይታ ሶዶ፣ ደቡብ ኢትዮጵያ'), false],
    [tx('Pillars', 'ምሰሶዎች'), tx('Manufacturing & commerce · Skills & youth · Enterprise', 'ማምረት እና ንግድ · ክህሎት እና ወጣቶች · ድርጅት'), false],
    [tx('Year established', 'የተመሠረተበት ዓመት'), '[·]', true],
    [tx('Production floor & capacity', 'የማምረቻ ቦታ እና አቅም'), '[·]', true],
    [tx('Employees & trainees', 'ሠራተኞች እና ሠልጣኞች'), '[·]', true],
    [tx('Licenses & certifications', 'ፈቃዶች እና ማረጋገጫዎች'), '[·]', true],
  ];
  return (
    <>
      <PageHero eyebrow={tx('About us', 'ስለ እኛ')} image="/images/damarios-building.jpg"
        title={tx('A garment manufacturing and skills development hub.', 'የአልባሳት ማምረቻ እና የክህሎት ልማት ማዕከል።')}
        body={tx('Connecting production, innovation, markets and opportunity, from Wolaita Sodo to customers across Ethiopia and abroad.', 'ምርትን፣ ፈጠራን፣ ገበያን እና ዕድልን በማገናኘት፣ ከወላይታ ሶዶ እስከ ኢትዮጵያ እና ውጭ አገር ደንበኞች።')} />
      <About />
      <Vision />
      <section className="section">
        <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.2fr]">
          <Reveal>
            <Tilt max={5}><div className="relative aspect-[4/5] overflow-hidden rounded-2xl"><Image src="/images/founder-senait-wolaita.jpg" alt="Dr. Senait Mario" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" /></div></Tilt>
          </Reveal>
          <Reveal delay={0.1} className="flex flex-col gap-6">
            <p className="eyebrow text-teal">{tx('At a glance', 'በጨረፍታ')}</p>
            <h2 className="h2">{em(tx('Built in Wolaita, for *Ethiopia* and the world.', 'በወላይታ የተገነባ፣ ለ*ኢትዮጵያ* እና ለዓለም።'))}</h2>
            <dl className="divide-y divide-ivory-line border-y border-ivory-line">
              {facts.map(([k, v, pending]) => (
                <div key={k} className="grid grid-cols-[170px_1fr] gap-4 py-3.5 text-[15px]"><dt className="font-semibold">{k}</dt><dd className="text-muted">{v}{pending && <Pending />}</dd></div>
              ))}
            </dl>
            <p className="text-sm text-muted">{tx('Figures marked “pending confirmation” are filled in from the admin once confirmed by management.', '“ማረጋገጫ በመጠበቅ ላይ” የተባሉት መረጃዎች በአስተዳደሩ ሲረጋገጡ ይሞላሉ።')}</p>
          </Reveal>
        </div>
      </section>
      <WhyUs />
      <Partners />
    </>
  );
}

export function ManufacturingPage() {
  const { tx } = useSite();
  const quality = [
    { icon: ClipboardCheck, h: tx('Five inspection points', 'አምስት የፍተሻ ቦታዎች'), d: tx('Fabric on arrival, cutting, in-line sewing, finishing and a final AQL inspection before packing.', 'ጨርቅ ሲደርስ፣ መቁረጥ፣ በስፌት መስመር፣ ማጠናቀቅ እና ከማሸግ በፊት የመጨረሻ ፍተሻ።') },
    { icon: ShieldCheck, h: tx('Rework, never hidden', 'ማስተካከያ፣ መደበቅ የለም'), d: tx('Rejected pieces are recorded with the defect and the corrective action, reworked and inspected again.', 'ያላለፉ ልብሶች ከጉድለቱ እና ከማስተካከያው ጋር ተመዝግበው ይስተካከላሉ እና እንደገና ይፈተሻሉ።') },
    { icon: Gauge, h: tx('Live production tracking', 'የቀጥታ ምርት ክትትል'), d: tx('Every production order shows cut, sewn, finished, inspected and packed pieces, day by day.', 'እያንዳንዱ የምርት ትዕዛዝ የተቆረጡ፣ የተሰፉ፣ የተጠናቀቁ፣ የተፈተሹ እና የታሸጉ ልብሶችን በየቀኑ ያሳያል።') },
    { icon: Leaf, h: tx('Less waste', 'አነስተኛ ብክነት'), d: tx('Materials are calculated per garment and issued against each order, so offcuts and wastage are measured.', 'ጥሬ ዕቃዎች በልብስ ተሰልተው ለእያንዳንዱ ትዕዛዝ ይወጣሉ፤ ብክነቱም ይለካል።') },
  ];
  const capacity: [typeof Cog, string, string][] = [
    [Cog, tx('Industrial machines', 'የኢንዱስትሪ ማሽኖች'), tx('Lockstitch, overlock, buttonhole, cutting, pressing and embroidery', 'ሎክስቲች፣ ኦቨርሎክ፣ ቁልፍ ቀዳዳ፣ መቁረጫ፣ መተኮሻ እና ጥልፍ')],
    [Users, tx('Production lines', 'የምርት መስመሮች'), tx('Uniforms & workwear line, fashion & retail line', 'የዩኒፎርም እና የሥራ ልብስ መስመር፣ የፋሽን መስመር')],
    [BadgeCheck, tx('Monthly capacity', 'ወርሃዊ አቅም'), '[·]'],
  ];
  return (
    <>
      <PageHero eyebrow={tx('Manufacturing', 'ማምረት')} image="/images/damarios-garment-production-center03.jpg"
        title={tx('Modern garment production, made accountable.', 'ዘመናዊ የአልባሳት ምርት፣ በተጠያቂነት።')}
        body={tx('From pattern to packed carton, every order is planned, costed, inspected and tracked in our own production system.', 'ከፓተርን እስከ ታሸገ ካርቶን፣ እያንዳንዱ ትዕዛዝ በራሳችን የምርት ሥርዓት ይታቀዳል፣ ወጪው ይሰላል፣ ይፈተሻል እና ይከታተላል።')}>
        <Link href="/custom-orders" className="btn btn-gold">{tx('Request a quote', 'ዋጋ ይጠይቁ')}</Link>
        <Link href="/products" className="btn btn-ghost">{tx('Explore products', 'ምርቶችን ይመልከቱ')}</Link>
      </PageHero>
      <ManufacturingSteps />
      <section id="quality" className="section">
        <div className="wrap">
          <Reveal className="mb-10"><p className="eyebrow text-teal">{tx('Quality control', 'የጥራት ቁጥጥር')}</p><h2 className="h2 max-w-[760px]">{em(tx('Quality is checked at *every* stage, not only at the end.', 'ጥራት በመጨረሻ ብቻ ሳይሆን በ*እያንዳንዱ* ደረጃ ይፈተሻል።'))}</h2></Reveal>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {quality.map((q, i) => (
              <Reveal key={q.h} delay={i * 0.06}><div className="card flex h-full flex-col gap-3 p-6"><q.icon className="h-7 w-7 text-teal" strokeWidth={1.5} /><h3 className="font-serif text-2xl">{q.h}</h3><p className="text-[15px] leading-relaxed text-muted">{q.d}</p></div></Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="section bg-ivory-warm">
        <div className="wrap grid items-center gap-12 lg:grid-cols-2">
          <Reveal><Tilt max={5}><div className="relative aspect-[5/4] overflow-hidden rounded-2xl"><Image src="/images/damarios-garment-production-center01.jpg" alt={tx('Machine operators at work', 'በሥራ ላይ ያሉ የማሽን ኦፕሬተሮች')} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" /></div></Tilt></Reveal>
          <Reveal delay={0.1} className="flex flex-col gap-6">
            <p className="eyebrow text-teal">{tx('Capacity', 'አቅም')}</p>
            <h2 className="h2">{em(tx('Machines, lines and *people*.', 'ማሽኖች፣ መስመሮች እና *ሰዎች*።'))}</h2>
            <ul className="flex flex-col gap-4">
              {capacity.map(([Icon, h, d]) => <li key={h} className="flex gap-4"><Icon className="mt-1 h-6 w-6 flex-none text-teal" strokeWidth={1.5} /><span><span className="block font-semibold">{h}</span><span className="text-muted">{d}{d === '[·]' && <Pending />}</span></span></li>)}
            </ul>
          </Reveal>
        </div>
      </section>
      <Production />
      <Workwear />
      <Collection />
      <CustomBand />
    </>
  );
}

export function TrainingPage() {
  const { tx } = useSite();
  return (
    <>
      <PageHero eyebrow={tx('Skills training', 'የክህሎት ስልጠና')} image="/images/hero-training.jpg"
        title={tx('Practical skills, a certificate, and a path to work.', 'ተግባራዊ ክህሎት፣ ሰርተፊኬት እና የሥራ መንገድ።')}
        body={tx('Hands-on courses in garment production, pattern making, quality control and design, taught inside a working factory, with placement support for graduates.', 'በሚሠራ ፋብሪካ ውስጥ በአልባሳት ምርት፣ በፓተርን፣ በጥራት ቁጥጥር እና በዲዛይን ተግባራዊ ኮርሶች፣ ለምሩቃን የሥራ ምደባ ድጋፍ ጋር።')}>
        <a href="#apply" className="btn btn-gold">{tx('Apply for training', 'ለስልጠና ያመልክቱ')}</a>
        <Link href="/track?tab=certificate" className="btn btn-ghost">{tx('Verify a certificate', 'ሰርተፊኬት ያረጋግጡ')}</Link>
      </PageHero>
      <Training />
      <section className="section bg-ivory-warm">
        <div className="wrap">
          <Reveal className="mb-10"><p className="eyebrow text-teal">{tx('Your journey', 'ጉዞዎ')}</p><h2 className="h2">{em(tx('From application to *employment*.', 'ከማመልከቻ እስከ *ሥራ*።'))}</h2></Reveal>
          <ol className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[tx('Apply online', 'በመስመር ላይ ያመልክቱ'), tx('Interview & acceptance', 'ቃለ መጠይቅ እና ተቀባይነት'), tx('Enroll in a class', 'በክፍል ይመዝገቡ'), tx('Theory & practice, attendance tracked', 'ንድፈ ሐሳብ እና ተግባር'), tx('Assessment & certificate', 'ምዘና እና ሰርተፊኬት'), tx('Job placement', 'የሥራ ምደባ')].map((s, i) => (
              <Reveal key={s} delay={i * 0.05}><li className="flex h-full flex-col gap-3 rounded-2xl bg-white p-5"><span className="font-display text-sm text-teal">{String(i + 1).padStart(2, '0')}</span><span className="font-semibold leading-snug">{s}</span></li></Reveal>
            ))}
          </ol>
        </div>
      </section>
      <Admissions />
      <Placement />
      <Faq title={tx('Training questions', 'የስልጠና ጥያቄዎች')} items={[
        [tx('Who can apply?', 'ማን ማመልከት ይችላል?'), tx('Young people and adults aged 16 and over. Each course lists its own education requirement and application deadline.', 'ዕድሜያቸው 16 እና ከዚያ በላይ የሆኑ ወጣቶች እና አዋቂዎች። እያንዳንዱ ኮርስ የራሱ የትምህርት መስፈርት እና የማመልከቻ ቀን አለው።')],
        [tx('How much does it cost?', 'ምን ያህል ያስከፍላል?'), tx('Fees are shown on each course and can be paid in instalments by telebirr, CBE Birr or bank. Ask us about sponsored places.', 'ክፍያው በእያንዳንዱ ኮርስ ላይ ይታያል፤ በክፍል በቴሌብር፣ በሲቢኢ ብር ወይም በባንክ መክፈል ይቻላል።')],
        [tx('Do I get a certificate?', 'ሰርተፊኬት አገኛለሁ?'), tx('Yes. Trainees who pass the theory and practical assessments receive a Damario’s certificate with a number anyone can verify on this site.', 'አዎ። የንድፈ ሐሳብ እና የተግባር ምዘናዎችን ያለፉ ሠልጣኞች ማንም በዚህ ድረ ገጽ ሊያረጋግጠው የሚችል ቁጥር ያለው ሰርተፊኬት ያገኛሉ።')],
        [tx('Will you help me find a job?', 'ሥራ እንዳገኝ ትረዱኛላችሁ?'), tx('Graduates join our placement list. We refer them to employers in Ethiopia and abroad, and to our own production lines.', 'ምሩቃን በምደባ ዝርዝራችን ይካተታሉ። በኢትዮጵያ እና በውጭ አገር ላሉ ቀጣሪዎች እና ለራሳችን የምርት መስመሮች እንልካቸዋለን።')],
        [tx('Can I follow my progress?', 'ሂደቴን መከታተል እችላለሁ?'), tx('Enrolled trainees get an account to see attendance, assessment results, fee balance and certificate status.', 'የተመዘገቡ ሠልጣኞች መገኘትን፣ ውጤትን፣ የክፍያ ቀሪን እና የሰርተፊኬት ሁኔታን የሚያዩበት መለያ ያገኛሉ።')],
      ]} />
      <Testimonials />
    </>
  );
}

export function ImpactPage() {
  const { tx } = useSite();
  return (
    <>
      <PageHero eyebrow={tx('Our impact', 'ተጽዕኖአችን')} image="/images/gallery-1.jpg"
        title={tx('Jobs, skills and local value, measured.', 'ሥራ፣ ክህሎት እና የአካባቢ እሴት፣ በመለኪያ።')}
        body={tx('Figures on this page come from the management system once operations start. Until then they are shown as targets or placeholders.', 'በዚህ ገጽ ያሉ አሃዞች ሥራ ሲጀመር ከአስተዳደር ሥርዓቱ ይመጣሉ። እስከዚያው እንደ ዕቅድ ወይም ቦታ ያዥ ይታያሉ።')} />
      <Impact />
      <Gallery />
      <Partners />
      <Testimonials />
    </>
  );
}

export function NewsPage() {
  const { tx } = useSite();
  return (
    <>
      <PageHero eyebrow={tx('News & insights', 'ዜና እና ዕይታዎች')} title={tx('What is happening at Damario’s.', 'በዳማሪዮስ ምን እየሆነ ነው።')} body={tx('Intakes, new products, partnerships and stories from the production floor.', 'ምዝገባዎች፣ አዳዲስ ምርቶች፣ አጋርነቶች እና ከማምረቻው ታሪኮች።')} />
      <News />
      <Careers />
    </>
  );
}

export function ContactPage() {
  const { tx } = useSite();
  return (
    <>
      <PageHero eyebrow={tx('Contact us', 'ያግኙን')} title={tx('Talk to our team.', 'ቡድናችንን ያነጋግሩ።')} body={tx('Sales and production, training admissions, partnerships and suppliers. We reply in English or Amharic.', 'ሽያጭ እና ምርት፣ የስልጠና ምዝገባ፣ አጋርነት እና አቅራቢዎች። በእንግሊዝኛ ወይም በአማርኛ እንመልሳለን።')}>
        <Link href="/custom-orders" className="btn btn-gold">{tx('Request a quote', 'ዋጋ ይጠይቁ')} <ArrowRight className="h-4 w-4" /></Link>
        <Link href="/track" className="btn btn-ghost">{tx('Track an order', 'ትዕዛዝ ይከታተሉ')}</Link>
      </PageHero>
      <Contact />
    </>
  );
}
