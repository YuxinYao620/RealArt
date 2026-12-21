(async () => {
  const grid = document.getElementById('gallery-grid');
  const groups = document.getElementById('gallery-groups');
  const selector = document.getElementById('gallery-selector');
  const info = document.getElementById('gallery-info');
  const collections = [
    ['wild','Photos','All examples in this collection are in-the-wild photos. Codex supplies the part hierarchy. VGGT-Ω or Depth Anything 3 estimates the point cloud from each photo.'],
    ['lwnp','Lightwheel','VGGT-Ω estimates each point cloud from a Lightwheel image without the ground-truth camera pose. The part hierarchy is supplied.'],
    ['real','Real scenes','These examples use point clouds from the Aria Digital Twin and HOI4D datasets.']
  ];
  try {
    const response = await fetch('gallery/demo.json');
    if (!response.ok) throw new Error(response.status);
    const {items} = await response.json();
    const button = (label, action) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = action;
      return b;
    };
    let disconnect;
    function select([section, label, description]) {
      const examples = items.map((item,index) => ({...item,index})).filter(i => i.sec === section);
      for (const b of groups.children) b.setAttribute('aria-pressed', b.dataset.group === section);
      info.textContent = description;
      disconnect?.();
      grid.replaceChildren(...examples.map(item => {
        const card = document.createElement('article');
        card.setAttribute('aria-label',item.title);
        return card;
      }));
      disconnect = caseCarousel(selector,grid,'gallery example',(card,index,nearby) => {
        if (!nearby) {
          if (card.firstChild) card.replaceChildren();
          return;
        }
        if (card.firstChild) return;
        const item = examples[index];
        const frame = document.createElement('iframe');
        frame.title = label + ' · ' + item.title;
        frame.loading = 'lazy';
        frame.src = 'gallery/viewer.html?i=' + item.index;
        // Forward swipes on the title and observation strip across the iframe.
        // The model, buttons and articulation slider keep their own gestures.
        frame.addEventListener('load', () => {
          const doc = frame.contentDocument;
          let start;
          doc.addEventListener('touchstart', e => {
            start = e.touches.length === 1 && !e.target.closest('#gl,button,input')
              ? e.touches[0] : null;
          }, {passive:true});
          doc.addEventListener('touchend', e => {
            if (!start) return;
            const dx = e.changedTouches[0].clientX - start.clientX;
            const dy = e.changedTouches[0].clientY - start.clientY;
            start = null;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
              const arrows = selector.querySelectorAll('.case-arrow');
              arrows[dx < 0 ? 1 : 0].click();
            }
          }, {passive:true});
        });
        card.append(frame);
      });
    }
    for (const collection of collections) {
      const [key, label] = collection;
      const count = items.filter(i => i.sec === key).length;
      const b = button(label + ' (' + count + ')', () => select(collection));
      b.dataset.group = key;
      groups.append(b);
    }
    select(collections[0]);
  } catch (error) {
    info.textContent = 'The gallery could not load. Open the page through the demo server and reload.';
    console.error(error);
  }
})();
