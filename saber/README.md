**Classification: INTERNAL**

# Saber landing page

Static landing page for **Saber: smart browser recorder**, a free Chrome extension (source: `smart_recorder/`). Same setup as the Saku site next to it (`../saku`): no build step, the host serves this folder as it is.

| File | What it is |
|---|---|
| `index.html` | The landing page (11 sections: hero, intro video, playground, how it works, selectors + self-healing, debugging with run log, data, flow canvas, evidence, security, get). Every product mockup is HTML/CSS, no screenshots |
| `docs.html`, `docs.css`, `docs.js` | Documentation, laid out like library docs: sidebar, search (`/` or ⌘K), "On this page", reference tables. Facts checked against the extension source; update it when the extension changes. Without JS it is one long page with a working sidebar |
| `site.css` | All styles. Tokens from `smart_recorder/design/assets/tokens.css` |
| `playground.js` | Section 2, the hands-on playground: a sample car-listing form the visitor records, replays and "breaks" with a simulated release to see self-healing, then exports a chronophotograph (one PNG of every replayed step, drawn from the form's state with 🔒 values blurred). Runs only in the page; nothing typed is sent or stored |
| `video.js` | Click-to-load intro video (section 1b): swaps the poster link for the `youtube-nocookie.com` player only after the visitor presses play. Same file in `../base` and `../saku` |
| `site.js` | Progressive enhancement: link config, sticky nav state, hero record → replay demo, run log filters, scroll reveals. Without it the page shows every mockup in its final state |
| `img/icon-*.png` | The extension's own icons, copied unchanged from `smart_recorder/src/icons/` (16, 32, 48, 128 px). Favicon and every logo on the page. Re-copy them if the extension logo changes |
| `img/og.png` | 1200 × 630 share image (hero) |
| `privacy.html` | Privacy policy for the extension (the Chrome Web Store "Privacy practices" link). Facts checked against the extension's manifest and source: update it in the same change as any new permission, storage or network use |
| `404.html` | Not-found page (Cloudflare Pages serves it for unknown paths) |
| `_headers` | Security headers: strict CSP (`'self'`, plus the YouTube player in `frame-src`), no framing |
| `robots.txt` | Allow all |

## Before going live

1. **Links.** Set the real destinations in the `LINKS` object at the top of `site.js`: `get` (Chrome Web Store listing, now live: `https://chromewebstore.google.com/detail/saber-smart-browser-recor/ggnenepbihagpgdekeinigpfcaelnjja`; also set in the HTML hrefs), `docs` (leave `null` to use `docs.html`) and `contact` ("Talk to the team", now `mailto:cs-saber@kantongstudio.com`). Set `get` in `docs.js` too. Until then they point to anchors on the page.
2. **Share image URL.** `og:image` in `index.html` is relative (`img/og.png`). Some platforms need an absolute URL: change it to `https://<your-domain>/img/og.png` once the domain is known, and add `<link rel="canonical">` and `og:url`.
3. **Privacy policy URL.** Give `https://<domain>/privacy` as the privacy policy URL in the Chrome Web Store dashboard. Contact on the page: `cs-saber@kantongstudio.com`.
4. **Font.** The page asks for Inter or Geist and falls back to the system font. To use Inter everywhere, self-host the `.woff2` file in this folder and add `font-src 'self'` to the CSP in `_headers`. Do not load Google Fonts: it would need a wider CSP and send visitor IPs to Google.

## Rules

- No inline `<script>` or `style=""` attributes: the CSP in `_headers` blocks them. Put styles in `site.css` / `docs.css` and behaviour in `site.js` / `docs.js`.
- The only third-party request is the YouTube intro video, and only after the visitor presses play (`video.js`, `frame-src` in `_headers`, "This website" in `privacy.html`). Adding another one (analytics, fonts, embeds) needs the CSP and the privacy policy changed in the same commit.
- Sample data is neutral (made-up car listings). Never show invoice, billing or other internal-product data.
- Copy stays within the product brief (`smart_recorder/docs/product-brief.md`): no invented pricing, users, testimonials, logos or performance figures; Chrome only; no cloud sync, scheduling, headless runs or AI-generated steps.
- Respect `prefers-reduced-motion`: animations stop and mockups show their final frame.

## Preview locally

    python3 -m http.server 8013 --bind 127.0.0.1 --directory .

Then open http://127.0.0.1:8013/. The python server does not send the `_headers` CSP; Cloudflare Pages does.

## Deploy (Cloudflare Pages, like Saku)

Push this folder to the GitHub repo, then in Cloudflare: Workers & Pages › Create › Pages › Connect to Git › the repo. Framework preset *None*, build command empty, build output directory = this folder's path in the repo (for example `saber`), build watch paths `saber/*`.
