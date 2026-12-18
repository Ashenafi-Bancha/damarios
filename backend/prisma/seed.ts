/**
 * Seeds the database.
 * Always: the owner account, role permissions, settings, website text, and the starter content the public site shows
 * (products, courses, gallery, news) when those are still empty.
 * The admin's business records (orders, customers, staff, students, stock, finance…) start empty.
 * Made-up demo records for those are added only with SEED_SAMPLE=true.
 * Run with: npm run db:seed
 *
 * With --first-run (used by the deploy's release step) it does nothing once the database has any account,
 * so later deploys never touch live data.
 */
import 'dotenv/config';

process.env.TZ = process.env.TZ || 'Africa/Addis_Ababa';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role, TrainingDept } from '@prisma/client';
import { DEFAULT_PERMISSIONS } from '../src/lib/modules';

/** The first hero headline: replaced by the new positioning unless it was edited in the admin. */
const OLD_HERO = { en: 'Heritage we *weave*. Skills we *pass on*.', am: 'ቅርሳችንን *እንሸምናለን*። ክህሎትን *እናስተላልፋለን*።' };

const prisma = new PrismaClient();

/** Website text for each section. Words between *stars* show in gold italics. */
const CONTENT: Record<string, [string, string]> = {
  hero: ['Creating quality *garments*. Building *skills*. Empowering *opportunities*.', 'A garment manufacturing and skills development hub in Wolaita Sodo, Ethiopia, connecting production, innovation, markets and opportunity.'],
  about: ['Ethiopian weaving, *made modern*.', 'Ethiopia has a rich weaving heritage and a great potential that is still largely untapped. Damario’s Apparel Hub was founded to take this beautiful, overlooked handcraft to a higher level by blending it with modern design. Working with the natural talent and skill of local weavers, we make quality products that meet today’s fashion, and our training center passes these skills on to the next generation. Our work keeps our cultural heritage alive, creates better jobs and income for our artisans, and carries Ethiopia’s name onto the international stage.'],
  vision: ['From the loom *to the world*.', 'Our vision is to transform Ethiopia’s under-valued weaving sector into a modern, high-quality creative industry that is ready for the international market.'],
  workwear: ['Made to order, *any complexity*.', 'We specialize in custom-made garments of any complexity, from everyday workwear to specialist uniforms, produced to order for businesses and institutions.'],
  why: ['Built to *last*.', ''],
  impact: ['Made in Wolaita. *Built for the future.*', 'Clothing is one of our most basic needs, after food and shelter. Making it here, from Ethiopian cotton and Wolaita’s weaving heritage, keeps jobs, skills and pride at home. Damario’s Apparel Hub is part of Ethiopia’s move from an agriculture-led to an industry-led economy, and from imported clothing to Made in Ethiopia.'],
  partners: ['Grow *with us*.', 'Cotton farmers, fabric and accessory suppliers, service providers, investors and development partners: Damario’s is building a garment industry in Wolaita Sodo, and we are looking for partners to grow with.'],
  production: ['Made in Wolaita Sodo, *for the world*.', 'Two production lines under one roof: garments and Ethiopian spices, for local customers and international buyers.'],
  garments: ['Garments for local & international markets', 'Ethiopian handwoven fabric and Wolaita dinguza, made into modern garments for local, international and diaspora customers. Quality checked at every step, with capacity for bulk and export orders.'],
  spices: ['Ethiopian spices, cleaned, ground & packed', '[Which spices, how they are sourced and processed.] Packed in retail and wholesale sizes for shops, restaurants and export.'],
  enquiry: ['Buy from *Damario’s*.', 'Shops, restaurants, distributors, international buyers and the Ethiopian diaspora: tell us what you need and we will send a quotation.'],
  training: ['Learn a skill. *Build a future.*', 'Hands-on training by working professionals, in real workshops, with a certificate at the end.'],
  'dept-fashion': ['Fashion design', 'From drawing and pattern making to cutting, sewing and finishing. Students practise in our own garment workshop.'],
  'dept-culinary': ['Culinary arts', 'Ethiopian and international cooking, baking and kitchen hygiene, with practice in a real training kitchen.'],
  'dept-beauty': ['Beautification', 'Professional makeup, bridal looks, hair cutting, braiding and styling, plus how to run your own salon.'],
  admissions: ['Apply in *four steps*.', 'Next intake: [Date]. Registration fee: ETB [·], payable by Telebirr, CBE Birr or cash.'],
  placement: ['From skills *to careers*.', 'We connect our trained, certified graduates with employers in Ethiopia and abroad: garment factories, hotels, restaurants and salons get skilled, job-ready people, and young people get real work and a future.'],
  gallery: ['Inside *Damario’s*.', ''],
  news: ['Stories from *the center*.', ''],
  contact: ['Visit *Damario’s*.', ''],
};

/** The same sections in Amharic. Sections left out here show in English. */
const CONTENT_AM: Record<string, [string, string]> = {
  hero: ['ጥራት ያላቸው *አልባሳትን* እንሠራለን። *ክህሎትን* እንገነባለን። *ዕድሎችን* እንፈጥራለን።', 'በወላይታ ሶዶ የሚገኝ የአልባሳት ማምረቻ እና የክህሎት ልማት ማዕከል፤ ምርትን፣ ፈጠራን፣ ገበያን እና ዕድልን ያገናኛል።'],
  about: ['ስለ ዳማሪዮስ', 'ኢትዮጵያ በሽመና ጥበብ እጅግ የበለፀገ ታሪክ እና በብዙዎች ዘንድ ያልተነካ ትልቅ እምቅ ሀብት አላት። የእኛ አላማ ይህንን ብዙ ትኩረት ያልተሰጠውን፣ ነገር ግን እጅግ ውብ የሆነውን የእጅ ጥበብ ስራ ከዘመናዊ የዲዛይን ጥበብ ጋር በማዋሃድ ወደ ላቀ ደረጃ ማሳደግ ነው። የአገር ውስጥ ሸማኞችን የተፈጥሮ ታለንት እና ክህሎት በመጠቀም፣ ጥራቱን የጠበቀና የወቅቱን የፋሽን ፍላጎት የሚያሟላ ምርት ለገበያ እናቀርባለን። ይህ ስራ የባህል እሴታችንን ጠብቆ ማቆየት ብቻ ሳይሆን፣ ለባለሙያዎቻችን የተሻለ የስራ እድል እና ገቢ የሚፈጥር፣ እንዲሁም የሀገራችንን ስም በአለም አቀፍ መድረክ የሚያስጠራ የፈጠራ ስራ ነው።'],
  vision: ['ራዕያችን', 'ራዕያችን በኢትዮጵያ በዝቅተኛ ደረጃ የሚታየውን የሽመና ዘርፍ ወደ ዘመናዊ፣ ከፍተኛ ጥራት ያለው እና ለአለም አቀፍ ገበያ የሚመጥን የፈጠራ ኢንዱስትሪ መለወጥ ነው።'],
  workwear: ['በትዕዛዝ የሚሠራ፣ *ውስብስብነቱ ምንም ይሁን*።', 'ውስብስብነታቸው ምንም ቢሆን በትዕዛዝ የሚሠሩ አልባሳትን እናመርታለን፤ ከዕለት ተዕለት የሥራ ልብስ እስከ ልዩ ዩኒፎርሞች ለድርጅቶችና ለተቋማት በትዕዛዝ እናዘጋጃለን።'],
  why: ['እንዲቆይ *የተሠራ*።', ''],
  impact: ['በወላይታ የተመረተ፣ *ለነገ የተገነባ*።', 'ልብስ ከምግብና ከመጠለያ ቀጥሎ መሠረታዊ ፍላጎታችን ነው። ከኢትዮጵያ ጥጥ እና ከወላይታ የሽመና ቅርስ እዚሁ ማምረት ሥራን፣ ክህሎትንና ኩራትን በአገራችን ያስቀራል። ዳማሪዮስ አፓረል ሀብ ኢትዮጵያ ከግብርና መር ወደ ኢንዱስትሪ መር ኢኮኖሚ፣ ከውጭ ከሚገቡ አልባሳት ወደ “በኢትዮጵያ የተሠራ” በምታደርገው ጉዞ ውስጥ አንድ እርምጃ ነው።'],
  partners: ['*አብረን* እንደግ።', 'የጥጥ አርሶ አደሮች፣ የጨርቅና የአክሰሰሪ አቅራቢዎች፣ አገልግሎት ሰጪዎች፣ ባለሀብቶች እና የልማት አጋሮች፦ ዳማሪዮስ በወላይታ ሶዶ የአልባሳት ኢንዱስትሪ እየገነባ ነው፤ አብረውን የሚያድጉ አጋሮችን እንፈልጋለን።'],
  production: ['በወላይታ ሶዶ የተመረተ፣ *ለዓለም*።', 'በአንድ ጣሪያ ሥር ሁለት የምርት ዘርፎች፦ አልባሳት እና የኢትዮጵያ ቅመማ ቅመም፤ ለአገር ውስጥ ደንበኞች እና ለዓለም አቀፍ ገዢዎች።'],
  garments: ['ለአገር ውስጥ እና ለዓለም አቀፍ ገበያ የሚሆኑ አልባሳት', 'የኢትዮጵያ የእጅ ሽመና ጨርቅ እና የወላይታ ዲንጉዛ ወደ ዘመናዊ አልባሳት ተቀይረው ለአገር ውስጥ፣ ለዓለም አቀፍ እና በውጭ ለሚኖሩ ኢትዮጵያውያን ደንበኞች ይቀርባሉ። በእያንዳንዱ ደረጃ ጥራቱ ይፈተሻል፤ ለጅምላ እና ለኤክስፖርት ትዕዛዞች በቂ የማምረት አቅም አለን።'],
  spices: ['የኢትዮጵያ ቅመማ ቅመም፣ የተጣራ፣ የተፈጨ እና የታሸገ', '[የትኞቹ ቅመሞች፣ እንዴት እንደሚገኙ እና እንደሚዘጋጁ።] ለሱቆች፣ ለምግብ ቤቶች እና ለኤክስፖርት በችርቻሮ እና በጅምላ መጠን ይታሸጋል።'],
  enquiry: ['ከ*ዳማሪዮስ* ይግዙ።', 'ሱቆች፣ ምግብ ቤቶች፣ አከፋፋዮች፣ ዓለም አቀፍ ገዢዎች እና በውጭ የሚኖሩ ኢትዮጵያውያን፦ የሚፈልጉትን ይንገሩን፤ የዋጋ ማቅረቢያ እንልክልዎታለን።'],
  training: ['ክህሎት ይማሩ። *ነገዎን ይገንቡ።*', 'በሥራ ላይ ባሉ ባለሙያዎች፣ በእውነተኛ የሥራ ቦታዎች የሚሰጥ የተግባር ስልጠና፤ ሲጨርሱ የምስክር ወረቀት ያገኛሉ።'],
  'dept-fashion': ['ፋሽን ዲዛይን', 'ከሥዕል እና ከፓተርን አሠራር ጀምሮ እስከ መቁረጥ፣ መስፋት እና ማጠናቀቅ። ሠልጣኞች በራሳችን የልብስ ስፌት ክፍል ውስጥ ይለማመዳሉ።'],
  'dept-culinary': ['የምግብ ዝግጅት', 'የኢትዮጵያ እና የዓለም አቀፍ ምግብ ዝግጅት፣ ዳቦና ኬክ ጋገራ እና የኩሽና ንጽሕና፤ በእውነተኛ የስልጠና ኩሽና ውስጥ በተግባር።'],
  'dept-beauty': ['የውበት ሙያ', 'ፕሮፌሽናል ሜካፕ፣ የሙሽራ ውበት፣ የፀጉር ቁርጥ፣ ሹሩባ እና አሠራር፤ እንዲሁም የራስዎን የውበት ሳሎን እንዴት እንደሚያስተዳድሩ።'],
  admissions: ['በ*አራት ደረጃዎች* ያመልክቱ።', 'ቀጣይ ምዝገባ፦ [ቀን]። የምዝገባ ክፍያ፦ ብር [·]፤ በቴሌብር፣ በሲቢኢ ብር ወይም በጥሬ ገንዘብ መክፈል ይቻላል።'],
  placement: ['ከክህሎት *ወደ ሥራ*።', 'የሠለጠኑ እና የተረጋገጡ ምሩቃኖቻችንን በኢትዮጵያ እና በውጭ አገር ካሉ ቀጣሪዎች ጋር እናገናኛለን፦ የልብስ ፋብሪካዎች፣ ሆቴሎች፣ ምግብ ቤቶች እና የውበት ሳሎኖች ብቁ ባለሙያዎችን ያገኛሉ፤ ወጣቶችም እውነተኛ ሥራ እና የወደፊት ተስፋ ያገኛሉ።'],
  gallery: ['ዳማሪዮስ *ከውስጥ*።', ''],
  news: ['ከ*ማዕከላችን* የተገኙ ታሪኮች።', ''],
  contact: ['*ዳማሪዮስን* ይጎብኙ።', ''],
};

async function base() {
  const email = (process.env.SEED_OWNER_EMAIL || 'owner@damarios.local').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Set SEED_OWNER_EMAIL to the owner’s real email address before seeding.');
  const password = process.env.SEED_OWNER_PASSWORD;
  const minLength = process.env.NODE_ENV === 'production' ? 12 : 8;
  if (!password || password.length < minLength || /^(SET_IN_DIGITALOCEAN|CHANGE_ME|change-me)/i.test(password)) {
    throw new Error(`Set SEED_OWNER_PASSWORD (${minLength}+ characters) before seeding.`);
  }
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: 'Admin', role: 'OWNER', passwordHash: await bcrypt.hash(password, 12) },
  });

  for (const [role, modules] of Object.entries(DEFAULT_PERMISSIONS)) {
    for (const module of modules) {
      await prisma.rolePermission.upsert({ where: { role_module: { role: role as Role, module } }, update: {}, create: { role: role as Role, module } });
    }
  }

  const settings: Record<string, unknown> = {
    openingDate: '2027-01-15',
    contact: {
      phone: '+251 [sales phone]', trainingPhone: '+251 [training phone]', whatsapp: '', email: 'info@damariosapparelhub.com', telegram: '@[damarios]',
      address: '[Kebele / landmark], Wolaita Sodo, Ethiopia', hours: 'Mon–Sat · 8:00–18:00',
      instagram: '', tiktok: '', facebook: '', youtube: '', mapUrl: '',
    },
    business: { name: 'Damario’s Apparel Hub', nameAm: 'ዳማሪዮስ አፓረል ሀብ', tin: '', licence: '', startTime: '08:00', workingDays: 'Monday – Saturday' },
    // Confirm these with the company's accountant. Tax brackets are left empty on purpose.
    payroll: { pensionEmployee: 7, pensionEmployer: 11, overtimeMultiplier: 1.5, brackets: [] },
    calendar: { main: 'ethiopian', showGregorian: true, adminLanguage: 'en' },
    payments: { telebirr: '', cbeBirr: '', bank: '', depositPercent: 50 },
    notifications: { newRequest: true, newApplication: true, lowStock: true, payment: true },
  };
  for (const [key, value] of Object.entries(settings)) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value: value as any } });
  }

  for (const [section, [headline, body]] of Object.entries(CONTENT)) {
    await prisma.siteContent.upsert({ where: { section_lang: { section, lang: 'en' } }, update: {}, create: { section, lang: 'en', headline, body } });
    if (section === 'hero') await prisma.siteContent.updateMany({ where: { section, lang: 'en', headline: OLD_HERO.en }, data: { headline, body } });
  }
  // Amharic: added only where a section has no Amharic text yet, so edits made in the admin are kept.
  for (const [section, [headline, body]] of Object.entries(CONTENT_AM)) {
    await prisma.siteContent.upsert({ where: { section_lang: { section, lang: 'am' } }, update: {}, create: { section, lang: 'am', headline, body } });
    if (section === 'hero') await prisma.siteContent.updateMany({ where: { section, lang: 'am', headline: OLD_HERO.am }, data: { headline, body } });
  }
  console.log(`Owner account: ${email}`);
}

/** Content the public website shows. Added once, when those tables are still empty; edited later in the admin. */
async function siteStarter() {
  if ((await prisma.product.count()) > 0 || (await prisma.course.count()) > 0) return console.log('Website content already present, skipped.');
  const day = 86400000;

  // Products shown on the website (placeholders until the owner confirms the list).
  await prisma.product.createMany({ data: [
    { name: '[Garment product]', division: 'GARMENT', description: 'Ready-to-wear for the local market.', markets: 'Local', sortOrder: 1 },
    { name: '[Garment product]', division: 'GARMENT', description: 'Bulk and private-label production.', markets: 'Local · Export', sortOrder: 2 },
    { name: '[Garment product]', division: 'GARMENT', description: 'Cultural garments.', markets: 'Local · Export', sortOrder: 3 },
    { name: '[e.g. Berbere]', division: 'SPICE', description: 'Cleaned, ground and packed.', packSizes: '250 g · 500 g · 1 kg · bulk', markets: 'Retail · Wholesale · Export', sortOrder: 4 },
    { name: '[e.g. Mitmita]', division: 'SPICE', description: 'Cleaned, ground and packed.', packSizes: '100 g · 250 g · bulk', markets: 'Retail · Wholesale', sortOrder: 5 },
    { name: '[e.g. Shiro]', division: 'SPICE', description: 'Roasted and milled.', packSizes: '500 g · 1 kg · bulk', markets: 'Retail · Wholesale · Export', sortOrder: 6 },
  ] });

  // Training courses.
  const courses: [string, TrainingDept, string, number][] = [
    ['Basic sewing & tailoring', 'FASHION', '[3 months]', 6000], ['Pattern making & design', 'FASHION', '[6 months]', 9000], ['Advanced fashion design', 'FASHION', '[1 year]', 15000],
    ['Basic cooking & food safety', 'CULINARY', '[3 months]', 6000], ['Pastry & baking', 'CULINARY', '[4 months]', 7000], ['Professional chef course', 'CULINARY', '[1 year]', 15000],
    ['Makeup artistry', 'BEAUTY', '[3 months]', 6500], ['Hairdressing & braiding', 'BEAUTY', '[4 months]', 8000], ['Salon business basics', 'BEAUTY', '[1 month]', 2500],
  ];
  for (const [i, [name, department, duration, fee]] of courses.entries()) {
    await prisma.course.create({ data: { name, department, duration, fee, sortOrder: i } });
  }

  await prisma.newsPost.createMany({ data: [
    { title: 'Registration open for all three departments', kind: 'New intake', body: '[Details of the next intake.]', imageUrl: '/images/news-intake.jpg' },
    { title: 'First graduation ceremony', kind: 'Graduation', body: '[Photos and names of the graduates.]', date: new Date(Date.now() - 20 * day), imageUrl: '/images/news-graduation.jpg' },
    { title: '[First export shipment / market fair]', kind: 'Production', body: '[Details.]', date: new Date(Date.now() - 45 * day), imageUrl: '/images/news-market.jpg' },
  ] });
  await prisma.galleryItem.createMany({ data: [
    { title: 'Garment production line', category: 'GARMENTS', tall: true, imageUrl: '/images/damarios-garment-production-center02.jpg' }, { title: 'Spice cleaning & grinding', category: 'SPICES', imageUrl: '/images/gallery-chili.jpg' },
    { title: 'Fashion students at work', category: 'TRAINING', imageUrl: '/images/gallery-studio.jpg' }, { title: 'Culinary class', category: 'TRAINING', imageUrl: '/images/gallery-chef.jpg' },
    { title: 'Packed spices ready for market', category: 'SPICES', tall: true, imageUrl: '/images/gallery-spice-shop.jpg' }, { title: 'Bridal makeup practice', category: 'TRAINING', tall: true, imageUrl: '/images/gallery-makeup.jpg' },
    { title: 'Finished garments', category: 'GARMENTS', imageUrl: '/images/gallery-fabric.jpg' }, { title: 'Graduation day', category: 'EVENTS', imageUrl: '/images/gallery-graduation.jpg' },
  ] });
  console.log('Website content added.');
}

/** Made-up business records for trying out the admin. Only with SEED_SAMPLE=true. */
async function sample() {
  if ((await prisma.order.count()) > 0) return console.log('Sample data already present, skipped.');
  const created = await prisma.course.findMany({ orderBy: { sortOrder: 'asc' } });
  if (created.length < 9) return console.log('Sample data needs the starter courses, skipped.');
  const day = 86400000;
  const cls = await Promise.all([
    prisma.trainingClass.create({ data: { courseId: created[0].id, name: 'Morning group', instructor: '[Instructor]', schedule: 'Mon–Fri 8:30–11:30', capacity: 20, startDate: new Date(Date.now() - 40 * day), endDate: new Date(Date.now() + 50 * day) } }),
    prisma.trainingClass.create({ data: { courseId: created[3].id, name: 'Morning group', instructor: '[Instructor]', schedule: 'Mon–Fri 8:30–12:00', capacity: 16, startDate: new Date(Date.now() - 30 * day), endDate: new Date(Date.now() + 60 * day) } }),
    prisma.trainingClass.create({ data: { courseId: created[6].id, name: 'Afternoon group', instructor: '[Instructor]', schedule: 'Mon–Fri 14:00–17:00', capacity: 12, startDate: new Date(Date.now() - 90 * day), endDate: new Date(Date.now() - 2 * day) } }),
    prisma.trainingClass.create({ data: { courseId: created[7].id, name: 'Weekend group', instructor: '[Instructor]', schedule: 'Sat–Sun 9:00–15:00', capacity: 18, startDate: new Date(Date.now() + 10 * day), endDate: new Date(Date.now() + 130 * day) } }),
  ]);
  const students = await Promise.all([1, 2, 3, 4].map((n) => prisma.student.create({ data: { code: `DM-S2026-000${n}`, name: '[Student name]', phone: `090000010${n}` } })));
  const e1 = await prisma.enrollment.create({ data: { studentId: students[0].id, classId: cls[0].id, fee: 6000 } });
  await prisma.enrollment.create({ data: { studentId: students[1].id, classId: cls[1].id, fee: 6000 } });
  const e3 = await prisma.enrollment.create({ data: { studentId: students[2].id, classId: cls[2].id, fee: 6500, attendancePct: 96, result: 'Pass' } });
  await prisma.enrollment.create({ data: { studentId: students[3].id, classId: cls[2].id, fee: 6500, attendancePct: 88 } });
  await prisma.feePayment.create({ data: { enrollmentId: e1.id, amount: 3000, method: 'TELEBIRR' } });
  await prisma.feePayment.create({ data: { enrollmentId: e3.id, amount: 6500, method: 'CBE_BIRR' } });
  await prisma.transaction.create({ data: { kind: 'INCOME', category: 'Training fees', amount: 9500, method: 'TELEBIRR', description: 'Training fees (sample)' } });
  await prisma.trainingApplication.createMany({ data: [
    { department: 'FASHION', courseId: created[0].id, name: '[Applicant name]', phone: '0900000201', preferredTime: 'Morning', education: 'Grade 12 complete', age: 19 },
    { department: 'BEAUTY', courseId: created[6].id, name: '[Applicant name]', phone: '0900000202', preferredTime: 'Afternoon', education: 'Grade 8–10', age: 22 },
    { department: 'CULINARY', courseId: created[5].id, name: '[Applicant name]', phone: '0900000203', preferredTime: 'Weekend', education: 'TVET / diploma', age: 25 },
  ] });


  await prisma.job.create({ data: { title: 'Sewing machine operator', description: 'Industrial machine experience preferred.' } });
  await prisma.job.create({ data: { title: 'Culinary instructor', description: 'Professional chef with teaching experience.' } });

  const [garmentLine, cutting, spiceLine] = await Promise.all([
    prisma.productionLine.create({ data: { name: 'Garment line 1', division: 'GARMENT', workers: 8 } }),
    prisma.productionLine.create({ data: { name: 'Cutting', division: 'GARMENT', workers: 4 } }),
    prisma.productionLine.create({ data: { name: 'Spice processing', division: 'SPICE', workers: 5 } }),
  ]);
  const employees = await Promise.all([
    prisma.employee.create({ data: { code: 'DM-E001', name: '[Name]', role: 'Production manager', department: 'Office', rate: 0 } }),
    prisma.employee.create({ data: { code: 'DM-E002', name: '[Name]', role: 'Machine operator', department: 'Garment line 1', payType: 'PIECE_RATE', rate: 0 } }),
    prisma.employee.create({ data: { code: 'DM-E003', name: '[Name]', role: 'Spice processor', department: 'Spice processing', rate: 0 } }),
    prisma.employee.create({ data: { code: 'DM-E004', name: '[Name]', role: 'Fashion design instructor', department: 'Training center', rate: 0 } }),
  ]);

  const fabric = await prisma.supplier.create({ data: { name: '[Fabric supplier]', location: 'Addis Ababa', supplies: 'Cotton, polyester, linen' } });
  const farm = await prisma.supplier.create({ data: { name: '[Spice farmers / traders]', location: 'Wolaita', supplies: 'Raw chilli, garlic, ginger, korerima' } });
  await prisma.inventoryItem.createMany({ data: [
    { name: 'Cotton fabric', category: 'FABRIC', unit: 'm', quantity: 120, minLevel: 200, supplierId: fabric.id },
    { name: 'Polyester thread, assorted', category: 'THREAD', unit: 'cones', quantity: 80, minLevel: 40 },
    { name: 'Buttons & zippers', category: 'TRIMS', unit: 'pcs', quantity: 2500, minLevel: 1000 },
    { name: 'Dried red chilli (raw)', category: 'RAW_SPICE', unit: 'kg', quantity: 60, minLevel: 150, supplierId: farm.id },
    { name: 'Berbere, 500 g packs', category: 'PACKED_SPICE', unit: 'packs', quantity: 340, minLevel: 200 },
    { name: 'Spice pouches with Damario’s label', category: 'PACKAGING', unit: 'pcs', quantity: 1500, minLevel: 1000 },
    { name: 'Training fabric & notions', category: 'TRAINING_SUPPLIES', unit: 'sets', quantity: 25, minLevel: 20 },
  ] });

  const shop = await prisma.customer.create({ data: { name: '[Shop name]', type: 'BUSINESS', phone: '0911000001', notes: 'Wholesale spice buyer' } });
  const buyer = await prisma.customer.create({ data: { name: '[International buyer]', type: 'BUSINESS', email: 'buyer@example.com', notes: 'Country: [Country]' } });
  const o1 = await prisma.order.create({ data: { code: 'DM-0101', customerId: shop.id, type: 'WHOLESALE', stage: 'IN_PRODUCTION', title: 'Berbere · 200 kg in 1 kg packs', quantity: 200, total: 90000, dueDate: new Date(Date.now() + 9 * day), events: { create: [{ text: 'Enquiry received from the website' }, { text: 'Moved to In production' }] } } });
  await prisma.order.create({ data: { code: 'DM-0102', customerId: buyer.id, type: 'EXPORT', stage: 'QUOTED', title: 'Garments · 2,000 pcs (export)', quantity: 2000, total: 0, notes: 'Quote in USD' } });
  await prisma.transaction.create({ data: { kind: 'INCOME', category: 'Order payment', amount: 45000, method: 'BANK', orderId: o1.id, description: 'Deposit · DM-0101' } });
  await prisma.transaction.create({ data: { kind: 'EXPENSE', category: 'Raw spices', amount: 18000, method: 'CASH', description: 'Dried red chilli' } });

  const wo = await prisma.workOrder.create({ data: { lineId: spiceLine.id, orderId: o1.id, title: 'Berbere for [Shop name]', unit: 'kg', target: 200, done: 80, status: 'ON_TRACK', dueDate: new Date(Date.now() + 9 * day) } });
  await prisma.workOrder.create({ data: { lineId: garmentLine.id, title: '[Garment product] · local stock', target: 300, done: 120, status: 'ON_TRACK' } });
  await prisma.workOrder.create({ data: { lineId: cutting.id, title: '[Garment product] · cutting', target: 300, done: 210, status: 'ON_TRACK' } });
  await prisma.outputLog.create({ data: { workOrderId: wo.id, employeeId: employees[2].id, pieces: 20, defects: 0 } });

  await prisma.request.create({ data: { type: 'EXPORT', name: '[Buyer contact]', phone: '', email: 'sourcing@example.com', company: '[Importer company]', country: '[Country]', product: 'Spices', quantity: '[1 tonne]', currency: 'USD', message: 'Looking for a regular supplier of berbere.' } });
  console.log('Sample data added.');
}

async function main() {
  if (process.argv.includes('--first-run') && (await prisma.user.count()) > 0) {
    console.log('Database already set up: nothing to seed.');
    return;
  }
  await base();
  await siteStarter();
  if (process.env.SEED_SAMPLE === 'true') {
    if (process.env.NODE_ENV === 'production') throw new Error('SEED_SAMPLE is for local testing only, not production.');
    await sample();
  }
  console.log('Seed finished.');
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
