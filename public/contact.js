/* The contact form. Submissions go to /api/contact, which emails them to us. */
(() => {
  'use strict';
  const dialog = document.querySelector('#contact-dialog');
  const form = document.querySelector('#contact-form');
  const done = document.querySelector('#contact-done');
  const status = document.querySelector('#contact-status');
  const send = form.querySelector('[type="submit"]');
  let opener;

  function open(event) {
    opener = event.currentTarget;
    form.hidden = false;
    done.hidden = true;
    status.textContent = '';
    dialog.showModal();
    form.elements.name.focus();
  }

  document.querySelectorAll('[data-contact]').forEach(button => {
    button.addEventListener('click', open);
    button.hidden = false;
  });
  dialog.querySelectorAll('.close-dialog, [data-close]').forEach(button => {
    button.addEventListener('click', () => dialog.close());
  });
  // A click outside the box closes it. What was typed is kept for next time.
  let pressedOutside = false;
  const outside = event => {
    const box = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
  };
  dialog.addEventListener('pointerdown', event => { pressedOutside = outside(event); });
  dialog.addEventListener('click', event => { if (pressedOutside && outside(event)) dialog.close(); });
  dialog.addEventListener('close', () => opener?.focus());

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    send.disabled = true;
    send.textContent = 'Sending…';
    status.textContent = '';
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
        signal: AbortSignal.timeout?.(15000),
      });
      if (!response.ok || !(await response.json()).ok) throw new Error('Not sent');
      form.reset();
      form.hidden = true;
      done.hidden = false;
      done.querySelector('h2').focus();
    } catch {
      status.innerHTML = 'Your message couldn’t be sent. Please try again, or email us using the address in our <a href="legal/impressum.html">legal notice</a>.';
    } finally {
      send.disabled = false;
      send.textContent = 'Send message';
    }
  });

  document.querySelector('#year').textContent = String(new Date().getFullYear());
})();
