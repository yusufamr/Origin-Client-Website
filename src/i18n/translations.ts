import type { StatKey } from '../lib/stats';

// Shared shape for both language dictionaries. Keeping this as a type (rather
// than deriving it from one language file) means TypeScript will flag any
// missing key in ar.ts or en.ts as soon as the other file changes.
export interface Dictionary {
  meta: {
    titleSuffix: string;
    logoAlt: string;
    homeTitle: string;
    defaultDescription: string;
  };
  nav: {
    home: string;
    about: string;
    catalog: string;
    articles: string;
    portfolio: string;
    requestCall: string;
  };
  hero: {
    imageAlt: string;
    title: string;
    subtitle: string;
    cta: string;
    whatsappCta: string;
    locationCta: string;
  };
  catalog: {
    title: string;
    subtitle: string;
    seoTitle: string;
    description: string;
    pageTitle: string;
    viewSection: string;
    allSections: string;
    quote: string;
    whatsappMessage: string;
    empty: string;
    emptySection: string;
  };
  whyUs: {
    title: string;
    subtitle: string;
    points: { title: string; description: string }[];
  };
  process: {
    title: string;
    steps: { title: string; description: string }[];
  };
  portfolioTeaser: {
    title: string;
    subtitle: string;
    seeAll: string;
    followUs: string;
  };
  portfolioPage: {
    title: string;
    seoTitle: string;
    description: string;
    intro: string;
    empty: string;
    dateLabel: string;
    viewImage: string;
  };
  articlesPage: {
    title: string;
    seoTitle: string;
    description: string;
    intro: string;
    empty: string;
    readMore: string;
  };
  productCommon: {
    ctaTitle: string;
    ctaSubtitle: string;
    ctaButton: string;
    photoExamples: string;
    watchVideo: string;
    videoLabel: string;
  };
  stats: {
    title: string;
    main: { key: StatKey; label: string }[];
    social: { key: StatKey; label: string }[];
  };
  // Texts here may use number placeholders such as {sites}; see lib/stats.ts.
  aboutPage: {
    title: string;
    description: string;
    intro: string[];
    whyTitle: string;
    why: { title: string; text: string }[];
    servicesTitle: string;
    services: string[];
    catalogLink: string;
    stepsTitle: string;
    steps: string[];
    contactTitle: string;
  };
  locations: {
    showroomLabel: string;
    showroom: string;
    factoryLabel: string;
    factory: string;
    hoursLabel: string;
    hours: string;
  };
  contactPage: {
    title: string;
    seoTitle: string;
    description: string;
    intro: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    timeLabel: string;
    timeOptions: { any: string; morning: string; afternoon: string; evening: string };
    submit: string;
    submitting: string;
    successTitle: string;
    successBody: string;
    errorBody: string;
    requiredError: string;
    phoneInvalidError: string;
  };
  footer: {
    tagline: string;
    quickLinks: string;
    followUs: string;
    contactUs: string;
    whatsapp: string;
    phone: string;
  };
  social: {
    instagram: string;
    tiktok: string;
    facebook: string;
    youtube: string;
    whatsapp: string;
  };
  common: {
    skipToContent: string;
    languageSwitch: string;
    close: string;
  };
  pagination: {
    previous: string;
    next: string;
    pageLabel: string;
  };
}
