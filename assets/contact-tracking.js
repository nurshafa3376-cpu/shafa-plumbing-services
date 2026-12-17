// Track customer contact intent, not completed calls or bookings.
(() => {
  const events = new Map([
    ['tel:+16477103376', 'contact_call_click'],
    ['sms:+16477103376', 'contact_sms_click'],
    ['https://wa.me/16477103376', 'contact_whatsapp_click'],
    ['https://calendar.app.google/yhCL8njJjsXbvZDFA', 'contact_booking_click'],
    ['/book/', 'contact_booking_click'],
    ['https://www.shafaplumbing.ca/book/', 'contact_booking_click'],
  ]);
  const areas = new Set(['toronto','downtown','midtown','uptown','etobicoke','north-york','east-york','scarborough','markham','richmond-hill','ajax','pickering','oshawa','riverdale-leslieville']);
  document.addEventListener('click', event => {
    const link = event.target?.closest?.('a[href]');
    const name = events.get(link?.getAttribute('href'));
    if (!name || typeof window.gtag !== 'function') return;
    const pagePath = window.location.pathname;
    const declaredArea = link.closest('[data-contact-area]')?.dataset.contactArea;
    const pageArea = pagePath.match(/^\/areas\/([^/]+)\/?$/)?.[1];
    const area = areas.has(declaredArea) ? declaredArea : pageArea;
    const details = {page_path:pagePath, send_to:'G-YEZSCKK6D1'};
    if (areas.has(area)) details.contact_area = area;
    try { window.gtag('event', name, details); } catch (_) { /* do not block contact */ }
  });
})();
