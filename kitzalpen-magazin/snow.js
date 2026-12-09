document.querySelectorAll('.snow').forEach((el, k) => { const n = +el.dataset.n || 60; let s = '';
  for (let i = 0; i < n; i++) { const r = (j) => { const x = Math.sin(i * 12.9898 + j * 78.233 + k * 7) * 43758.5453; return x - Math.floor(x); };
    const z = .5 + r(2) * 1.2; s += `<i style="left:${(r(1) * 154).toFixed(1)}mm;top:${(r(3) * 120).toFixed(1)}mm;width:${z.toFixed(2)}mm;height:${z.toFixed(2)}mm;opacity:${(.25 + r(4) * .6).toFixed(2)}"></i>`; }
  el.innerHTML = s; });
