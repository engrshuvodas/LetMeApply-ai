// Runs before the page is drawn, so signed-in people and direct links do not see the landing page flash.
let known = false
try {
  known = !!localStorage.signedIn
} catch {}
if (
  known ||
  location.pathname !== '/' ||
  !/^(#(video|how|features|assistant|questions))?$/.test(location.hash)
)
  document.documentElement.classList.add('wait')
