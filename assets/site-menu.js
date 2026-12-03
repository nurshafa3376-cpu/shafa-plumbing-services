(() => {
  const menu = document.querySelector('.shafa-menu');
  if (!menu) return;
  const trigger = menu.querySelector('summary');
  document.addEventListener('pointerdown', (event) => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    menu.open = false;
    const destination = new URL(link.href);
    if (destination.origin === location.origin && destination.pathname === location.pathname) {
      trigger.focus({ preventScroll: true });
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu.open) return;
    menu.open = false;
    if (event.target !== trigger) trigger.focus();
  });
})();
