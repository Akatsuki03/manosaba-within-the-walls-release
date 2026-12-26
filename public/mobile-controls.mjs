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
  $('mobile-terminal').addEventListener('click', () => {
    const phone = doc.querySelector('#game-screen .phone');
    phone.scrollIntoView({block:'start'});
    phone.focus({preventScroll:true});
  });
  $('mobile-back').addEventListener('click', () => {
    $('log').scrollIntoView({block:'start'});
    fold.focus({preventScroll:true});
  });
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
