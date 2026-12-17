/**
 * Follow blocks: "Follow @curios.stuff on Instagram" in the site footer, at the end of a deep-dive and at the
 * end of a note. (Until v2.0.2 these pointed to the WhatsApp channel; its address stays in content/site.json.)
 *
 * One source for the markup, so the footer, essays, notes and interactive deep-dives (which are rendered from a
 * build's HTML string) all show the same thing. Styles: src/styles/follow.css (global, works inside .wp).
 * - The Instagram address lives in content/site.json (instagram).
 * - The QR code is drawn here as an inline SVG (29×29 modules, error correction M, quiet zone of 4),
 *   generated from that address with segno and checked by decoding it. If the address changes,
 *   regenerate IG_QR_PATH. It always sits on a white plate so phone cameras read it in dark mode too.
 * - Instagram glyph: Simple Icons 16.41.0 (CC0), drawn in the site ink.
 * - Clicks count as social_click (platform "Instagram", link_location footer, story or note) in Analytics.astro.
 */
import site from '../../content/site.json';

export const INSTAGRAM: string = site.instagram;

const IG_GLYPH = 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077';
const IG_QR_PATH = 'M0 0h7v1H0zM8 0h3v1H8zM16 0h1v1H16zM18 0h3v1H18zM22 0h7v1H22zM0 1h1v1H0zM6 1h1v1H6zM8 1h1v1H8zM10 1h2v1H10zM13 1h1v1H13zM16 1h1v1H16zM20 1h1v1H20zM22 1h1v1H22zM28 1h1v1H28zM0 2h1v1H0zM2 2h3v1H2zM6 2h1v1H6zM10 2h4v1H10zM18 2h1v1H18zM20 2h1v1H20zM22 2h1v1H22zM24 2h3v1H24zM28 2h1v1H28zM0 3h1v1H0zM2 3h3v1H2zM6 3h1v1H6zM8 3h1v1H8zM10 3h1v1H10zM13 3h5v1H13zM19 3h1v1H19zM22 3h1v1H22zM24 3h3v1H24zM28 3h1v1H28zM0 4h1v1H0zM2 4h3v1H2zM6 4h1v1H6zM12 4h1v1H12zM14 4h3v1H14zM19 4h2v1H19zM22 4h1v1H22zM24 4h3v1H24zM28 4h1v1H28zM0 5h1v1H0zM6 5h1v1H6zM11 5h1v1H11zM14 5h1v1H14zM16 5h5v1H16zM22 5h1v1H22zM28 5h1v1H28zM0 6h7v1H0zM8 6h1v1H8zM10 6h1v1H10zM12 6h1v1H12zM14 6h1v1H14zM16 6h1v1H16zM18 6h1v1H18zM20 6h1v1H20zM22 6h7v1H22zM8 7h3v1H8zM12 7h1v1H12zM14 7h1v1H14zM16 7h3v1H16zM0 8h1v1H0zM2 8h2v1H2zM5 8h3v1H5zM9 8h1v1H9zM11 8h3v1H11zM17 8h2v1H17zM22 8h1v1H22zM25 8h1v1H25zM27 8h2v1H27zM3 9h2v1H3zM7 9h2v1H7zM10 9h1v1H10zM12 9h1v1H12zM16 9h9v1H16zM28 9h1v1H28zM1 10h1v1H1zM4 10h1v1H4zM6 10h3v1H6zM11 10h1v1H11zM14 10h1v1H14zM16 10h3v1H16zM22 10h3v1H22zM26 10h2v1H26zM1 11h3v1H1zM5 11h1v1H5zM7 11h1v1H7zM9 11h1v1H9zM12 11h2v1H12zM15 11h2v1H15zM18 11h2v1H18zM21 11h4v1H21zM28 11h1v1H28zM0 12h1v1H0zM2 12h1v1H2zM4 12h3v1H4zM10 12h2v1H10zM15 12h4v1H15zM25 12h2v1H25zM0 13h1v1H0zM3 13h1v1H3zM8 13h3v1H8zM12 13h5v1H12zM19 13h1v1H19zM22 13h2v1H22zM26 13h3v1H26zM1 14h1v1H1zM5 14h4v1H5zM10 14h1v1H10zM12 14h1v1H12zM14 14h1v1H14zM16 14h4v1H16zM21 14h1v1H21zM23 14h2v1H23zM26 14h3v1H26zM3 15h3v1H3zM7 15h1v1H7zM9 15h3v1H9zM13 15h1v1H13zM16 15h1v1H16zM19 15h1v1H19zM21 15h4v1H21zM27 15h1v1H27zM0 16h1v1H0zM2 16h2v1H2zM6 16h2v1H6zM15 16h1v1H15zM18 16h1v1H18zM21 16h1v1H21zM24 16h2v1H24zM27 16h1v1H27zM2 17h1v1H2zM4 17h1v1H4zM7 17h1v1H7zM12 17h2v1H12zM15 17h2v1H15zM20 17h2v1H20zM23 17h1v1H23zM25 17h3v1H25zM0 18h1v1H0zM2 18h8v1H2zM11 18h2v1H11zM15 18h4v1H15zM20 18h2v1H20zM23 18h1v1H23zM26 18h1v1H26zM4 19h1v1H4zM9 19h1v1H9zM11 19h2v1H11zM15 19h1v1H15zM17 19h3v1H17zM21 19h2v1H21zM26 19h1v1H26zM1 20h1v1H1zM3 20h4v1H3zM8 20h1v1H8zM10 20h2v1H10zM13 20h1v1H13zM17 20h10v1H17zM8 21h1v1H8zM13 21h2v1H13zM16 21h1v1H16zM20 21h1v1H20zM24 21h5v1H24zM0 22h7v1H0zM8 22h2v1H8zM11 22h1v1H11zM13 22h1v1H13zM16 22h5v1H16zM22 22h1v1H22zM24 22h2v1H24zM27 22h1v1H27zM0 23h1v1H0zM6 23h1v1H6zM8 23h2v1H8zM11 23h2v1H11zM15 23h1v1H15zM18 23h1v1H18zM20 23h1v1H20zM24 23h2v1H24zM0 24h1v1H0zM2 24h3v1H2zM6 24h1v1H6zM9 24h1v1H9zM14 24h1v1H14zM17 24h1v1H17zM20 24h5v1H20zM26 24h1v1H26zM0 25h1v1H0zM2 25h3v1H2zM6 25h1v1H6zM8 25h1v1H8zM11 25h1v1H11zM14 25h8v1H14zM24 25h2v1H24zM28 25h1v1H28zM0 26h1v1H0zM2 26h3v1H2zM6 26h1v1H6zM8 26h6v1H8zM17 26h1v1H17zM19 26h1v1H19zM21 26h1v1H21zM23 26h1v1H23zM26 26h1v1H26zM28 26h1v1H28zM0 27h1v1H0zM6 27h1v1H6zM10 27h2v1H10zM15 27h1v1H15zM18 27h1v1H18zM20 27h1v1H20zM23 27h1v1H23zM25 27h1v1H25zM27 27h1v1H27zM0 28h7v1H0zM8 28h5v1H8zM15 28h1v1H15zM18 28h3v1H18zM25 28h1v1H25zM27 28h1v1H27z';
const IG_MODULES = 29;

const glyph = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="${IG_GLYPH}"/></svg>`;

/** The QR code on its white plate, with a quiet zone of 4 modules on every side. */
const qr = (size: number) =>
  `<svg class="cs-qr-code" viewBox="-4 -4 ${IG_MODULES + 8} ${IG_MODULES + 8}" width="${size}" height="${size}" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="currentColor" d="${IG_QR_PATH}"/></svg>`;

const button = (location: 'footer' | 'story' | 'note', cls: string, label = 'Follow on Instagram') =>
  `<a class="${cls}" href="${INSTAGRAM}" target="_blank" rel="noopener noreferrer" data-ga-social="Instagram" data-ga-location="${location}">` +
  `${glyph('cs-wa-glyph')}<span>${label}</span><span class="sr-only"> (opens Instagram)</span></a>`;

/** Footer row: the follow pill and, on wide screens, a small QR code (no copy: the button says it all). */
export function footerFollowHtml(withQr = true): string {
  return (
    `<div class="cs-follow-foot">` +
    `<div class="cs-follow-foot-act">${button('footer', 'cs-follow-pill')}` +
    (withQr ? `<figure class="cs-qr cs-qr-sm" aria-hidden="true">${qr(88)}</figure>` : '') +
    `</div></div>`
  );
}

const card = (location: 'story' | 'note', text: string) =>
  `<aside class="cs-follow" aria-labelledby="cs-follow-h" data-noexport>` +
  `<div class="cs-follow-body">` +
  `<p class="cs-follow-kicker">Follow curios-stuff.org</p>` +
  `<h2 class="cs-follow-h" id="cs-follow-h">Follow @curios.stuff on Instagram</h2>` +
  `<p class="cs-follow-p">${text}</p>` +
  `<div class="cs-follow-act">${button(location, 'cs-follow-btn')}</div></div>` +
  `<figure class="cs-qr cs-qr-lg">${qr(132)}<figcaption>Or scan with your phone camera</figcaption></figure>` +
  `</aside>`;

/** End of a deep-dive: a card with the follow button and, on wide screens, the QR code to scan. */
export function storyFollowHtml(): string {
  return card('story', 'See each new deep-dive as it comes out, with a chart from it and the link.');
}

/** End of a note: the same card, worded for notes. */
export function noteFollowHtml(): string {
  return card('note', 'See each new deep-dive, tool and note as it comes out, with a picture from it and the link.');
}

/**
 * Interactive deep-dives (Part 3 of the Healthcare series onward): places the follow card after the story,
 * before the Proof section, without editing the build. Pages published before 15-12-2026 do not use it.
 */
export function withStoryFollow(html: string): { html: string; placed: boolean } {
  const block = `<section class="cs-follow-wrap">${storyFollowHtml()}</section>\n\n`;
  const out = html.replace(/(<section class="proof")/, `${block}$1`);
  return { html: out, placed: out !== html };
}
