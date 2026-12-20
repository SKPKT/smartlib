(() => {
  const eligible = () => !!(window._tok && /^(admin(?:istrator)?|super[ -]?admin|pentadbir(?: sekolah)?|gpm|guru perpustakaan(?: dan media)?|guru media)$/i.test(String(window._mR || '').trim()));

  // Movable LIBRA bubble. Uses Pointer Events for mouse, touch and stylus.
  // The saved relative position is reapplied across reloads/orientation changes.
  function makeDraggable(node) {
    const key = 'smartlib.libra.launcher-position.v1';
    const margin = 10;
    let gesture = null, swallowClick = false, swallowTimer = null;
    let saved = null;
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      if (value && Number.isFinite(value.x) && Number.isFinite(value.y) &&
          value.x >= 0 && value.x <= 1 && value.y >= 0 && value.y <= 1) saved = value;
    } catch (_) {}

    const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
    function bounds() {
      const view = window.visualViewport;
      const left = view?.offsetLeft || 0, top = view?.offsetTop || 0;
      const width = view?.width || window.innerWidth, height = view?.height || window.innerHeight;
      return {
        left: left + margin,
        top: top + margin,
        right: Math.max(left + margin, left + width - node.offsetWidth - margin),
        bottom: Math.max(top + margin, top + height - node.offsetHeight - margin)
      };
    }
    function place(x, y) {
      const b = bounds();
      node.style.right = 'auto';
      node.style.bottom = 'auto';
      node.style.left = clamp(x, b.left, b.right) + 'px';
      node.style.top = clamp(y, b.top, b.bottom) + 'px';
    }
    function persist() {
      const b = bounds(), r = node.getBoundingClientRect();
      saved = {
        x: b.right > b.left ? clamp((r.left - b.left) / (b.right - b.left), 0, 1) : 0,
        y: b.bottom > b.top ? clamp((r.top - b.top) / (b.bottom - b.top), 0, 1) : 0
      };
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch (_) {}
    }
    function restore() {
      if (!saved || !node.isConnected) return;
      const b = bounds();
      place(b.left + saved.x * (b.right - b.left), b.top + saved.y * (b.bottom - b.top));
    }
    function down(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      // A new gesture always permits a new tap, even if the prior drag emitted no click.
      swallowClick = false;
      const r = node.getBoundingClientRect();
      gesture = { id: e.pointerId, startX: e.clientX, startY: e.clientY,
                  left: r.left, top: r.top, moved: false };
      try { node.setPointerCapture(e.pointerId); } catch (_) {}
    }
    function move(e) {
      if (!gesture || e.pointerId !== gesture.id) return;
      const dx = e.clientX - gesture.startX, dy = e.clientY - gesture.startY;
      if (!gesture.moved && Math.hypot(dx, dy) < 8) return;
      gesture.moved = true;
      node.classList.add('libra-dragging');
      if (e.cancelable) e.preventDefault();
      place(gesture.left + dx, gesture.top + dy);
    }
    function stop(e, cancelled = false) {
      if (!gesture || e.pointerId !== gesture.id) return;
      if (gesture.moved && !cancelled) {
        persist();
        swallowClick = true;
        clearTimeout(swallowTimer);
        swallowTimer = setTimeout(() => { swallowClick = false; }, 500);
      }
      node.classList.remove('libra-dragging');
      try { if (node.hasPointerCapture(e.pointerId)) node.releasePointerCapture(e.pointerId); } catch (_) {}
      gesture = null;
    }
    function stopClick(e) {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopImmediatePropagation(); // Prevent opening the panel after dragging.
    }
    function keyboard(e) {
      const steps = {ArrowUp:[0,-24],ArrowDown:[0,24],ArrowLeft:[-24,0],ArrowRight:[24,0]};
      if (!steps[e.key]) return;
      e.preventDefault();
      const r = node.getBoundingClientRect();
      place(r.left + steps[e.key][0], r.top + steps[e.key][1]);
      persist();
    }
    node.title = 'Seret untuk alih LIBRA AI; ketik untuk buka. Guna anak panah pada papan kekunci untuk alih.';
    node.setAttribute('aria-label', 'Buka LIBRA AI. Seret butang untuk mengalihkannya.');
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', stop);
    node.addEventListener('pointercancel', e => stop(e, true));
    node.addEventListener('click', stopClick, true);
    node.addEventListener('keydown', keyboard);
    window.addEventListener('resize', restore);
    window.visualViewport?.addEventListener('resize', restore);
    window.visualViewport?.addEventListener('scroll', restore);
    restore();
    return () => {
      clearTimeout(swallowTimer);
      window.removeEventListener('resize', restore);
      window.visualViewport?.removeEventListener('resize', restore);
      window.visualViewport?.removeEventListener('scroll', restore);
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', stop);
      node.removeEventListener('click', stopClick, true);
      node.removeEventListener('keydown', keyboard);
    };
  }

  function start() {
    const login = document.getElementById('lw');
    if (!login) return;
    let button, panel, generation = 0, releaseDraggable = null;
    async function request(action, payload = {}, signal) {
      if (!eligible()) throw new Error('Log masuk sebagai Admin/GPM untuk menggunakan LIBRA.');
      const controller = new AbortController(), abort = () => controller.abort();
      if (signal?.aborted) abort();
      signal?.addEventListener('abort', abort, {once:true});
      const timer = setTimeout(abort, ['libra_advice','libra_plan'].includes(action)?110000:50000);
      const token = window._tok;
      try {
        const res = await fetch(GAS,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...payload,action,sessionToken:token}),signal:controller.signal});
        if (!res.ok) throw new Error('Pelayan SMARTLIB tidak dapat dicapai.');
        const json = await res.json();
        if (window._tok !== token || !eligible()) throw new Error('Sesi LIBRA telah berubah.');
        if (!json?.ok) throw new Error(json?.error || 'Permintaan LIBRA gagal.');
        if(action==='libra_review' && json.data?.changed) {
          const book=(D.buku||[]).find(b=>String(b.id)===json.data.book_id);
          if(book){book.no_panggilan=json.data.no_panggilan;window.upsertBookIndex?.(book);}
        }
        return json.data;
      } catch(error) {
        if(controller.signal.aborted&&!signal?.aborted) throw new Error('Permintaan LIBRA tamat masa. Cuba lagi.');
        if(error instanceof TypeError) throw new Error('Sambungan ke backend SMARTLIB gagal. Cuba lagi.');
        throw error;
      } finally { clearTimeout(timer); signal?.removeEventListener('abort',abort); }
    }
    function sync() {
      const show = eligible() && getComputedStyle(login).display === 'none';
      if (!show) { if(button||panel)generation++; releaseDraggable?.();releaseDraggable=null; panel?.close();panel=null;button?.remove();button=null;return; }
      if (button) return;
      if (!document.querySelector('[data-libra-style]')) {
        const style=document.createElement('link');style.rel='stylesheet';style.href='./libra.css?v=20261220.1';style.dataset.libraStyle='';document.head.append(style);
      }
      button=document.createElement('button');button.type='button';button.id='libra-launcher';button.setAttribute('aria-label','Buka LIBRA AI');button.setAttribute('aria-haspopup','dialog');
      button.innerHTML='<img src="./libra-robot.webp" alt=""><span>LIBRA AI</span>';
      button.onclick=async()=>{
        if (!eligible() || !button) return;
        if (panel) { panel.show(); return; }
        const launch=button, ticket=++generation;launch.disabled=true;
        try { const {createLibra}=await import('./libra.js'); if(ticket===generation && eligible() && button===launch) {panel=createLibra(request,launch);panel.show();} }
        catch { if(ticket===generation)toast('LIBRA AI tidak dapat dimuatkan. Cuba lagi.','er'); }
        finally { launch.disabled=false; }
      };
      document.body.append(button);
      releaseDraggable = makeDraggable(button);
    }
    new MutationObserver(sync).observe(login,{attributes:true,attributeFilter:['style','class','hidden']});
    sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
