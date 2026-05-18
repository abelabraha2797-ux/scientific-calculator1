import { safeEval, matOps, formatMat, setAngleMode } from './math.js';
import { initGraphEngine } from './graph.js';

document.addEventListener('DOMContentLoaded', () => {
  let isDeg = true;
  let expr = '';
  let view = { cx: 0, cy: 0, scale: 40 };
  let dragging = false, dragStart = { x: 0, y: 0 };

  // ================= DOM ELEMENTS =================
  const calcInput = document.getElementById('calc-input');
  const calcResult = document.getElementById('calc-result');
  const modeBadge = document.getElementById('deg-rad');
  const canvas = document.getElementById('graph-canvas');
  const matOut = document.getElementById('mat-out');
  const solveOut = document.getElementById('solve-out');

  // Initialize Graph Module Hooks
  const graphEngine = initGraphEngine(canvas, view);

  // ================= TABS =================
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    t.classList.add('active');
    document.getElementById(t.dataset.tab).classList.add('active');
    if (t.dataset.tab === 'graph') setTimeout(graphEngine.resizeCanvas, 50);
    if (t.dataset.tab === 'matrix') { initMatrix('A'); initMatrix('B'); }
  }));

  // ================= CALCULATOR =================
  function update() { calcInput.value = expr || '0'; }
  document.querySelectorAll('.calc-grid .btn').forEach(b => b.addEventListener('click', () => {
    const v = b.dataset.v;
    if (v === 'C') { expr = ''; calcResult.textContent = ''; }
    else if (v === '⌫') expr = expr.slice(0, -1);
    else if (v === '=') { calcResult.textContent = safeEval(expr); return; }
    else expr += v;
    update();
  }));

  // Linked UI toggle to the math module's internal state machine
  modeBadge.addEventListener('click', () => {
    isDeg = !isDeg;
    modeBadge.textContent = isDeg ? 'DEG' : 'RAD';
    setAngleMode(isDeg); 
  });

  document.addEventListener('keydown', e => {
    if (document.activeElement.tagName === 'INPUT' && document.activeElement.type !== 'text') return;
    const k = e.key;
    if (/[0-9+\-*/().^!]/.test(k)) expr += k === '*' ? '×' : k === '/' ? '÷' : k;
    else if (k === 'Enter') {
      const eqBtn = document.querySelector('[data-v="="]');
      if (eqBtn) eqBtn.click();
    }
    else if (k === 'Backspace') expr = expr.slice(0, -1);
    else if (k === 'Escape') expr = '';
    update();
  });

  // ================= GRAPH EVENTS =================
  window.addEventListener('resize', graphEngine.resizeCanvas);
  document.getElementById('plot-btn').addEventListener('click', graphEngine.drawGraph);
  
  document.getElementById('zoom-in-btn').addEventListener('click', () => {
    view.scale *= 1.3;
    graphEngine.drawGraph();
  });

  document.getElementById('zoom-out-btn').addEventListener('click', () => {
    view.scale *= 0.7;
    graphEngine.drawGraph();
  });

  document.getElementById('reset-view-btn').addEventListener('click', () => { 
    view.cx = 0; view.cy = 0; view.scale = 40; 
    graphEngine.drawGraph(); 
  });
  document.getElementById('clear-funcs-btn').addEventListener('click', () => { 
    document.getElementById('f1').value = ''; 
    document.getElementById('f2').value = ''; 
    graphEngine.drawGraph(); 
  });

  canvas.addEventListener('mousedown', e => { dragging = true; dragStart = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('mouseup', () => dragging = false);
  window.addEventListener('mousemove', e => {
    if (!dragging) return;
    view.cx -= (e.clientX - dragStart.x) / view.scale;
    view.cy += (e.clientY - dragStart.y) / view.scale;
    dragStart = { x: e.clientX, y: e.clientY };
    graphEngine.drawGraph();
  });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const z = e.deltaY > 0 ? 0.9 : 1.1;
    const [wx, wy] = graphEngine.s2w(e.offsetX, e.offsetY);
    view.scale *= z;
    view.cx = wx - (e.offsetX - canvas.width / 2) / view.scale;
    view.cy = wy + (e.offsetY - canvas.height / 2) / view.scale;
    graphEngine.drawGraph();
  }, { passive: false });

  // ================= MATRIX ENGINE =================
  function initMatrix(name) {
    const dimEl = document.getElementById(`dim${name}`);
    if (!dimEl) return;
    const n = parseInt(dimEl.value);
    const g = document.getElementById(`grid${name}`);
    g.innerHTML = ''; g.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    for (let i = 0; i < n * n; i++) {
      const inp = document.createElement('input'); inp.type = 'number'; inp.className = 'mat-inp';
      inp.value = (i % (n + 1) === 0) ? 1 : 0; g.appendChild(inp);
    }
  }

  document.getElementById('dimA').addEventListener('change', () => initMatrix('A'));
  document.getElementById('dimB').addEventListener('change', () => initMatrix('B'));

  function getMat(name) {
    const n = parseInt(document.getElementById(`dim${name}`).value);
    const vals = document.querySelectorAll(`#grid${name} .mat-inp`);
    return Array.from({length:n}, (_,r) => Array.from({length:n}, (_,c) => parseFloat(vals[r*n+c].value)||0));
  }

  ['add','mul','det','inv','trans'].forEach(op => {
    const btn = document.getElementById(`mat-${op}`);
    if(btn) {
      btn.addEventListener('click', () => {
        try {
          const A = getMat('A'); let res;
          if(op==='add') { const B=getMat('B'); res=matOps.add(A,B); }
          else if(op==='mul') { const B=getMat('B'); res=matOps.mul(A,B); }
          else if(op==='det') res = `det(A) = ${parseFloat(matOps.det(A).toPrecision(6))}`;
          else if(op==='inv') res = matOps.inv(A);
          else if(op==='trans') res = matOps.trans(A);
          matOut.textContent = typeof res==='string' ? res : formatMat(res);
        } catch(e) { matOut.textContent = 'Error: ' + e.message; }
      });
    }
  });

  // ================= SOLVER =================
  document.getElementById('solve-btn').addEventListener('click', () => {
    const f1 = document.getElementById('eq1').value.trim();
    const f2 = document.getElementById('eq2').value.trim();
    
    // Check for blank inputs to implement custom infinity rules safely
    const rawMin = document.getElementById('xmin').value.trim();
    const rawMax = document.getElementById('xmax').value.trim();
    
    // UPDATED: Standard configurations fall back to pseudo-infinity if left blank
    let min = rawMin === '' ? -1000 : parseFloat(rawMin);
    let max = rawMax === '' ? 1000 : parseFloat(rawMax);
    
    // Auto-balance step sizes if left blank to keep processing fast
    let step = parseFloat(document.getElementById('step').value);
    if (isNaN(step) || step <= 0) {
      step = (max - min) > 500 ? 2.0 : 0.5;
    }

    if (!f1) { solveOut.textContent = 'Please enter f(x)'; return; }

    const h = x => {
      const val1 = safeEval(f1, x);
      const val2 = f2 ? safeEval(f2, x) : 0;
      if (val1 === 'Error' || val2 === 'Error') return NaN;
      return f2 ? val1 - val2 : val1;
    };

    const roots = []; let x = min;
    while(x < max) {
      const y1 = h(x), y2 = h(x+step);
      if(Number.isFinite(y1) && Number.isFinite(y2) && y1*y2 <= 0) {
        let a=x, b=x+step;
        for(let i=0;i<40;i++){ 
          const m=(a+b)/2, fm=h(m); 
          if(fm===0||(b-a)/2<1e-10)break; 
          if(h(a)*fm<0)b=m;else a=m; 
        }
        
        const foundRoot = parseFloat(((a+b)/2).toPrecision(8));
        // Avoid duplicate matches across boundary intervals
        if (!roots.some(r => Math.abs(r - foundRoot) < 1e-5)) {
          roots.push(foundRoot);
        }
      }
      x += step;
    }
    solveOut.textContent = roots.length ? `✅ Found roots: ${roots.join(', ')}` : '❌ No roots found in range.';
  });

  // ================= INIT =================
  update();
  initMatrix('A'); initMatrix('B');
  setTimeout(graphEngine.resizeCanvas, 100);
});
