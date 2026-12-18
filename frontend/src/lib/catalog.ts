/** Product categories for the shop (the same list as the admin catalog), with their photo and Amharic name. */
export const CATEGORIES = [
  { id: 'Men’s Wear', am: 'የወንዶች አልባሳት', image: '/images/collection/collection-2.jpg', blurb: 'Shirts, trousers and everyday wear', blurbAm: 'ሸሚዝ፣ ሱሪ እና የዕለት ልብስ' },
  { id: 'Women’s Wear', am: 'የሴቶች አልባሳት', image: '/images/collection/wolaita-dinguza.jpg', blurb: 'Dresses and modern cuts with heritage weaves', blurbAm: 'ቀሚሶች እና ዘመናዊ ቅዶች ከባህላዊ ሽመና ጋር' },
  { id: 'Children’s Wear', am: 'የልጆች አልባሳት', image: '/images/collection/collection-5.jpg', blurb: 'Comfortable sets for every occasion', blurbAm: 'ለሁሉም አጋጣሚ ምቹ ልብሶች' },
  { id: 'Corporate Wear', am: 'የድርጅት አልባሳት', image: '/images/collection/collection-3.jpg', blurb: 'Blazers, shirts and staff uniforms', blurbAm: 'ኮት፣ ሸሚዝ እና የሠራተኞች ዩኒፎርም' },
  { id: 'School Uniforms', am: 'የትምህርት ቤት ዩኒፎርም', image: '/images/collection/collection-4.jpg', blurb: 'Durable uniforms with school badges', blurbAm: 'ጠንካራ ዩኒፎርሞች ከትምህርት ቤት ዓርማ ጋር' },
  { id: 'Traditional & Cultural', am: 'ባህላዊ አልባሳት', image: '/images/cultural-design-in-fashion.jpg', blurb: 'Habesha kemis, tibeb and dinguza', blurbAm: 'የሀበሻ ቀሚስ፣ ጥበብ እና ዲንጉዛ' },
  { id: 'Workwear', am: 'የሥራ አልባሳት', image: '/images/hero-production.jpg', blurb: 'Overalls, scrubs and hospitality wear', blurbAm: 'ቱታ፣ የሕክምና እና የሆቴል አልባሳት' },
  { id: 'Custom Apparel', am: 'ልዩ ትዕዛዝ', image: '/images/collection/collection-1.jpg', blurb: 'Your design, logo and colors, from 50 pieces', blurbAm: 'የእርስዎ ዲዛይን፣ ዓርማ እና ቀለም፣ ከ50 ቁራጭ ጀምሮ' },
] as const;

export const categoryAm = (id?: string) => CATEGORIES.find((c) => c.id === id)?.am ?? id ?? '';
export const productHref = (p: { slug?: string | null; id: string }) => `/products/${encodeURIComponent(p.slug || p.id)}`;
export const splitList = (s?: string) => (s || '').split(',').map((x) => x.trim()).filter(Boolean);
