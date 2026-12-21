/* Display saved research artifacts. Visualization primitives are reused from viewer-core.js. */
'use strict';
const byId = id => document.getElementById(id);
const assetPath = name => 'assets/' + name;
let pipelineId = 'Dishwasher051', pipelineStep = 0, pipelinePose = 0, methodArticulationViewer = null, methodViewToken = 0;
const pipelineStages = [['input','RGB image'],['points','Partial point cloud'],['voxel','Unsegmented voxels'],['segmented','Segmented voxels + axes'],['part_mesh','Part mesh + axes'],['textured','Textured mesh + axes']];
const pipelineDescriptions = [
  'The clean input image supplies appearance and visible shape.',
  'The observed partial point cloud provides geometric constraints, separately from the RGB image.',
  'The structure generator completes the occupied 64³ cells. Gray cubes show occupancy before part labels and joints are applied.',
  'The decoder assigns voxels to parts and predicts their joint axes. The articulation slider moves these segmented voxels along the saved joints.',
  'Part-aware refinement replaces the voxels with high-resolution part meshes. The same joint hierarchy controls their articulation.',
  'The textured part meshes retain the same predicted joints. Scrub the articulation state to inspect their motion.'
];
function methodThumbnail(stage) {
  const suffix = {input:'input',points:'points',voxel:'vox',segmented:'seg',part_mesh:'seg',textured:'tex_high'}[stage];
  if (stage === 'segmented') return assetPath('method/' + pipelineId + '_segmented_axes.png');
  return assetPath('pipeline/' + pipelineId + '_' + suffix + '.webp');
}
async function showPipelineStep(step) {
  const resetPaperView = pipelineStep < 2;
  pipelineStep = Math.max(0, Math.min(pipelineStages.length - 1, step));
  const token = ++methodViewToken;
  const [mode,label] = pipelineStages[pipelineStep];
  byId('pipeline-stage-title').textContent = label;
  byId('pipeline-stage-description').textContent = pipelineDescriptions[pipelineStep];
  byId('pipeline-stage-count').textContent = (pipelineStep + 1) + ' / ' + pipelineStages.length;
  byId('pipeline-progress-label').textContent = (pipelineStep + 1) + ' / ' + pipelineStages.length;
  byId('pipeline-previous').disabled = pipelineStep === 0;
  byId('pipeline-next').disabled = pipelineStep === pipelineStages.length - 1;
  poseSlider.disabled = true;
  motionButton.hidden = true;
  syncMotion();
  byId('pipeline-grid').querySelectorAll('.pipeline-stage').forEach((card,index) => {
    if (index === pipelineStep) card.setAttribute('aria-current','step');
    else card.removeAttribute('aria-current');
  });
  const image = byId('pipeline-frame-a'), viewport = byId('pipeline-viewport'), status = byId('pipeline-viewer-status');
  image.alt = pipelineId + ': ' + label;
  image.src = methodThumbnail(mode);
  image.hidden = pipelineStep >= 2;
  viewport.hidden = pipelineStep < 2;
  status.hidden = true;
  if (pipelineStep < 2) return;
  try {
    if (!methodArticulationViewer) methodArticulationViewer = new MethodArticulationViewer(viewport,status);
    await methodArticulationViewer.show(pipelineId,mode,pipelinePose,resetPaperView);
    if (token !== methodViewToken) return;
    methodArticulationViewer.render();
    poseSlider.disabled = pipelineStep < 3;
    motionButton.hidden = poseSlider.disabled;
    syncMotion();
  } catch (error) {
    if (token !== methodViewToken) return;
    console.error(error);
    image.hidden = false;viewport.hidden = true;
    status.textContent = 'Articulation requires WebGL. The saved stage is shown.';
    status.hidden = false;byId('pipeline-articulation').disabled = true;
  }
}
function updatePipeline() {
  byId('pipeline-grid').replaceChildren(...pipelineStages.map(([stage,label],index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'pipeline-stage';
    card.setAttribute('aria-label', 'Show ' + label);
    card.addEventListener('click', () => showPipelineStep(index));
    const badge = document.createElement('span');badge.className = 'micro';badge.textContent = String(index + 1).padStart(2,'0');
    const image = document.createElement('img');image.src = methodThumbnail(stage);image.alt = pipelineId + ': ' + label;image.loading = 'lazy';
    if (stage === 'segmented') image.onerror = () => {image.onerror = null;image.src = assetPath('pipeline/' + pipelineId + '_seg.webp');};
    const text = document.createElement('b');text.textContent = label;card.append(badge,image,text);return card;
  }));
  showPipelineStep(pipelineStep);
}
byId('pipeline-object').addEventListener('change',event => {
  pipelineId = event.target.value;pipelinePose = 0;phase = 0;playing = true;
  byId('pipeline-articulation').value = 0;byId('pipeline-pose-value').textContent = '0%';
  updatePipeline();
});
const poseSlider = byId('pipeline-articulation');
const motionButton = byId('pipeline-play');
let playing = true, inView = false, motionFrame, previousTime, phase = 0;
function setMethodPose(value) {
  poseSlider.value = value;
  pipelinePose = Number(poseSlider.value);
  byId('pipeline-pose-value').textContent = Math.round(pipelinePose * 100) + '%';
  methodArticulationViewer.setPose(pipelinePose);
}
function animateMotion(time) {
  const elapsed = previousTime == null ? 0 : Math.min(time - previousTime, 100);
  previousTime = time;
  phase = (phase + elapsed * Math.PI / 3000) % (2 * Math.PI);
  setMethodPose((1 - Math.cos(phase)) / 2);
  motionFrame = requestAnimationFrame(animateMotion);
}
function syncMotion() {
  cancelAnimationFrame(motionFrame);
  previousTime = null;
  motionButton.textContent = playing ? 'Pause motion' : 'Play motion';
  if (playing && inView && !poseSlider.disabled && !document.hidden) {
    motionFrame = requestAnimationFrame(animateMotion);
  }
}
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  syncMotion();
}).observe(byId('pipeline-viewport'));
document.addEventListener('visibilitychange', syncMotion);
motionButton.addEventListener('click', () => {
  playing = !playing;
  syncMotion();
});
function pauseMotion() {
  playing = false;
  syncMotion();
}
poseSlider.addEventListener('pointerdown', pauseMotion);
poseSlider.addEventListener('input', () => {
  pauseMotion();
  setMethodPose(poseSlider.value);
  phase = Math.acos(1 - 2 * pipelinePose);
});
byId('pipeline-previous').addEventListener('click',() => showPipelineStep(pipelineStep - 1));
byId('pipeline-next').addEventListener('click',() => showPipelineStep(pipelineStep + 1));
updatePipeline();

let comparisonId = 'Dishwasher036', comparisonState = 'high';
const methods = [['pact','PAct','Image + VLM prompts'],['instruct-particulate','Instruct-Particulate','Generated mesh + prompts'],['realart','RealArt','Observed points + supplied hierarchy'],['ground-truth','Ground truth','Reference geometry']];
function updateComparison() {
  byId('comparison-grid').replaceChildren(...methods.map(([key,name,setting]) => {
    const card = document.createElement('article');card.className = 'comparison-card' + (key === 'realart' ? ' ours' : '');
    const title = document.createElement('h3');title.textContent = name;
    const image = document.createElement('img');image.src = assetPath(`comparison/${comparisonId}_${key}_${comparisonState}.webp`);image.alt = `${name}, ${comparisonId}, ${comparisonState === 'low' ? 'rest pose' : 'articulated pose'}`;image.loading = 'lazy';
    const caption = document.createElement('span');caption.className = 'tag';caption.textContent = setting;card.append(title,image,caption);return card;
  }));
}
byId('comparison-object').addEventListener('change', event => {comparisonId = event.target.value;updateComparison();});
byId('comparison-state').addEventListener('click', event => {
  if (!event.target.dataset.state) return;comparisonState = event.target.dataset.state;
  byId('comparison-state').querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', button.dataset.state === comparisonState));updateComparison();
});updateComparison();

let controlCase = 'Dishwasher036', edited = false;
const controlCases = {
  Dishwasher036:{label:'Remove both racks',variant:'rmall',description:'A dishwasher door conceals an unseen interior. Request the full hierarchy, or remove both rack links.',full:'Full hierarchy → generated racks',edit:'Both rack links removed → an empty interior'},
  ToasterOven064:{label:'Replace rack with disc',variant:'swap_disc-finalA',description:'The same toaster oven observation supports two requests: a conventional rack, or a disc in its place.',full:'Rack in the hierarchy → generated rack',edit:'Disc in the hierarchy → generated disc'}
};
function updateControl() {
  const config = controlCases[controlCase], variant = edited ? config.variant : 'full';
  byId('control-input').src = assetPath(`control/${controlCase}_input.webp`);
  byId('control-input').alt = `Fixed input observation of ${controlCase}`;
  byId('control-output').src = assetPath(`control/${controlCase}_${variant}.webp`);
  byId('control-output').alt = edited ? config.edit : config.full;
  byId('control-tree').src = assetPath(`control/${controlCase}_${variant}.svg`);
  byId('control-tree').alt = `Requested hierarchy: ${edited ? config.label : 'all original parts'}`;
  byId('control-description').textContent = config.description;byId('control-result-label').textContent = edited ? config.edit : config.full;
  document.querySelector('[data-variant="edited"]').textContent = config.label;
  byId('variant-switch').querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', (button.dataset.variant === 'edited') === edited));
  document.querySelectorAll('[data-case]').forEach(button => button.setAttribute('aria-selected', button.dataset.case === controlCase));
}
document.querySelectorAll('[data-case]').forEach(button => button.addEventListener('click', () => {controlCase = button.dataset.case;edited = false;updateControl();}));
byId('variant-switch').addEventListener('click', event => {if (!event.target.dataset.variant) return;edited = event.target.dataset.variant === 'edited';updateControl();});
document.querySelectorAll('.control-tabs [role="tab"]').forEach((button,index,buttons) => button.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;event.preventDefault();const next = buttons[(index + 1) % buttons.length];next.focus();next.click();
}));
const realScenes = [['01_refrigerator','Refrigerator'],['02_lidded_bin','Lidded bin'],['07_folding_steps','Folding steps'],['15_coffee_maker','Coffee maker']];
const realScenePlayers = [];
const reduceSceneMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
byId('real-grid').replaceChildren(...realScenes.map(([key,label]) => {
  const card = document.createElement('article');card.className = 'real-card';card.setAttribute('aria-label', label);
  const title = document.createElement('h3');title.textContent = label;
  const video = document.createElement('video');video.className = 'real-video';
  video.src = assetPath(`real/${key}.mp4?v=orbit`);video.poster = assetPath(`real/${key}-poster.png`);
  video.controls = false;video.muted = true;video.defaultMuted = true;video.loop = true;video.playsInline = true;video.preload = 'metadata';
  video.setAttribute('aria-label', `${label}: indoor observation and animated articulated result`);
  const caption = document.createElement('p');
  caption.textContent = 'Indoor observation → articulated result';
  const player = {video,visible:false,userPaused:reduceSceneMotion,visibilityPause:false};
  video.tabIndex = 0;
  video.setAttribute('role','button');
  const updateLabel = () => video.setAttribute('aria-label', (video.paused ? 'Play ' : 'Pause ') + label + ' clip');
  updateLabel();
  video.addEventListener('play', updateLabel);
  video.addEventListener('pause', updateLabel);
  video.addEventListener('click', () => {
    if (video.paused) video.play().catch(updateLabel);
    else video.pause();
  });
  video.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      video.click();
    }
  });
  realScenePlayers.push(player);
  video.addEventListener('pause', () => {
    if (player.visibilityPause) {player.visibilityPause = false;return;}
    player.userPaused = true;
  });
  video.addEventListener('play', () => {player.userPaused = false;});
  card.append(title,video,caption);return card;
}));
caseCarousel(byId('real-selector'), byId('real-grid'), 'real scene');
function pauseRealScene(player) {
  if (!player.video.paused) {player.visibilityPause = true;player.video.pause();}
}
function playVisibleRealScene(player) {
  if (player.visible && !player.userPaused && !document.hidden) player.video.play().catch(() => {});
}
if ('IntersectionObserver' in window) {
  const sceneObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const player = realScenePlayers.find(item => item.video === entry.target);
      player.visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
      if (player.visible) playVisibleRealScene(player);else pauseRealScene(player);
    }
  }, {threshold:[0,0.2]});
  realScenePlayers.forEach(player => sceneObserver.observe(player.video));
}
document.addEventListener('visibilitychange', () => {
  realScenePlayers.forEach(player => document.hidden ? pauseRealScene(player) : playVisibleRealScene(player));
});

async function getJson(url) {const result = await fetch(url);if (!result.ok) throw new Error(`Could not load saved asset (${result.status}).`);return result.json();}
