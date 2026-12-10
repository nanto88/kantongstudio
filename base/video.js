/* Click-to-load YouTube player. Classification: PUBLIC once reviewed.
   Same file in base/, saku/ and saber/: change all three together.
   Each <a class="yt" data-yt="<11-char id>" data-title="..."> is a plain link to YouTube. With this
   script, pressing it swaps in the youtube-nocookie.com player instead, so nothing is requested
   from YouTube until the visitor presses play (privacy policy, "Website" section). The CSP allows
   only that origin in frame-src. */
(() => {
  'use strict';
  const ID = /^[A-Za-z0-9_-]{11}$/;

  document.querySelectorAll('a.yt[data-yt]').forEach((link) => {
    const id = link.dataset.yt;
    if (!ID.test(id)) return; // keep the plain link rather than build a bad URL

    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) return; // new tab: let the link work
      event.preventDefault();

      const frame = document.createElement('iframe');
      frame.className = 'yt-frame';
      frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
      frame.title = link.dataset.title || 'YouTube video';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      // The sites send Referrer-Policy: no-referrer, and YouTube refuses embeds with no referrer
      // (player error 153). Send only this site's origin, for this frame only.
      frame.referrerPolicy = 'strict-origin-when-cross-origin';

      link.replaceWith(frame);
      frame.focus();
    });
  });
})();
