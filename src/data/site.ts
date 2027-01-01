export const site = {
  name: 'Ashis Pati',
  description:
    'Ashis Pati works on machine learning for music, and lives in Portland, Oregon. Research, photographs and climbs.',
};

export const menu = [
  { label: 'About', href: '/about/' },
  { label: 'Research', href: '/research/' },
  { label: 'Photography', href: '/photography/' },
  { label: 'Outdoors', href: '/outdoors/' },
];

/** Shown as icons at the bottom of every page. "icon" is a name from src/components/Icon.astro. */
export const contact = [
  { label: 'Email', icon: 'email', href: 'mailto:ashis.pati.89@gmail.com' },
  { label: 'LinkedIn', icon: 'linkedin', href: 'https://www.linkedin.com/in/ashispati/' },
  { label: 'GitHub', icon: 'github', href: 'https://github.com/ashispati' },
  { label: 'Instagram', icon: 'instagram', href: 'https://www.instagram.com/ashis.pati/' },
] as const;
