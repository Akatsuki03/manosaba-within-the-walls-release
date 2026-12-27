// No game state lives in this module. Folding never destroys an input or its request.
export function mountMobileControls(doc, win = window) {
  const layout = win.matchMedia(doc.getElementById('mobile-layout').media);
  const $ = id => doc.getElementById(id);
  const viewport = win.visualViewport;
  const fold = $('mobile-fold'), desk = $('action-form');
  const speech = $('speech-text'), note = $('mobile-draft');
  const isField = el => el?.matches?.('textarea, input:not([type=hidden]), select, [contenteditable=true]');
  const show = active => {
    fold.setAttribute('aria-expanded', String(active));
    desk.toggleAttribute('data-folded', !active);
    fold.textContent = active ? '收起行动' : '展开行动';
    updateNote();
  };
  function updateNote() {
    if (!layout.matches) return;
    note.textContent = !desk.hasAttribute('data-folded') ? ''
      : !$('player-control-retry').hidden ? '待续接' : !$('player-control-confirmation').hidden ? '尚未提交'
        : speech.value || $('action').value ? '草稿已保留' : '';
  }
  fold.addEventListener('click', () => {
    const opening = desk.hasAttribute('data-folded');
    show(opening);
    if (opening) requestAnimationFrame(() => fold.scrollIntoView({block:'nearest'}));
  });
  desk.addEventListener('input', updateNote);
  const pending = new MutationObserver(updateNote);
  for (const id of ['player-control-retry', 'player-control-confirmation'])
    pending.observe($(id), {attributes:true, attributeFilter:['hidden']});
  mountPhoneSheet(doc, win, layout);
  // A cancelled seal follows the same guarded close path as Escape, never its confirm command.
  const hint = doc.createElement('p');
  hint.className = 'execution-seal-instruction compact-only';
  hint.textContent = '按住印章 5.5 秒，填满后松开确认。';
  const cancel = doc.createElement('button');
  cancel.type = 'button'; cancel.id = 'case-execution-cancel'; cancel.textContent = '取消确认';
  cancel.addEventListener('click', () => {
    const dialog = $('case-execution-dialog');
    if (dialog.open && dialog.dispatchEvent(new Event('cancel', {cancelable:true}))) dialog.close();
  });
  const refresh = () => {
    if (layout.matches) {
      const stage = doc.querySelector('.execution-seal-stage');
      stage.prepend(hint); stage.append(cancel);
      $('action').setAttribute('enterkeyhint', 'enter');
      speech.setAttribute('enterkeyhint', 'enter');
      updateNote();
    } else {
      hint.remove(); cancel.remove();
      $('action').removeAttribute('enterkeyhint'); speech.removeAttribute('enterkeyhint');
      doc.documentElement.style.removeProperty('--ime-inset');
    }
    viewportChange();
  };
  let frame = 0;
  function viewportChange() {
    if (frame || !layout.matches) return;
    frame = win.requestAnimationFrame(() => {
      frame = 0;
      if (!layout.matches) return;
      const active = doc.activeElement;
      const focused = isField(active);
      // adjustResize may already have shrunk innerHeight. Account only for a remaining overlay.
      const overlay = viewport && focused && viewport.scale === 1
        ? Math.max(0, Math.ceil(win.innerHeight - viewport.height - viewport.offsetTop)) : 0;
      doc.documentElement.style.setProperty('--ime-inset', overlay + 'px');
      if (!focused || !viewport || viewport.scale !== 1) return;
      const rect = active.getBoundingClientRect();
      if (rect.top < viewport.offsetTop || rect.bottom > viewport.offsetTop + viewport.height)
        active.scrollIntoView({block:'center', inline:'nearest'});
    });
  }
  layout.addEventListener('change', refresh);
  for (const name of ['focusin', 'focusout']) doc.addEventListener(name, viewportChange);
  viewport?.addEventListener('resize', viewportChange);
  win.addEventListener('resize', viewportChange);
  refresh();
  return { get active() { return layout.matches; }, reveal() { if (layout.matches) show(true); } };
}

// Keep the live terminal (including media, scrollable panes and an unconfirmed vote) in one place.
function mountPhoneSheet(doc, win, layout) {
  const phone = doc.querySelector('#game-screen .phone');
  const dialog = doc.getElementById('mobile-phone-dialog');
  const trigger = doc.getElementById('mobile-terminal');
  const notice = doc.getElementById('mobile-phone-notice');
  const game = doc.getElementById('game-screen');
  const ballot = doc.getElementById('phone-ballot'), verdict = doc.getElementById('phone-execution');
  const docked = win.matchMedia('(min-width: 760px) and (min-height: 541px), (horizontal-viewport-segments: 2)');
  const dock = phone.parentNode, next = phone.nextSibling;
  const compact = () => layout.matches && !docked.matches;
  let reading, drag;

  function place() {
    const overlay = compact();
    trigger.hidden = !overlay;
    if (overlay && phone.parentNode !== dialog) dialog.append(phone);
    if (!overlay && phone.parentNode === dialog) {
      if (dialog.open) dialog.close();
      dock.insertBefore(phone, next);
    }
  }
  layout.addEventListener('change', place);
  docked.addEventListener('change', place);
  place();

  function updateNotice() {
    const text = !verdict.hidden ? '待确认' : !ballot.hidden ? '待投票' : '';
    if (notice.textContent !== text) {
      notice.textContent = text;
      trigger.setAttribute('aria-label', text ? `打开手机，${text}` : '打开手机');
      if (!text && dialog.open) dialog.close();
    }
    if (game.hidden && dialog.open) dialog.close();
  }
  const status = new MutationObserver(updateNotice);
  for (const node of [ballot, verdict, game]) status.observe(node, { attributes: true, attributeFilter: ['hidden'] });
  updateNotice();

  function open() {
    if (!compact() || game.hidden || doc.querySelector('dialog[open]')) return;
    reading = [doc.scrollingElement, game.querySelector('main'), doc.getElementById('log')].map(el => [el, el.scrollTop]);
    trigger.setAttribute('aria-expanded', 'true');
    dialog.showModal();
  }
  // After a swipe Chromium can send the next tap without a click. Defer only that fallback,
  // so a normal compatibility click still lands on the trigger, never on a control inside the phone.
  let tap;
  trigger.addEventListener('click', () => { tap = undefined; open(); });
  trigger.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.pointerType === 'touch') tap = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  trigger.addEventListener('pointercancel', () => { tap = undefined; });
  trigger.addEventListener('pointerup', e => {
    if (tap?.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) >= 10) { tap = undefined; return; }
    win.requestAnimationFrame(() => {
      if (tap?.id === e.pointerId) { tap = undefined; open(); }
    });
  });
  doc.getElementById('mobile-back').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    resetDrag();
    trigger.setAttribute('aria-expanded', 'false');
    if (reading && compact() && !game.hidden && !doc.querySelector('dialog[open]')) {
      trigger.focus({ preventScroll: true });
      for (const [el, top] of reading) el.scrollTop = top;
    }
    reading = undefined;
  });
  // Chromium can retarget a tap just outside the frame to the closest focusable node.
  // Use the contact origin, not the adjusted click coordinates, for light dismissal.
  let backdrop = false;
  dialog.addEventListener('click', event => {
    if (backdrop && (event.target === dialog || event.target === phone)) dialog.close();
    backdrop = false;
  });

  // Never intercept scrolling, volume sliders, candidate selection or the separate hold-to-confirm seal.
  function resetDrag() {
    drag = undefined;
    dialog.style.removeProperty('--phone-pull');
  }
  dialog.addEventListener('pointerdown', e => {
    const r = dialog.getBoundingClientRect();
    backdrop = e.isPrimary && e.button === 0 && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (backdrop) { dialog.setPointerCapture(e.pointerId); return; }
    if (!e.isPrimary || e.button !== 0 || !e.target.closest('#mobile-grip, .phone-status, .phone-date, .phone-app-heading')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    dialog.setPointerCapture(e.pointerId);
  });
  dialog.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    dialog.style.setProperty('--phone-pull', `${Math.max(0, e.clientY - drag.y)}px`);
  });
  dialog.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const dy = e.clientY - drag.y;
    if (dy >= 60 && dy > Math.abs(e.clientX - drag.x)) dialog.close();
    resetDrag();
  });
  dialog.addEventListener('lostpointercapture', e => { if (drag?.id === e.pointerId) resetDrag(); });
}
