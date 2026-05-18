// Keep track of the angle mode globally within the module scope
let isDegMode = true;

export function setAngleMode(isDeg) {
  isDegMode = isDeg;
}

// Helper function to handle degree-to-radian conversion for trig functions
function trigWrapper(funcName, value) {
  let rad = isDegMode ? (value * Math.PI) / 180 : value;
  return Math[funcName](rad);
}

// Helper to handle log base 10
function log10Wrapper(value) {
  return Math.log10(value);
}

// Helper to handle natural log (ln)
function lnWrapper(value) {
  return Math.log(value);
}

// ================= MATH ENGINE & EVALUATION =================
export function safeEval(expression, xVal = null) {
  if (!expression || !expression.trim()) return '';
  
  let s = expression
    .replace(/×/g, '*').replace(/÷/g, '/')
    .replace(/π/g, 'Math.PI').replace(/\be\b/g, 'Math.E')
    .replace(/\^/g, '**')
    .replace(/(\d+(?:\.\d+)?)!/g, (_, n) => `fact(${n})`)
    .replace(/(\d)([a-zA-Z(])/g, '$1*$2');

  // Inject wrappers for trigonometry and logarithms to handle native JavaScript Math object boundaries
  s = s.replace(/sin\(/g, 'trig("sin",')
       .replace(/cos\(/g, 'trig("cos",')
       .replace(/tan\(/g, 'trig("tan",')
       .replace(/log\(/g, 'log10(')
       .replace(/ln\(/g, 'ln(')
       .replace(/sqrt\(/g, 'Math.sqrt(')
       .replace(/abs\(/g, 'Math.abs(')
       .replace(/mod\(/g, '%');

  if (xVal !== null) s = s.replace(/x(?![a-zA-Z])/g, `(${xVal})`);

  try {
    // Pass the custom wrapper hooks directly into the scoped execution environment function context
    const fn = new Function('Math', 'fact', 'trig', 'log10', 'ln', `return (${s})`);
    
    const res = fn(
      Math, 
      (n) => { 
        n = Math.round(n); if(n < 0) return NaN; if(n < 2) return 1; 
        let r = 1; for(let i=2;i<=n;i++) r*=i; return r; 
      },
      trigWrapper,
      log10Wrapper,
      lnWrapper
    );
    
    return (res !== null && Number.isFinite(res)) ? parseFloat(res.toPrecision(12)) : 'Error';
  } catch { return 'Error'; }
}

// ================= MATRIX ENGINE =================
export const matOps = {
  add: (A, B) => {
    if (A.length !== B.length) throw new Error('Matrices must be of the same dimensions.');
    return A.map((r, i) => r.map((v, j) => v + B[i][j]));
  },
  mul: (A, B) => { 
    if (A[0].length !== B.length) throw new Error('Incompatible dimensions for multiplication.');
    const n = A.length, C = Array(n).fill(0).map(() => Array(n).fill(0)); 
    for(let i=0; i<n; i++)
      for(let j=0; j<n; j++)
        for(let k=0; k<n; k++)
          C[i][j] += A[i][k] * B[k][j]; 
    return C; 
  },
  det: M => { 
    if (M.length === 1) return M[0][0]; 
    if (M.length === 2) return M[0][0] * M[1][1] - M[0][1] * M[1][0]; 
    let d = 0; 
    for (let j = 0; j < M.length; j++) { 
      const s = M.slice(1).map(r => [...r.slice(0, j), ...r.slice(j + 1)]); 
      d += (j % 2 ? -1 : 1) * M[0][j] * matOps.det(s); 
    } return d; 
  },
  trans: M => M[0].map((_, c) => M.map(r => r[c])),
  inv: M => {
    const n = M.length, aug = M.map((r, i) => [...r, ...Array(n).fill(0).map((_, j) => i === j ? 1 : 0)]);
    for (let i = 0; i < n; i++) {
      let piv = i; for (let j = i + 1; j < n; j++) if (Math.abs(aug[j][i]) > Math.abs(aug[piv][i])) piv = j;
      [aug[i], aug[piv]] = [aug[piv], aug[i]];
      const d = aug[i][i]; if (Math.abs(d) < 1e-9) throw new Error('Matrix is singular and cannot be inverted.');
      for (let j = 0; j < 2 * n; j++) aug[i][j] /= d;
      for (let k = 0; k < n; k++) if (k !== i) { const m = aug[k][i]; for (let j = 0; j < 2 * n; j++) aug[k][j] -= m * aug[i][j]; }
    }
    return aug.map(r => r.slice(n));
  }
};

export function formatMat(M) { 
  return M.map(r => r.map(v => parseFloat(v.toPrecision(4))).join('  ')).join('\n'); 
}
