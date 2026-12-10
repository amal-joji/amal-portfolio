import React from 'react';
import { Inter } from 'next/font/google';
import './globals.css';
import Providers from '../components/Providers';
import { profile } from '../data/profile';
import { projects } from '../data/projects';

const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-inter',
  display: 'swap',
});

const SITE_URL = 'https://amal-joji.vercel.app';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Amal Joji | Software Engineer & AI Engineer',
  description:
    'Amal Joji — Software & AI Engineer (SRMIST, 9.92 CGPA). JPMC Code for Good Finalist building ML, NLP, full-stack & analytics systems.',
  authors: [{ name: 'Amal Joji', url: SITE_URL }],
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: 'IMxQohPrn92lamy5rrwjy2jG0XwMYAx2traK7FHkf7w',
  },
  openGraph: {
    type: 'website',
    title: 'Amal Joji | Software Engineer & AI Engineer',
    description:
      'Amal Joji — Software & AI Engineer (SRMIST, 9.92 CGPA). JPMC Code for Good Finalist building ML, NLP, full-stack & analytics systems.',
    url: `${SITE_URL}/`,
    siteName: 'Amal Joji Portfolio',
    images: [
      {
        url: '/images/profile.jpg',
        alt: 'Amal Joji — Software Engineer & AI Engineer',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Amal Joji | Software Engineer & AI Engineer',
    description:
      'Amal Joji — Software & AI Engineer (SRMIST, 9.92 CGPA). JPMC Code for Good Finalist building ML, NLP, full-stack & analytics systems.',
    images: ['/images/profile.jpg'],
  },
};

export const viewport = {
  themeColor: '#06060b',
};

const themeInitScript = `(function () {
  try {
    var saved = localStorage.getItem('portfolio-theme');
    var theme = saved === 'light' || saved === 'dark'
      ? saved
      : (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();`;

function buildJsonLd() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': `${SITE_URL}/#person`,
        name: profile.name,
        jobTitle: profile.headline,
        url: `${SITE_URL}/`,
        email: `mailto:${profile.contact.email}`,
        image: `${SITE_URL}${profile.profileImage}`,
        affiliation: {
          '@type': 'CollegeOrUniversity',
          name: profile.education.institution,
        },
        sameAs: [profile.contact.github, profile.contact.linkedin],
        knowsAbout: [
          'Software Engineering',
          'Artificial Intelligence',
          'Machine Learning',
          'Full-Stack Development',
          'Data Science',
          'Python',
          'Java',
          'C++',
          'React',
          'Spring Boot',
          'XGBoost',
          'Natural Language Processing',
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: 'Amal Joji Portfolio',
        url: `${SITE_URL}/`,
        publisher: {
          '@id': `${SITE_URL}/#person`,
        },
      },
      {
        '@type': 'ItemList',
        name: 'Selected Engineering & AI Projects',
        itemListElement: projects.map((project, index) => ({
          '@type': 'CreativeWork',
          position: index + 1,
          name: project.title,
          url: project.github || `${SITE_URL}/#projects`,
          description: project.description,
        })),
      },
    ],
  };

  // Escape '<' to prevent script tag termination when serializing JSON-LD
  return JSON.stringify(structuredData).replace(/</g, '\\u003c');
}

export default function RootLayout({ children }) {
  const jsonLdString = buildJsonLd();

  return (
    <html
      lang="en"
      className={`${inter.variable} scroll-smooth`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString }}
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
