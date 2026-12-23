'use strict';
// Cotización referencial de monedas del Banco Central del Paraguay (BCP).
// Lee la "Planilla de cotizaciones" de https://www.bcp.gov.py/webapps/web/cotizacion/monedas
// y devuelve cuántos guaraníes vale 1 unidad de cada moneda (columna "₲ / ME") y la fecha de la planilla.
// Si el BCP cambia el diseño de su página, parseBcp() deja de encontrar monedas y la app lo avisa;
// en ese caso los tipos de cambio se siguen cargando a mano.

const BCP_URL = 'https://www.bcp.gov.py/webapps/web/cotizacion/monedas';
const MESES = { ENERO: 1, FEBRERO: 2, MARZO: 3, ABRIL: 4, MAYO: 5, JUNIO: 6, JULIO: 7, AGOSTO: 8, SEPTIEMBRE: 9, SETIEMBRE: 9, OCTUBRE: 10, NOVIEMBRE: 11, DICIEMBRE: 12 };

// "6.241,03" → 6241.03
function numPy(s) {
  const n = Number(String(s).replace(/\./g, '').replace(',', '.'));
  return isFinite(n) ? n : NaN;
}

function texto(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/gi, '&').replace(/&#8370;|&#x20b2;/gi, '₲')
    .replace(/\s+/g, ' ').toUpperCase();
}

// Devuelve { fecha: 'AAAA-MM-DD' | null, tasas: { USD: 6241.03, EUR: ... } }
function parseBcp(html) {
  const t = texto(html);
  let fecha = null;
  const mf = t.match(/COTIZACIONES\s+AL\s+(?:[A-ZÁÉÍÓÚ]+\s+)?(\d{1,2})\s+DE\s+([A-ZÁÉÍÓÚ]+)\s+(?:DEL?\s+)?(\d{4})/);
  if (mf && MESES[mf[2]]) fecha = mf[3] + '-' + String(MESES[mf[2]]).padStart(2, '0') + '-' + String(mf[1]).padStart(2, '0');
  const tasas = {};
  // Cada fila: CÓDIGO [*] ME/USD ₲/ME   (p. ej. "USD 1,0000 6.241,03" o "GBP * 1,3284 7.931,37")
  const rx = /\b([A-Z]{3})\s*\*{0,2}\s+(\d{1,3}(?:\.\d{3})*,\d+|\d+,\d+)\s+(\d{1,3}(?:\.\d{3})*,\d+|\d+,\d+)/g;
  let m;
  while ((m = rx.exec(t))) {
    const cod = m[1], gs = numPy(m[3]);
    if (cod === 'PYG' || tasas[cod] || !(gs > 0) || gs >= 1e9) continue;
    tasas[cod] = Math.round(gs * 100) / 100;
  }
  return { fecha, tasas };
}

// Trae y lee la planilla. fetchImpl se puede reemplazar en las pruebas.
async function traerBcp({ url = BCP_URL, fetchImpl = globalThis.fetch, timeoutMs = 15000 } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('Este servidor no puede conectarse a internet (falta fetch).');
  const ctl = new AbortController();
  const tm = setTimeout(() => ctl.abort(), timeoutMs);
  let html;
  try {
    const r = await fetchImpl(url, { signal: ctl.signal, headers: { 'User-Agent': 'iPatrimonio/1.0 (+tipos de cambio)', Accept: 'text/html' } });
    if (!r.ok) throw new Error('El BCP respondió con el código ' + r.status + '.');
    html = await r.text();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('El BCP tardó demasiado en responder.');
    throw e;
  } finally {
    clearTimeout(tm);
  }
  const out = parseBcp(html);
  if (!Object.keys(out.tasas).length) throw new Error('No se encontraron cotizaciones en la página del BCP. Puede que haya cambiado su diseño.');
  return out;
}

module.exports = { BCP_URL, parseBcp, traerBcp, numPy };
