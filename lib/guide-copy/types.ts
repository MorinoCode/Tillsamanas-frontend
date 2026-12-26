export interface GuideSection {
  /** Anchor id, stable across languages and unique within the article. */
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface GuideRelatedLink {
  /** Unprefixed path (`/events`, `/cities/stockholm`, another guide, ...). */
  href: string;
  label: string;
}

export interface GuideCopy {
  /** Page title without the `| Tillsamanas` suffix. */
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  heading: string;
  /** Short summary shown on the guides index card. */
  excerpt: string;
  intro: string[];
  sections: GuideSection[];
  related: GuideRelatedLink[];
}

export interface GuidesIndexCopy {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  heading: string;
  intro: string[];
}

export interface GuideLabels {
  breadcrumb: string;
  home: string;
  guides: string;
  readGuide: string;
  allGuidesCta: string;
  eventsCta: string;
  citiesTitle: string;
  hostCta: string;
  relatedTitle: string;
  author: string;
  published: string;
  updated: string;
}

/** Real publication and last-update dates for one editorial guide. */
export interface GuideDates {
  publishedAt: string;
  updatedAt: string;
}
