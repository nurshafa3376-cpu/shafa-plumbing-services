const contactEvents = new Map([
  ['tel:+16477103376', 'contact_call_click'],
  ['sms:+16477103376', 'contact_sms_click'],
  ['https://wa.me/16477103376', 'contact_whatsapp_click'],
  ['https://calendar.app.google/yhCL8njJjsXbvZDFA', 'contact_booking_click'],
]);

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href]');
  const eventName = contactEvents.get(link?.getAttribute('href'));

  if (eventName && typeof window.gtag === 'function') {
    window.gtag('event', eventName, { page_path: window.location.pathname });
  }
});
