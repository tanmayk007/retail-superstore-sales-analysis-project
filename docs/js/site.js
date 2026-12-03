// Shared features used on every page: theme toggle and saved theme preference.
const themeButton = document.getElementById('themeButton');
const savedTheme = localStorage.getItem('retailProjectTheme');
if (savedTheme === 'dark') document.body.classList.add('dark-mode');
if (themeButton) {
  themeButton.textContent = document.body.classList.contains('dark-mode') ? '☀ Light Mode' : '🌙 Dark Mode';
  themeButton.addEventListener('click', function () {
    document.body.classList.toggle('dark-mode');
    const dark = document.body.classList.contains('dark-mode');
    localStorage.setItem('retailProjectTheme', dark ? 'dark' : 'light');
    themeButton.textContent = dark ? '☀ Light Mode' : '🌙 Dark Mode';
    if (typeof window.updateChartsTheme === 'function') window.updateChartsTheme();
  });
}
