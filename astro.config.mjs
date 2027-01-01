import { defineConfig, fontProviders } from 'astro/config';

/** A file in src/assets/fonts, such as "alegreya-sans-400-italic.woff2". */
const face = (name, weight, style = 'normal') => ({
  src: [`./src/assets/fonts/${name}-${weight}${style === 'italic' ? '-italic' : ''}.woff2`],
  weight,
  style,
});

// The fonts are part of the project, with their licences, so nothing has to be downloaded to build the site.
export default defineConfig({
  site: 'https://ashispati.github.io',
  // the name of the repository on GitHub, which is part of the address: ashispati.github.io/homepage/. Without one, leave this out.
  base: '/homepage',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // the styles of a page are only used there, so a file of their own would be one more thing to wait for
  build: { inlineStylesheets: 'always' },
  fonts: [
    {
      name: 'Sorts Mill Goudy',
      cssVariable: '--font-goudy',
      provider: fontProviders.local(),
      options: { variants: [face('sorts-mill-goudy', 400)] },
      fallbacks: ['Georgia', 'serif'],
    },
    {
      name: 'Alegreya Sans',
      cssVariable: '--font-alegreya',
      provider: fontProviders.local(),
      options: { variants: [300, 400, 500].flatMap((weight) => [face('alegreya-sans', weight), face('alegreya-sans', weight, 'italic')]) },
      fallbacks: ['Gill Sans', 'Optima', 'sans-serif'],
    },
  ],
});
