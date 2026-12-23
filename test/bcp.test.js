'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { parseBcp, traerBcp, numPy } = require('../src/bcp');
const HTML = fs.readFileSync(path.join(__dirname, 'fixtures', 'bcp-monedas.html'), 'utf8');

test('numPy lee números con formato paraguayo', () => {
  assert.strictEqual(numPy('6.241,03'), 6241.03);
  assert.strictEqual(numPy('1.180,0000'), 1180);
  assert.strictEqual(numPy('5,29'), 5.29);
});

test('parseBcp lee la fecha y la columna ₲/ME de la planilla', () => {
  const r = parseBcp(HTML);
  assert.strictEqual(r.fecha, '2026-12-18');
  assert.strictEqual(r.tasas.USD, 6241.03);
  assert.strictEqual(r.tasas.EUR, 6661.68);
  assert.strictEqual(r.tasas.GBP, 7894.9);
  assert.strictEqual(r.tasas.BRL, 1153.61);
  assert.strictEqual(r.tasas.ARS, 5.29);
  assert.strictEqual(r.tasas.JPY, 40.21);
  assert.ok(!('PYG' in r.tasas));
});

test('parseBcp también lee la planilla como texto plano (sin tabla)', () => {
  const r = parseBcp('PLANILLA DE COTIZACIONES AL MIERCOLES 29 DE JULIO DEL 2026 MONEDA ME/USD ₲ / ME DÓLAR ESTADOUNIDENSE USD 1,0000 5.970,62 LIBRA ESTERLINA * GBP 1,3284 7.931,37');
  assert.strictEqual(r.fecha, '2026-07-29');
  assert.deepStrictEqual(r.tasas, { USD: 5970.62, GBP: 7931.37 });
});

test('traerBcp avisa si la página no trae cotizaciones o el BCP falla', async () => {
  await assert.rejects(traerBcp({ fetchImpl: async () => ({ ok: true, text: async () => '<html>mantenimiento</html>' }) }), /No se encontraron cotizaciones/);
  await assert.rejects(traerBcp({ fetchImpl: async () => ({ ok: false, status: 503, text: async () => '' }) }), /503/);
  const r = await traerBcp({ fetchImpl: async () => ({ ok: true, text: async () => HTML }) });
  assert.strictEqual(r.tasas.USD, 6241.03);
});
