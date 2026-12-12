/* The contact form. Submissions go to /api/contact, which emails them to us. */
(() => {
  'use strict';
  const dialog = document.querySelector('#contact-dialog');
  const form = document.querySelector('#contact-form');
  const done_panel = document.querySelector('#contact-done');
  const status = document.querySelector('#contact-status');
  const send_button = form.querySelector('[type="submit"]');
  let opener;

  function open_dialog(event) {
    opener = event.currentTarget;
    form.hidden = false;
    done_panel.hidden = true;
    status.textContent = '';
    dialog.showModal();
    form.elements.name.focus();
  }

  document.querySelectorAll('[data-contact]').forEach(button => {
    button.addEventListener('click', open_dialog);
    button.hidden = false;
  });
  dialog.querySelectorAll('.close-dialog, [data-close]').forEach(button => {
    button.addEventListener('click', () => dialog.close());
  });
  // A click outside the box closes it. What was typed is kept for next time.
  let pressed_outside = false;
  const outside = event => {
    const bounds = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom);
  };
  dialog.addEventListener('pointerdown', event => { pressed_outside = outside(event); });
  dialog.addEventListener('click', event => { if (pressed_outside && outside(event)) dialog.close(); });
  dialog.addEventListener('close', () => opener?.focus());

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (send_button.disabled) return;
    send_button.disabled = true;
    send_button.textContent = 'Sending…';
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
      done_panel.hidden = false;
      done_panel.querySelector('h2').focus();
    } catch {
      status.innerHTML = 'Your message couldn’t be sent. Please try again, or email us using the address in our <a href="legal/impressum.html">legal notice</a>.';
    } finally {
      send_button.disabled = false;
      send_button.textContent = 'Send message';
    }
  });

  document.querySelector('#year').textContent = String(new Date().getFullYear());
})();
