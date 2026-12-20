// A single synchronized film preserves Figure 1 even without WebGL.
const figureFilm = document.getElementById('paper-motion');
const figureButton = document.getElementById('figure-play');
function updateFigureButton() {
  figureButton.textContent = figureFilm.paused ? 'Play animation' : 'Pause animation';
}
function startFigure() {
  figureFilm.muted = true;
  figureFilm.play().catch(updateFigureButton);
}
figureFilm.addEventListener('playing', updateFigureButton);
figureFilm.addEventListener('pause', updateFigureButton);
figureButton.addEventListener('click', () => {
  if (figureFilm.paused) startFigure();
  else figureFilm.pause();
});
startFigure();
