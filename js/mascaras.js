// ═══════════════════════════════════════════════════
// MÁSCARAS DE INPUT — CMS Diárias PWA
// CPF, Telefone, Data, Moeda
// ═══════════════════════════════════════════════════

export function aplicarMascaras() {

  // CPF: 000.000.000-00
  document.querySelectorAll('[data-mask="cpf"]').forEach(el => {
    el.addEventListener('input', e => {
      let v = e.target.value.replace(/\D/g, '').slice(0, 11);
      if (v.length > 9)      v = v.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, '$1.$2.$3-$4');
      else if (v.length > 6) v = v.replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3');
      else if (v.length > 3) v = v.replace(/(\d{3})(\d{1,3})/, '$1.$2');
      e.target.value = v;
      validarCPF_campo(e.target);
    });
  });

  // Telefone: (00) 00000-0000
  document.querySelectorAll('[data-mask="tel"]').forEach(el => {
    el.addEventListener('input', e => {
      let v = e.target.value.replace(/\D/g, '').slice(0, 11);
      if (v.length > 10)     v = v.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
      else if (v.length > 6) v = v.replace(/(\d{2})(\d{4,5})(\d{0,4})/, '($1) $2-$3');
      else if (v.length > 2) v = v.replace(/(\d{2})(\d{0,5})/, '($1) $2');
      else if (v.length > 0) v = v.replace(/(\d{0,2})/, '($1');
      e.target.value = v;
    });
  });

  // Data: DD/MM/AAAA
  document.querySelectorAll('[data-mask="data"]').forEach(el => {
    el.addEventListener('input', e => {
      let v = e.target.value.replace(/\D/g, '').slice(0, 8);
      if (v.length > 4)      v = v.replace(/(\d{2})(\d{2})(\d{1,4})/, '$1/$2/$3');
      else if (v.length > 2) v = v.replace(/(\d{2})(\d{1,2})/, '$1/$2');
      e.target.value = v;
    });
  });

  // Moeda: R$ 0.000,00
  document.querySelectorAll('[data-mask="moeda"]').forEach(el => {
    el.addEventListener('input', e => {
      let v = e.target.value.replace(/\D/g, '');
      if (!v) { e.target.value = ''; return; }
      v = (parseInt(v) / 100).toFixed(2);
      e.target.value = v.replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    });
    // Placeholder hint
    el.placeholder = '0,00';
  });
}

// Validação inline de CPF
function validarCPF_campo(el) {
  const v = el.value.replace(/\D/g, '');
  if (v.length !== 11) return;
  const ok = validarCPF(v);
  el.classList.toggle('ok', ok);
  el.classList.toggle('erro', !ok);
}

export function validarCPF(cpf) {
  const c = cpf.replace(/\D/g, '');
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  let s = 0;
  for (let i = 0; i < 9; i++) s += parseInt(c[i]) * (10 - i);
  let r = (s * 10) % 11; if (r >= 10) r = 0;
  if (r !== parseInt(c[9])) return false;
  s = 0;
  for (let i = 0; i < 10; i++) s += parseInt(c[i]) * (11 - i);
  r = (s * 10) % 11; if (r >= 10) r = 0;
  return r === parseInt(c[10]);
}
