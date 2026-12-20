// Native scroll snapping keeps touch and trackpad navigation independent of the 3D controls.
function caseCarousel(host, track, label, mount) {
  const cards = [...track.children];
  const previous = document.createElement('button');
  const next = document.createElement('button');
  const dots = document.createElement('div');
  dots.className = 'case-dots';
  track.tabIndex = 0;
  track.setAttribute('aria-label', label + ' carousel');
  track.setAttribute('role','region');
  let current = 0, last = -1;
  const stride = () => cards[1].offsetLeft - cards[0].offsetLeft;
  function move(index) {
    track.scrollTo({left:Math.min(last,Math.max(0,index))*stride(),
      behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  for (const [button,direction] of [[previous,-1],[next,1]]) {
    button.type = 'button';
    button.className = 'case-arrow';
    button.textContent = direction < 0 ? '←' : '→';
    button.setAttribute('aria-label',(direction < 0?'Previous ':'Next ') + label);
    button.onclick = () => move(current+direction);
  }
  host.replaceChildren(previous,dots,next);
  function update() {
    const max = Math.round((track.scrollWidth-track.clientWidth)/stride());
    if (last !== max) {
      last = max;
      dots.replaceChildren(...cards.slice(0,last+1).map((card,i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label','Show ' + card.getAttribute('aria-label'));
        dot.onclick = () => move(i);
        return dot;
      }));
    }
    current = Math.min(last,Math.max(0,Math.round(track.scrollLeft/stride())));
    previous.disabled = current === 0;
    next.disabled = current === last;
    [...dots.children].forEach((dot,i)=>dot.setAttribute('aria-current',i===current?'true':'false'));
    const end = current + cards.length - last;
    cards.forEach((card,i) => {
      card.inert = i < current || i >= end;
      if (mount) mount(card,i,i>=current-1 && i<=end);
    });
  }
  track.scrollLeft = 0;
  track.onscroll = update;
  track.onkeydown = e => {
    if (e.target !== track || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    move(current + (e.key==='ArrowLeft'?-1:1));
  };
  const observer = new ResizeObserver(update);
  observer.observe(track);
  update();
  return () => observer.disconnect();
}
