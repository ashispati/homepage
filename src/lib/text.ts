const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The address of a page or file of this site, "/about/", with the "base" of astro.config.mjs in front. Others stay as they are. */
export const to = (href: string) => (href.startsWith('/') ? import.meta.env.BASE_URL + href.slice(1) : href);

/** Text from a content file as HTML: [links](/like/this/), and "Mt. Hood" and short [notes] kept on one line. */
export function inline(text: string) {
  return escape(text)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, words, href) => `<a href="${to(href)}">${words}</a>`)
    .replace(/\[[^\]]{1,20}\]/g, '<span class="whole">$&</span>')
    .replace(/Mt\. /g, 'Mt.&nbsp;');
}

export const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** A title with hyphenated words kept whole. */
export const title = (text: string) => escape(text).replace(/\S+-\S+/g, '<span class="whole">$&</span>');
