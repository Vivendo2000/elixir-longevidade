'use strict';

const el = id => document.getElementById(id);
const cfg = window.ELIXIR_CONFIG || {};
const utm = {};
const params = new URLSearchParams(location.search);

for (const c of ['source', 'medium', 'campaign', 'content', 'term']) {
  const v = params.get('utm_' + c);
  if (v) utm['utm_' + c] = v.slice(0, 500);
}
for (const c of ['fbclid', 'gclid', 'ttclid']) {
  const v = params.get(c);
  if (v) utm[c] = v.slice(0, 500);
}

try {
  Object.assign(utm, { ...JSON.parse(sessionStorage.getItem('elixir_utm') || '{}'), ...utm });
  sessionStorage.setItem('elixir_utm', JSON.stringify(utm));
} catch {}

function montarUrlCheckout(baseUrl) {
  const fallback = cfg.ofertas?.principal?.url || '#checkout';
  const destino = (!baseUrl || baseUrl.startsWith('COLE_AQUI')) ? fallback : baseUrl;
  try {
    const url = new URL(destino);
    for (const [chave, valor] of Object.entries(utm)) {
      if (!url.searchParams.has(chave)) url.searchParams.set(chave, valor);
    }
    return url.toString();
  } catch {
    return destino;
  }
}

function aplicarOferta(tipo) {
  const oferta = cfg.ofertas?.[tipo] || cfg.ofertas?.principal;
  if (!oferta) return '#checkout';

  const urlFinal = montarUrlCheckout(oferta.url);
  el('valor').textContent = oferta.valorFormatado;
  el('nota').textContent = oferta.nota;

  const btn = el('btnComprar');
  btn.textContent = 'Garantir acesso por ' + oferta.valorFormatado;
  btn.href = urlFinal;

  return urlFinal;
}

function iniciar() {
  const principal = cfg.ofertas?.principal;
  const alternativa = cfg.ofertas?.alternativa;

  if (principal?.referenciaFormatado) {
    el('referencia').textContent = principal.referenciaFormatado;
  }
  if (alternativa?.valorFormatado) {
    el('valorModal').textContent = alternativa.valorFormatado;
    el('aceitar').textContent = 'Acessar por ' + alternativa.valorFormatado;
  }

  aplicarOferta('principal');

  if (cfg.ativo === false) {
    el('operacao').textContent = 'Vendas temporariamente pausadas.';
    el('btnComprar').setAttribute('aria-disabled', 'true');
    el('btnComprar').href = '#checkout';
  }

  if (cfg.vendedor) {
    el('vendedor').textContent = cfg.vendedor;
    if (cfg.contato) {
      const a = document.createElement('a');
      a.href = 'mailto:' + cfg.contato;
      a.textContent = 'Atendimento';
      el('vendedor').append(' · ', a);
    }
  }

  if (cfg.webhookLeads) {
    el('secaoCapture').hidden = false;
  }
}

function abrirAlternativa() {
  if (cfg.ativo !== false && !el('saida').open) {
    el('saida').showModal();
  }
}

el('alternativa').onclick = abrirAlternativa;
el('fechar').onclick = el('recusar').onclick = () => el('saida').close();

el('aceitar').onclick = () => {
  const urlAlternativa = aplicarOferta('alternativa');
  el('saida').close();
  if (urlAlternativa && urlAlternativa !== '#checkout') {
    location.href = urlAlternativa;
  }
};

let saidaMostrada = false;
const inicio = Date.now();
document.addEventListener('mouseleave', e => {
  if (
    e.clientY <= 0 &&
    Date.now() - inicio > 15000 &&
    !saidaMostrada &&
    matchMedia('(pointer:fine)').matches
  ) {
    saidaMostrada = true;
    abrirAlternativa();
  }
});

if (el('leadForm')) {
  el('leadForm').onsubmit = async e => {
    e.preventDefault();
    if (!cfg.webhookLeads) return;
    el('leadButton').disabled = true;
    try {
      const r = await fetch(cfg.webhookLeads, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: el('leadEmail').value.trim(),
          consentimento: el('leadConsent').checked,
          utm
        })
      });
      if (!r.ok) throw Error();
      el('leadStatus').textContent = 'E-mail cadastrado.';
      el('leadForm').reset();
    } catch {
      el('leadStatus').textContent = 'Não foi possível salvar agora.';
    } finally {
      el('leadButton').disabled = false;
    }
  };
}

iniciar();
