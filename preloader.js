// Preloader animation: emoji appears centered, moves left, site name types letter-by-letter, then page reveals
document.addEventListener('DOMContentLoaded', () => {
  const siteName = 'RMADA';
  // Respect reduced motion
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Create overlay
  const overlay = document.createElement('div');
  overlay.id = 'preloader';
  overlay.className = 'preloader-overlay';
  overlay.innerHTML = `
    <div class="preloader-inner">
      <div id="preloader-emoji" class="preloader-emoji" aria-hidden="true">
        <!-- Use the same Font Awesome globe icon as the navbar, colored dark red via CSS -->
        <i class="fas fa-globe preloader-fa" aria-hidden="true"></i>
      </div>
      <div id="preloader-name" class="preloader-name" aria-hidden="true"></div>
    </div>
  `;
  document.documentElement.appendChild(overlay);
  document.documentElement.classList.add('preloader-active');

  const nameContainer = overlay.querySelector('#preloader-name');
  // build letters
  siteName.split('').forEach(letter => {
    const span = document.createElement('span');
    span.className = 'pre-letter';
    span.textContent = letter;
    nameContainer.appendChild(span);
  });

  const emoji = overlay.querySelector('#preloader-emoji');
  const letters = Array.from(nameContainer.querySelectorAll('.pre-letter'));

  function finishPreloader() {
    overlay.style.transition = 'opacity 400ms ease';
    overlay.style.opacity = '0';
    setTimeout(() => {
      overlay.remove();
      document.documentElement.classList.remove('preloader-active');
      window.dispatchEvent(new Event('preloaderDone'));
    }, 450);
  }

  // Sequence timings
  const tStart = reduce ? 0 : 300;
  const tMoveEmoji = reduce ? 0 : 600;
  const tLetterDelay = reduce ? 40 : 120;
  const tAfter = reduce ? 120 : 500;

  setTimeout(() => {
    // move emoji to left
    emoji.classList.add('move-left');

    // reveal letters one by one
    letters.forEach((el, idx) => {
      setTimeout(() => {
        el.classList.add('reveal');
      }, tMoveEmoji + idx * tLetterDelay);
    });

    // finish
    setTimeout(() => finishPreloader(), tMoveEmoji + letters.length * tLetterDelay + tAfter);
  }, tStart);

  // Allow skipping by clicking overlay (for faster iteration)
  overlay.addEventListener('click', () => finishPreloader());

  function activateRedFrame() {
    document.body.classList.add('red-frame-active');
  }

  function deactivateRedFrame() {
    document.body.classList.remove('red-frame-active');
  }

  // Activate red frame during preloader animation
  window.addEventListener('DOMContentLoaded', () => {
    activateRedFrame();

    // Deactivate red frame after preloader finishes
    window.addEventListener('preloaderDone', () => {
        deactivateRedFrame();
    }, { once: true });
  });
});
