**Classification: INTERNAL**

# Kantong Studio

Public static pages for Kantong Studio products. One folder per product at the repo root, each deployed as its own Cloudflare Pages project on `<product>.kantongstudio.com`. No build step: Pages serves the folder as it is.

| Folder | Domain | Pages project settings |
|---|---|---|
| `base/` | `kantongstudio.com` (apex) | Build output directory `base`, build command empty, build watch paths `base/*` |
| `saku/` | `saku.kantongstudio.com` | Build output directory `saku`, build command empty, build watch paths `saku/*` |
| `saber/` | `saber.kantongstudio.com` | Build output directory `saber`, build command empty, build watch paths `saber/*` |

New product: add a `<product>/` folder, then a new Pages project with output directory `<product>`, watch paths `<product>/*` and custom domain `<product>.kantongstudio.com`.

Rules for every site (see `saku/_headers`): no inline script, never framed, light theme only. Third parties:

- Google Analytics on Saku (`saku/analytics.js`, measurement ID `G-0WGD2H7MVZ`), loaded only after the visitor accepts the cookie banner and not counted on localhost.
- The YouTube intro videos on every site (Saku `QdV5ep5XHb8`, Saber `uAZ_um-02LY`). `video.js`, the same file in `base/`, `saku/` and `saber/` (change all three together), shows a local poster and swaps in the `youtube-nocookie.com` player only after the visitor presses play, so nothing goes to YouTube before that. The CSPs allow only that origin in `frame-src`. Without JavaScript the poster is a plain link to YouTube.

Both are disclosed in `saku/privacy.html` and `saber/privacy.html`, so any new third-party request needs the CSP and the privacy policy changed in the same commit.

Unreleased parts of a page are hidden behind flags: see [feature_flag.md](feature_flag.md).

## Base (studio landing)

`base/` is the studio home on the apex domain: one page that promotes Saku and Saber and links to `saku.kantongstudio.com` and `saber.kantongstudio.com`. Its only script is `video.js` and its only third party is the click-to-load YouTube videos (`base/_headers`); a note under the product cards says so, because the studio has no privacy page of its own yet. Product images in `base/img/` are copies (`saku-logo.svg`, `saku-home.jpg` and `saku-banner.jpg` (from `img/banner-en.jpg`) from `saku/`, `saber-icon.png` and `saber-panel.png` from `saber/img/`): re-copy them when a product's logo or hero changes. Copy stays within what each product site already says. When Saber's Chrome Web Store listing goes live, add it next to "Visit saber.kantongstudio.com".

Preview locally:

    python3 -m http.server 8014 --bind 127.0.0.1 --directory base

## Saku

Landing in English at `/` (`index.html`) and Indonesian at `/id` (`id.html`; the old `/en` redirects to `/`), `/privacy`, `/terms`, `/delete-account` for Google Play and Google sign-in. The plan, the Cloudflare and Play Console steps, and the open questions live in the app repo: `saku/plan/29-website.md`.

The privacy and terms text is also bundled in the app (`saku/app/src/main/res/raw*/`). Change both places together.

Preview locally (serves clean URLs like Cloudflare Pages):

    python3 -c "import http.server as h, os
    class H(h.SimpleHTTPRequestHandler):
      def translate_path(s, p):
        f = super().translate_path(p)
        return f + '.html' if not os.path.exists(f) and os.path.exists(f + '.html') else f
    h.ThreadingHTTPServer(('127.0.0.1', 8002), lambda *a: H(*a, directory='saku')).serve_forever()"

## Saber

Landing (`/`) with a hands-on playground, and documentation (`/docs`) for the free Saber Chrome extension. No third-party requests: `saber/_headers` allows `'self'` only. Details, the files and the "before going live" list are in [saber/README.md](saber/README.md).

Preview locally:

    python3 -m http.server 8013 --bind 127.0.0.1 --directory saber
