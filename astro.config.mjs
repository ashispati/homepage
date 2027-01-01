import { defineConfig, fontProviders } from 'astro/config';

// Both typefaces are downloaded once at build time and served from the site itself.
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
      provider: fontProviders.fontsource(),
      weights: [400],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Georgia', 'serif'],
    },
    {
      name: 'Alegreya Sans',
      cssVariable: '--font-alegreya',
      provider: fontProviders.fontsource(),
      weights: [300, 400, 500],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['Gill Sans', 'Optima', 'sans-serif'],
    },
  ],
});
