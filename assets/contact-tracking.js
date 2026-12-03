const contactEvents = new Map([
  ['tel:+16477103376', 'contact_call_click'],
  ['sms:+16477103376', 'contact_sms_click'],
  ['https://wa.me/16477103376', 'contact_whatsapp_click'],
  ['https://calendar.app.google/yhCL8njJjsXbvZDFA', 'contact_booking_click'],
]);

const eligibleAreas = new Set(['toronto', 'downtown', 'midtown', 'uptown', 'etobicoke', 'north-york', 'east-york']);

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href]');
  const eventName = contactEvents.get(link?.getAttribute('href'));
  if (!eventName || typeof window.gtag !== 'function') return;

  const pagePath = window.location.pathname;
  const declaredArea = link.closest('[data-contact-area]')?.dataset.contactArea;
  const pageArea = pagePath.match(/^\/areas\/([^/]+)\/?$/)?.[1];
  const area = eligibleAreas.has(declaredArea) ? declaredArea : pageArea;
  const details = { page_path: pagePath };
  if (eligibleAreas.has(area)) details.contact_area = area;
  window.gtag('event', eventName, details);
});
