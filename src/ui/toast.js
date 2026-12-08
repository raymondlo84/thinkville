/** Single reusable toast notification. */
export function createToast() {
  const el = document.getElementById('toast');
  let timer = 0;

  function show(text, dur = 2600) {
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('show'), dur);
  }

  return { show };
}