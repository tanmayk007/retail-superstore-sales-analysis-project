// Shared clock and theme controls for all project pages.
(function () {
  'use strict';
  const themeButton = document.getElementById('themeButton');
  const timeElement = document.getElementById('currentTime');
  const dateElement = document.getElementById('currentDate');

  function showClock() {
    const now = new Date();
    if (timeElement) timeElement.textContent = now.toLocaleTimeString('en-IN');
    if (dateElement) dateElement.textContent = now.toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric'
    });
  }
  showClock();
  window.setInterval(showClock, 1000);

  function updateButton() {
    if (!themeButton) return;
    themeButton.textContent = document.body.classList.contains('dark-mode') ? '☀ Light Mode' : '🌙 Dark Mode';
  }

  try {
    if (localStorage.getItem('retailProjectTheme') === 'dark') {
      document.body.classList.add('dark-mode');
    }
  } catch (error) { /* browser storage may be disabled */ }

  updateButton();

  if (themeButton) {
    themeButton.addEventListener('click', function () {
      document.body.classList.toggle('dark-mode');
      try {
        localStorage.setItem('retailProjectTheme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
      } catch (error) { /* browser storage may be disabled */ }
      updateButton();
      if (typeof window.updateChartsTheme === 'function') window.updateChartsTheme();
    });
  }
})();
