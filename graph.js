import { safeEval } from './math.js';

export function initGraphEngine(canvas, viewState) {
  const ctx = canvas.getContext('2d');

  function s2w(sx, sy) { 
    return [(sx - canvas.width / 2) / viewState.scale + viewState.cx, -(sy - canvas.height / 2) / viewState.scale + viewState.cy]; 
  }
  
  function w2s(wx, wy) { 
    return [canvas.width / 2 + (wx - viewState.cx) * viewState.scale, canvas.height / 2 - (wy - viewState.cy) * viewState.scale]; 
  }

  // A standalone evaluation pipeline exclusively for graphing (forcing Radians for math plotting accuracy)
  function graphEval(expression, xVal) {
    if (!expression || !expression.trim()) return '';
    let s = expression
      .replace(/×/g, '*').replace(/÷/g, '/')
      .replace(/π/g, 'Math.PI').replace(/\be\b/g, 'Math.E')
      .replace(/\^/g, '**')
      .replace(/(\d)([a-zA-Z(])/g, '$1*$2');

    // Maps directly to raw JavaScript Math methods (forcing standard radian calculations)
    s = s.replace(/sin\(/g, 'Math.sin(')
         .replace(/cos\(/g, 'Math.cos(')
         .replace(/tan\(/g, 'Math.tan(')
         .replace(/log\(/g, 'Math.log10(')
         .replace(/ln\(/g, 'Math.log(')
         .replace(/sqrt\(/g, 'Math.sqrt(')
         .replace(/abs\(/g, 'Math.abs(');

    s = s.replace(/x(?![a-zA-Z])/g, `(${xVal})`);

    try {
      const fn = new Function('Math', `return (${s})`);
      const res = fn(Math);
      return (res !== null && Number.isFinite(res)) ? res : 'Error';
    } catch { return 'Error'; }
  }

  function drawGraph() {
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const [x1, y1] = s2w(0, 0), [x2, y2] = s2w(canvas.width, canvas.height);
    
    // Dynamic step size selector
    const idealSpacing = 50; 
    const rawStep = idealSpacing / viewState.scale;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    let step = mag;
    if (norm > 5) step = 5 * mag;
    else if (norm > 2) step = 2 * mag;

    const [ax, ay] = w2s(0, 0);

    // Setup typography styles for label coordinates
    ctx.font = '10px sans-serif';
    ctx.fillStyle = '#9ca3af';

    // Draw background grid lines & X-axis markers
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 1;
    for (let x = Math.ceil(x1 / step) * step; x <= x2; x += step) { 
      const [sx] = w2s(x, 0); 
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, canvas.height); ctx.stroke(); 
      
      // Print X values along the primary horizontal axis line
      if (Math.abs(x) > 1e-10) { // Avoid zero overlap labels
        let textY = ay + 14;
        if (ay < 0) textY = 15; // Sticky labels if axis is pushed off screen top
        if (ay > canvas.height) textY = canvas.height - 5; // Sticky labels if pushed off bottom
        ctx.textAlign = 'center';
        ctx.fillText(parseFloat(x.toPrecision(4)), sx, textY);
      }
    }
    
    // Draw background grid lines & Y-axis markers
    for (let y = Math.ceil(y2 / step) * step; y <= y1; y += step) { 
      const [, sy] = w2s(0, y); 
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(canvas.width, sy); ctx.stroke(); 
      
      // Print Y values along the primary vertical axis line
      if (Math.abs(y) > 1e-10) {
        let textX = ax + 5;
        if (ax < 0) textX = 5; // Sticky labels if axis is pushed off screen left
        if (ax > canvas.width) textX = canvas.width - 25; // Sticky labels if pushed off right
        ctx.textAlign = 'start';
        ctx.fillText(parseFloat(y.toPrecision(4)), textX, sy + 3);
      }
    }
    
    // Draw central structural axes
    ctx.strokeStyle = '#4b5563'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ax, 0); ctx.lineTo(ax, canvas.height); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, ay); ctx.lineTo(canvas.width, ay); ctx.stroke();

    // Origin label reference marker
    let originX = ax - 10, originY = ay + 12;
    if (ax < 0) originX = 5; if (ax > canvas.width) originX = canvas.width - 15;
    if (ay < 0) originY = 12; if (ay > canvas.height) originY = canvas.height - 5;
    ctx.textAlign = 'center';
    ctx.fillText('0', originX, originY);

    // Plot input equations
    const funcs = [{ el: document.getElementById('f1'), c: '#3b82f6' }, { el: document.getElementById('f2'), c: '#ef4444' }];
    funcs.forEach(f => {
      if (!f.el || !f.el.value.trim()) return;
      ctx.strokeStyle = f.c; ctx.lineWidth = 2.5; ctx.beginPath();
      let first = true;
      for (let px = 0; px < canvas.width; px += 2) {
        const [wx] = s2w(px, 0);
        const evalRes = graphEval(f.el.value, wx);
        const wy = parseFloat(evalRes);
        if (evalRes === 'Error' || !Number.isFinite(wy) || Math.abs(wy) > 1e6) { first = true; continue; }
        const [, sy] = w2s(wx, wy);
        if (first) { ctx.moveTo(px, sy); first = false; } else ctx.lineTo(px, sy);
      }
      ctx.stroke();
    });
  }

  function resizeCanvas() {
    if (!canvas || !canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width; canvas.height = rect.height;
    drawGraph();
  }

  return { drawGraph, resizeCanvas, s2w };
}
