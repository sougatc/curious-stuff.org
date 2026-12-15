/**
 * WhatsApp channel follow blocks (site footer, end of a deep-dive).
 *
 * One source for the markup, so the footer, essays and interactive deep-dives (which are rendered from a
 * build's HTML string) all show the same thing. Styles: src/styles/follow.css (global, works inside .wp).
 * - The channel address lives in content/site.json (whatsappChannel).
 * - The QR code is drawn here as an inline SVG (33×33 modules, error correction M, quiet zone of 4),
 *   generated from that address with segno and checked by decoding it. If the address changes,
 *   regenerate QR_PATH. It always sits on a white plate so phone cameras read it in dark mode too.
 * - WhatsApp glyph: Simple Icons 16.41.0 (CC0), drawn in the site ink, as WhatsApp's brand rules allow.
 * - Clicks count as social_click (platform "WhatsApp", link_location footer or story) in Analytics.astro.
 */
import site from '../../content/site.json';

export const WHATSAPP_CHANNEL: string = site.whatsappChannel;

const GLYPH = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';
const QR_PATH = 'M0 0h7v1H0zM9 0h1v1H9zM11 0h1v1H11zM13 0h2v1H13zM17 0h4v1H17zM23 0h1v1H23zM26 0h7v1H26zM0 1h1v1H0zM6 1h1v1H6zM9 1h1v1H9zM11 1h1v1H11zM13 1h6v1H13zM20 1h2v1H20zM26 1h1v1H26zM32 1h1v1H32zM0 2h1v1H0zM2 2h3v1H2zM6 2h1v1H6zM8 2h6v1H8zM16 2h1v1H16zM18 2h7v1H18zM26 2h1v1H26zM28 2h3v1H28zM32 2h1v1H32zM0 3h1v1H0zM2 3h3v1H2zM6 3h1v1H6zM8 3h2v1H8zM11 3h1v1H11zM14 3h1v1H14zM16 3h1v1H16zM18 3h2v1H18zM21 3h2v1H21zM26 3h1v1H26zM28 3h3v1H28zM32 3h1v1H32zM0 4h1v1H0zM2 4h3v1H2zM6 4h1v1H6zM8 4h1v1H8zM11 4h2v1H11zM15 4h1v1H15zM18 4h1v1H18zM20 4h2v1H20zM23 4h1v1H23zM26 4h1v1H26zM28 4h3v1H28zM32 4h1v1H32zM0 5h1v1H0zM6 5h1v1H6zM8 5h1v1H8zM10 5h1v1H10zM15 5h4v1H15zM20 5h2v1H20zM24 5h1v1H24zM26 5h1v1H26zM32 5h1v1H32zM0 6h7v1H0zM8 6h1v1H8zM10 6h1v1H10zM12 6h1v1H12zM14 6h1v1H14zM16 6h1v1H16zM18 6h1v1H18zM20 6h1v1H20zM22 6h1v1H22zM24 6h1v1H24zM26 6h7v1H26zM8 7h1v1H8zM12 7h1v1H12zM15 7h1v1H15zM21 7h2v1H21zM0 8h1v1H0zM2 8h5v1H2zM10 8h1v1H10zM12 8h2v1H12zM15 8h1v1H15zM17 8h1v1H17zM22 8h1v1H22zM26 8h5v1H26zM1 9h2v1H1zM4 9h1v1H4zM9 9h1v1H9zM11 9h1v1H11zM14 9h1v1H14zM18 9h2v1H18zM22 9h2v1H22zM26 9h2v1H26zM29 9h3v1H29zM2 10h2v1H2zM6 10h1v1H6zM8 10h2v1H8zM15 10h1v1H15zM18 10h1v1H18zM20 10h2v1H20zM24 10h1v1H24zM28 10h1v1H28zM30 10h2v1H30zM1 11h2v1H1zM4 11h1v1H4zM7 11h1v1H7zM9 11h1v1H9zM14 11h3v1H14zM18 11h1v1H18zM20 11h2v1H20zM25 11h2v1H25zM28 11h4v1H28zM0 12h1v1H0zM3 12h1v1H3zM6 12h2v1H6zM11 12h2v1H11zM18 12h5v1H18zM24 12h2v1H24zM27 12h3v1H27zM32 12h1v1H32zM3 13h2v1H3zM7 13h2v1H7zM11 13h1v1H11zM13 13h7v1H13zM21 13h3v1H21zM26 13h1v1H26zM29 13h4v1H29zM0 14h4v1H0zM5 14h2v1H5zM10 14h1v1H10zM13 14h2v1H13zM18 14h1v1H18zM20 14h2v1H20zM25 14h3v1H25zM31 14h1v1H31zM2 15h3v1H2zM7 15h3v1H7zM11 15h2v1H11zM16 15h1v1H16zM18 15h2v1H18zM21 15h1v1H21zM23 15h1v1H23zM25 15h2v1H25zM29 15h2v1H29zM0 16h1v1H0zM2 16h1v1H2zM5 16h3v1H5zM9 16h1v1H9zM11 16h1v1H11zM14 16h1v1H14zM17 16h1v1H17zM22 16h1v1H22zM25 16h1v1H25zM27 16h2v1H27zM32 16h1v1H32zM0 17h2v1H0zM4 17h2v1H4zM9 17h1v1H9zM14 17h1v1H14zM16 17h8v1H16zM25 17h3v1H25zM29 17h4v1H29zM0 18h1v1H0zM3 18h1v1H3zM5 18h4v1H5zM10 18h2v1H10zM15 18h3v1H15zM20 18h1v1H20zM22 18h1v1H22zM27 18h2v1H27zM30 18h1v1H30zM0 19h4v1H0zM5 19h1v1H5zM7 19h1v1H7zM9 19h1v1H9zM12 19h11v1H12zM24 19h2v1H24zM27 19h4v1H27zM32 19h1v1H32zM1 20h1v1H1zM5 20h2v1H5zM10 20h1v1H10zM12 20h2v1H12zM15 20h2v1H15zM19 20h2v1H19zM22 20h1v1H22zM25 20h1v1H25zM27 20h1v1H27zM29 20h1v1H29zM0 21h6v1H0zM11 21h3v1H11zM15 21h1v1H15zM18 21h2v1H18zM21 21h3v1H21zM30 21h1v1H30zM32 21h1v1H32zM0 22h1v1H0zM3 22h4v1H3zM8 22h2v1H8zM12 22h1v1H12zM15 22h2v1H15zM18 22h1v1H18zM21 22h1v1H21zM25 22h1v1H25zM27 22h2v1H27zM31 22h1v1H31zM0 23h1v1H0zM4 23h1v1H4zM7 23h1v1H7zM9 23h1v1H9zM12 23h4v1H12zM19 23h3v1H19zM24 23h3v1H24zM29 23h3v1H29zM0 24h1v1H0zM3 24h1v1H3zM6 24h1v1H6zM9 24h2v1H9zM14 24h2v1H14zM17 24h1v1H17zM19 24h1v1H19zM24 24h5v1H24zM30 24h2v1H30zM8 25h2v1H8zM11 25h4v1H11zM16 25h1v1H16zM18 25h3v1H18zM24 25h1v1H24zM28 25h1v1H28zM30 25h3v1H30zM0 26h7v1H0zM12 26h1v1H12zM14 26h2v1H14zM18 26h1v1H18zM20 26h2v1H20zM23 26h2v1H23zM26 26h1v1H26zM28 26h1v1H28zM30 26h1v1H30zM0 27h1v1H0zM6 27h1v1H6zM8 27h3v1H8zM14 27h1v1H14zM16 27h1v1H16zM19 27h1v1H19zM21 27h1v1H21zM23 27h2v1H23zM28 27h3v1H28zM0 28h1v1H0zM2 28h3v1H2zM6 28h1v1H6zM8 28h6v1H8zM18 28h1v1H18zM22 28h1v1H22zM24 28h6v1H24zM0 29h1v1H0zM2 29h3v1H2zM6 29h1v1H6zM8 29h2v1H8zM12 29h1v1H12zM15 29h3v1H15zM20 29h1v1H20zM24 29h2v1H24zM28 29h5v1H28zM0 30h1v1H0zM2 30h3v1H2zM6 30h1v1H6zM8 30h2v1H8zM12 30h2v1H12zM17 30h1v1H17zM20 30h1v1H20zM22 30h1v1H22zM26 30h2v1H26zM29 30h2v1H29zM0 31h1v1H0zM6 31h1v1H6zM9 31h1v1H9zM12 31h2v1H12zM16 31h1v1H16zM18 31h2v1H18zM21 31h1v1H21zM25 31h1v1H25zM28 31h3v1H28zM0 32h7v1H0zM8 32h1v1H8zM10 32h1v1H10zM17 32h1v1H17zM19 32h1v1H19zM22 32h4v1H22zM27 32h1v1H27zM29 32h1v1H29zM31 32h1v1H31z';

const glyph = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="${GLYPH}"/></svg>`;

const qr = (size: number) =>
  `<svg class="cs-qr-code" viewBox="-4 -4 41 41" width="${size}" height="${size}" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="currentColor" d="${QR_PATH}"/></svg>`;

const button = (location: 'footer' | 'story', cls: string, label = 'Follow on WhatsApp') =>
  `<a class="${cls}" href="${WHATSAPP_CHANNEL}" target="_blank" rel="noopener noreferrer" data-ga-social="WhatsApp" data-ga-location="${location}">` +
  `${glyph('cs-wa-glyph')}<span>${label}</span><span class="sr-only"> (opens WhatsApp)</span></a>`;

/** Footer row: a line of copy, the follow pill and, on wide screens, a small QR code. */
export function footerFollowHtml(withQr = true): string {
  return (
    `<div class="cs-follow-foot">` +
    `<div class="cs-follow-foot-copy"><p class="cs-follow-kicker">WhatsApp channel</p>` +
    `<p class="cs-follow-line">New deep-dives on WhatsApp, the day they are published.</p></div>` +
    `<div class="cs-follow-foot-act">${button('footer', 'cs-follow-pill')}` +
    (withQr ? `<figure class="cs-qr cs-qr-sm" aria-hidden="true">${qr(88)}</figure>` : '') +
    `</div></div>`
  );
}

/** End of a deep-dive: a card with the follow button and, on wide screens, the QR code to scan. */
export function storyFollowHtml(opts: { rss?: boolean } = {}): string {
  return (
    `<aside class="cs-follow" aria-labelledby="cs-follow-h" data-noexport>` +
    `<div class="cs-follow-body">` +
    `<p class="cs-follow-kicker">Follow curios-stuff.org</p>` +
    `<h2 class="cs-follow-h" id="cs-follow-h">Get the next deep-dive on WhatsApp</h2>` +
    `<p class="cs-follow-p">Our WhatsApp channel sends a short note each time a new investigation is out: the headline, a chart and the link. Other followers can't see your phone number, and neither can we.</p>` +
    `<div class="cs-follow-act">${button('story', 'cs-follow-btn')}` +
    (opts.rss ? `<a class="cs-follow-btn cs-follow-btn-2" href="/rss.xml">Subscribe via RSS</a>` : '') +
    `</div></div>` +
    `<figure class="cs-qr cs-qr-lg">${qr(132)}<figcaption>Or scan with your phone camera</figcaption></figure>` +
    `</aside>`
  );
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
