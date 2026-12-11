/* Turns the spelled-out address into a clickable one. Written this way so simple spam bots miss it. */
document.querySelectorAll('.email').forEach(spot => {
  const address = ['website', 'compulight.co'].join('@');
  const link = document.createElement('a');
  link.href = `mailto:${address}`;
  link.textContent = address;
  spot.replaceChildren(link);
});
