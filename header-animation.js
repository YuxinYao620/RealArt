const figureFilm = document.getElementById('paper-motion');
figureFilm.muted = true;
figureFilm.play().catch(() => {}); // The poster stays visible if autoplay is blocked.

const overviewFilm = document.getElementById('research-film');
const overviewToggle = document.getElementById('overview-toggle');
function updateOverview() {
  overviewToggle.classList.toggle('playing', !overviewFilm.paused);
  overviewToggle.setAttribute('aria-label', (overviewFilm.paused ? 'Play' : 'Pause') + ' narrated overview');
  overviewToggle.firstElementChild.textContent = overviewFilm.paused ? '▶' : 'Ⅱ';
}
overviewToggle.addEventListener('click', () => {
  if (overviewFilm.paused) overviewFilm.play().catch(updateOverview);
  else overviewFilm.pause();
});
overviewToggle.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    overviewFilm.currentTime = Math.max(0, overviewFilm.currentTime + (event.key === 'ArrowRight' ? 5 : -5));
  }
});
overviewFilm.addEventListener('play', updateOverview);
overviewFilm.addEventListener('pause', updateOverview);
