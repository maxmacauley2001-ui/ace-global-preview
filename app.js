(() => {
  'use strict';
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const html = document.documentElement;
  const header = one('.masthead');
  const menu = one('.menu-toggle');
  const language = one('.language-trigger');
  const choices = one('#languages');
  const hero = one('.hero');
  const slides = all('.slide');
  const images = all('.scene');
  let current = 0;

  // Keep the English text in the HTML, including the fallback when scripts are disabled.
  const translations = [];
  for (const [source, attribute] of [
    ['data-nl', null], ['data-alt-nl', 'alt'], ['data-label-nl', 'aria-label'], ['data-href-nl', 'href']
  ]) {
    for (const node of all('[' + source + ']')) {
      const en = attribute ? node.getAttribute(attribute) : node.textContent;
      const nl = node.getAttribute(source);
      translations.push(lang => {
        const value = lang === 'nl' ? nl : en;
        if (attribute) node.setAttribute(attribute, value);
        else node.textContent = value;
      });
    }
  }

  function localise(lang) {
    html.lang = lang;
    translations.forEach(translate => translate(lang));
    one('span', language).textContent = lang.toUpperCase();
    all('[data-lang]').forEach(option => option.setAttribute('aria-pressed', option.dataset.lang === lang));
    document.title = lang === 'nl' ? 'ACE Global — Conceptontwikkelaars' : 'ACE Global — Concept developers';
    hero.setAttribute('aria-roledescription', lang === 'nl' ? 'carrousel' : 'carousel');
    one('.copy-status').textContent = '';
    updateHeader();
  }

  function showLanguages(open) {
    language.setAttribute('aria-expanded', open);
    choices.hidden = !open;
    if (open) one('[aria-pressed=true]', choices).focus({preventScroll: true});
  }
  function showMenu(open) {
    menu.setAttribute('aria-expanded', open);
    header.classList.toggle('expanded', open);
    if (open) one('nav a').focus({preventScroll: true});
  }
  menu.addEventListener('click', () => showMenu(!header.classList.contains('expanded')));
  language.addEventListener('click', () => {
    showMenu(false);
    showLanguages(choices.hidden);
  });
  choices.addEventListener('click', event => {
    const option = event.target.closest('[data-lang]');
    if (!option) return;
    localise(option.dataset.lang);
    try { localStorage.setItem('ace.language', html.lang); } catch { /* Storage is optional for local previews. */ }
    showLanguages(false);
    language.focus({preventScroll: true});
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.language')) showLanguages(false);
    if (event.target.closest('a') || !header.contains(event.target)) showMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.language')) showLanguages(false);
    if (!header.contains(event.target)) showMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!choices.hidden) {
      showLanguages(false);
      language.focus();
    } else if (header.classList.contains('expanded')) {
      showMenu(false);
      menu.focus();
    }
  });
  matchMedia('(max-width: 960px)').addEventListener('change', () => showMenu(false));

  const links = all('nav a');
  const sections = links.map(link => one(link.hash));
  function updateHeader() {
    header.classList.toggle('paper', window.scrollY > 26);
    const offset = Math.min(innerHeight * .42, 340);
    let active = sections.findLastIndex(section => section.getBoundingClientRect().top <= offset);
    if (window.scrollY + innerHeight >= html.scrollHeight - 2) active = sections.length - 1;
    links.forEach((link, index) => {
      if (active === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('resize', updateHeader);
  let preferred;
  try { preferred = localStorage.getItem('ace.language'); } catch { /* File previews can disallow storage. */ }
  localise(preferred === 'nl' ? 'nl' : 'en');

  // The five axes and nineteen sections are measured from ACE's public hero mesh.
  // Project rings instead of shipping a WebGL engine, shaders or the full model.
  const orbit = one('.orbit');
  const canvas = one('canvas', orbit);
  const control = one('.motion');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const context = canvas.getContext('2d');
  const sets = [
    [-.414,.644,.643,[[86.5,50.2,2.4],[65.3,75.7,3.2],[49.4,86.9,1.8],[38.7,92.2,1.2],[31.6,94.9,.7]]],
    [-.605,.042,-.795,[[98.4,22.9,2.5],[91.6,42.5,4.1],[81.5,59.7,2.2],[71.4,71.4,1]]],
    [-.690,-.710,.139,[[100.8,15.8,1.8],[97,31.4,2.1],[91.2,45.6,.9]]],
    [-.098,-.880,-.464,[[101,13.9,2.2],[98.3,27,3.2],[93.4,40.9,1.8],[87.5,52.5,.9]]],
    [.914,.323,-.247,[[100.8,15.8,1.9],[97,31.4,2.1],[91.2,45.6,.9]]]
  ];
  let yaw = 1.18, focusX = 0, focusY = 0, dx = 0, dy = 0;
  let previous = 0, frame = 0, visible = true, paused = reduce.matches;

  function drawGlobe() {
    if (!context) return;
    const c = context;
    const scale = canvas.width / 225;
    c.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
    c.clearRect(-113,-113,226,226);
    const cos = Math.cos(yaw + dx), sin = Math.sin(yaw + dx);
    const pitch = .05 + dy;
    // At projected distance u from the axis, depth is (offset - u*lateral)/z.
    // Fade as each ring rounds the horizon to keep the near and far sides continuous.
    for (const [a,b,d,rings] of sets) {
      const x = a*cos+d*sin, k = d*cos-a*sin;
      const y = b*Math.cos(pitch)-k*Math.sin(pitch);
      const z = k*Math.cos(pitch)+b*Math.sin(pitch);
      const lateral = Math.max(.001,Math.hypot(x,y));
      const azimuth = Math.atan2(-y,x);
      for (const [off,r,w] of rings) {
        const near = (off-z*42)/lateral, far = (off+z*42)/lateral;
        const gx=x/lateral, gy=-y/lateral;
        const tone=c.createLinearGradient(near*gx,near*gy,far*gx,far*gy);
        tone.addColorStop(0,'rgba(255,255,255,.98)');
        tone.addColorStop(.42,'rgba(255,255,255,.88)');
        tone.addColorStop(.68,'rgba(255,255,255,.29)');
        tone.addColorStop(1,'rgba(255,255,255,.16)');
        c.strokeStyle=tone;
        c.lineWidth=w*1.17;
        c.beginPath();
        c.ellipse(off*x,-off*y,Math.max(.001,Math.abs(z*r)),r,azimuth,0,Math.PI*2);
        c.closePath();
        c.stroke();
      }
    }
  }
  function fitGlobe() {
    const width = Math.min(1792,Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1,2)));
    if (width > 0 && canvas.width !== width) canvas.width = canvas.height = width;
    drawGlobe();
  }
  function animate(now) {
    const dt = previous ? Math.min((now-previous)/1000,.05) : 0;
    previous=now;
    yaw += dt*.12;
    const easing = 1-Math.exp(-dt*3);
    dx += (focusX-dx)*easing;
    dy += (focusY-dy)*easing;
    drawGlobe();
    frame = requestAnimationFrame(animate);
  }
  function playIfVisible() {
    cancelAnimationFrame(frame);
    previous=0;
    if (!paused && visible && !document.hidden && current === 0 && !one('dialog[open]')) frame=requestAnimationFrame(animate);
  }
  function setMotion(stop) {
    paused=stop;
    control.classList.toggle('paused',paused);
    one('.pause-label',control).hidden=paused;
    one('.play-label',control).hidden=!paused;
    playIfVisible();
  }
  if (context) {
    new ResizeObserver(fitGlobe).observe(canvas);
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;playIfVisible()}).observe(orbit);
    document.addEventListener('visibilitychange',playIfVisible);
    const watchDialogs = new MutationObserver(playIfVisible);
    all('dialog').forEach(d=>watchDialogs.observe(d,{attributes:true,attributeFilter:['open']}));
    hero.addEventListener('pointermove',ev=>{
      if (ev.pointerType!=='mouse'||paused) return;
      focusX=(ev.clientX/innerWidth-.5)*.49;
      focusY=(ev.clientY/innerHeight-.5)*.26;
    });
    hero.addEventListener('pointerleave',()=>{focusX=focusY=0;});
    control.addEventListener('click',()=>setMotion(!paused));
    reduce.addEventListener('change',()=>setMotion(reduce.matches));
    fitGlobe();
    setMotion(paused);
  } else {
    orbit.classList.add('still');
    control.hidden=true;
  }

  // The slides only change on request. Buttons, swipe and keyboard use the same sequence.
  function goToSlide(index) {
    current = (index + slides.length) % slides.length;
    images.forEach((image, i) => image.classList.toggle('current', i === current));
    slides.forEach((slide, i) => {
      slide.hidden = i !== current;
      slide.classList.toggle('arrive', i === current);
    });
    hero.classList.toggle('photo-active',current!==0);
    images.forEach((element,i)=>{element.inert=i!==current;});
    control.hidden=current!==0 || !context;
    one('.gallery-link').hidden=current===0;
    playIfVisible();
    one('#current-number').textContent = String(current + 1).padStart(2, '0');
    one('.track').style.setProperty('--part', (current + 1) / slides.length);
  }
  images.forEach((element,index)=>{element.inert=index!==0;});
  one('.prev').addEventListener('click', () => goToSlide(current - 1));
  one('.next').addEventListener('click', () => goToSlide(current + 1));
  hero.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const fromSlide = event.target.closest('.slide,.scene,.gallery-link,.motion');
    goToSlide(current + (event.key === 'ArrowLeft' ? -1 : 1));
    if (fromSlide) one('a', slides[current]).focus({ preventScroll: true });
  });
  let start;
  hero.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  hero.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.8) goToSlide(current + (dx > 0 ? -1 : 1));
    start = null;
  }, { passive: true });

  for (const group of all('.tabs')) {
    const tabs = all('[role=tab]', group);
    function selectTab(tab) {
      tabs.forEach(item => {
        const selected = item === tab;
        item.setAttribute('aria-selected', selected);
        item.tabIndex = selected ? 0 : -1;
        document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
      });
      all('[data-for]', group).forEach(layer => layer.classList.toggle('on', layer.dataset.for === tab.getAttribute('aria-controls')));
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectTab(tab));
      tab.addEventListener('keydown', event => {
        const destinations = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 };
        if (!Object.hasOwn(destinations, event.key)) return;
        event.preventDefault();
        const target = tabs[(destinations[event.key] + tabs.length) % tabs.length];
        selectTab(target);
        target.focus();
      });
    });
  }

  const viewer = one('#views');
  const figures = all('figure', viewer);
  const thumbnails = all('.thumbnails button', viewer);
  const zoomToggle=one('.zoom-toggle',viewer);
  zoomToggle.addEventListener('click',()=>one('figure:not([hidden]) .plan-zoom', viewer).click());
  function sizePlan(pan, large) {
    one('span:first-child',zoomToggle).hidden=large;
    one('span:last-child',zoomToggle).hidden=!large;
    one('.plan-zoom',pan).setAttribute('aria-pressed',String(large));
    pan.classList.toggle('magnified',large);
    pan.scrollTop = pan.scrollLeft = 0;
  }
  for(const pan of all('.plan-pan',viewer)){
    one('.plan-zoom',pan).addEventListener('click',()=>sizePlan(pan,!pan.classList.contains('magnified')));
  }
  let viewIndex = 0;
  function showView(index) {
    for (const pan of all('.plan-pan.magnified', viewer)) sizePlan(pan,false);
    viewIndex = (index + figures.length) % figures.length;
    figures.forEach((figure, i) => { figure.hidden = i !== viewIndex; });
    zoomToggle.hidden=!one('.plan-zoom',figures[viewIndex]);
    thumbnails.forEach((button, i) => button.setAttribute('aria-pressed', i === viewIndex));
    const selectedThumb=thumbnails[viewIndex];
    const strip=selectedThumb.parentElement;
    strip.scrollLeft = selectedThumb.offsetLeft-(strip.clientWidth-selectedThumb.offsetWidth)/2;
    one('output', viewer).textContent = String(viewIndex + 1).padStart(2, '0') + ' / ' + String(figures.length).padStart(2, '0');
  }
  thumbnails.forEach((button, i) => button.addEventListener('click', () => showView(i)));
  one('.view-prev').addEventListener('click', () => showView(viewIndex - 1));
  one('.view-next').addEventListener('click', () => showView(viewIndex + 1));
  viewer.addEventListener('keydown', event => {
    if (event.target.closest('.magnified')) return;
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    showView(viewIndex + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  let viewStart;
  viewer.addEventListener('touchstart', event => {
    if(event.target.closest('.magnified')){viewStart=null;return;}
    viewStart = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  viewer.addEventListener('touchend', event => {
    if (!viewStart) return;
    const dx = event.changedTouches[0].clientX - viewStart.clientX;
    const dy = event.changedTouches[0].clientY - viewStart.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.8 * Math.abs(dy)) showView(viewIndex + (dx > 0 ? -1 : 1));
    viewStart = null;
  }, {passive: true});
  // When opened inside the concept panel, leave it in place under the viewer.
  for (const button of all('.view-study')) button.addEventListener('click', () => {
    showView(Number(button.dataset.view));
    viewer.showModal();
    showView(viewIndex);
  });

  all('a.brand').forEach(brand=>brand.addEventListener('click',()=>goToSlide(0)));
  const tourButtons=all('.tour-select button');
  const stops=all('.tour-panels figure');
  function stopAt(i) {
    stops.forEach((panel,index)=>{panel.hidden=index!==i;});
    tourButtons.forEach((button,index)=>button.setAttribute('aria-pressed',String(index===i)));
  }
  tourButtons.forEach((button,i)=>{
    button.addEventListener('click',()=>stopAt(i));
    button.addEventListener('keydown',event=>{
      const key=event.key, n=tourButtons.length;
      const to={ArrowLeft:(i+n-1)%n, ArrowRight:(i+1)%n,Home:0,End:n-1}[key];
      if(to===undefined)return;
      event.preventDefault();
      stopAt(to);
      tourButtons[to].focus();
    });
  });
  // A project hash opens a native modal without losing the underlying scroll position.
  const dialogs = all('dialog');
  function syncProject() {
    const target = dialogs.find(dialog => '#' + dialog.id === location.hash);
    for (const dialog of dialogs) {
      if (dialog.open && dialog !== target) dialog.close();
    }
    if (target && !target.open) {
      showMenu(false);
      target.showModal();
      if(target===viewer)showView(viewIndex);
      target.scrollTop = 0;
    }
  }
  function dismissProject() {
    if (viewer.open && one('#layer-cake').open) {
      viewer.close();
      return;
    }
    if (history.state?.aceOverlay) {
      history.back();
    } else {
      history.replaceState(null, '', '#projects');
      syncProject();
      one('#projects').scrollIntoView({ behavior: 'instant' });
    }
  }
  for (const dialog of dialogs) {
    all('a[href="#' + dialog.id + '"]').forEach(link => {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
        event.preventDefault();
        if (dialog === viewer) showView(Number(link.dataset.view ?? [0, 1, 3][current]));
        history.pushState({aceOverlay: true}, '', link.hash);
        syncProject();
      });
    });
    one('.close', dialog).addEventListener('click', dismissProject);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      dismissProject();
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dismissProject();
    });
  }
  window.addEventListener('hashchange', syncProject);
  window.addEventListener('popstate', syncProject);
  syncProject();

  const copy = one('.copy');
  const status = one('.copy-status');
  let feedbackTimeout;
  copy.addEventListener('click', async () => {
    const address = one('.email a');
    let copied = false;
    try {
      await navigator.clipboard.writeText(address.textContent.trim());
      copied = true;
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(address);
      try { copied = document.execCommand('copy'); } catch { /* Leave the email selected. */ }
      if (copied) selection.removeAllRanges();
    }
    const dutch = html.lang === 'nl';
    status.textContent = copied ? (dutch ? 'E-mailadres gekopieerd' : 'Email copied') :
      (dutch ? 'Selectie kopiëren met Ctrl+C of ⌘C' : 'Press Ctrl+C or ⌘C to copy');
    one('use', copy).setAttribute('href', copied ? '#check' : '#copy');
    clearTimeout(feedbackTimeout);
    feedbackTimeout = setTimeout(() => {
      status.textContent = '';
      one('use', copy).setAttribute('href', '#copy');
    }, 3500);
  });
})();
