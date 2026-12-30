'use strict';
// Inteligencia artificial de mentira para las pruebas: responde con la misma forma que la API real, sin gastar ni salir a internet.
const http = require('http');
const B0 = { finca: '', cuenta_catastral: '', distrito: '', superficie_m2: '', registro: '', ruc_titular: '', fecha_titulo: '', escribania: '', cripto_simbolo: '', cripto_cantidad: -1, cripto_donde: '', aviso: '' };
const DATOS = {
  director: { resumen: 'Hay una casa en Luque, un préstamo y un testamento.', brick: { hay: true, tarea: 'Carga la casa de Luque y el préstamo.' }, legacy: { hay: true, tarea: 'Anota el testamento y los herederos.' } },
  brick: {
    bienes: [Object.assign({}, B0, { nombre: 'Casa en Luque', categoria: 'inmueble', moneda: 'PYG', valor: 850000000, porcentaje: 100, titular: 'Ramón Benítez', pais: 'Paraguay', finca: '12345', distrito: 'Luque', superficie_m2: '360', ruc_titular: '80009735-1', fecha_titulo: '2011-05-20', escribania: 'Escribanía Gómez' }),
      Object.assign({}, B0, { nombre: 'Terreno en Areguá', categoria: 'inmueble', moneda: '', valor: -1, porcentaje: -1, titular: 'Ramón Benítez', pais: '' })],
    deudas: [{ nombre: 'Préstamo del banco', categoria: 'prestamo', moneda: 'PYG', saldo: 60000000, tasa_anual: -1, vencimiento: '2028-13-40', acreedor: 'Banco Ejemplo', garantia: '' }], regalias: []
  },
  legacy: {
    testamentos: [{ nombre: 'Testamento de Ramón', de_quien: 'Ramón Benítez', fecha: '2020-03-10', donde_esta: 'Escribanía Gómez, Luque', beneficiarios: 'Ana y Luis Benítez', deja: 'La casa de Luque, mitad para cada hijo.', aviso: '' }],
    herederos: [{ nombre: 'Ana Benítez', relacion: 'Hijo/a', porcentaje: 50, forzoso: true }, { nombre: 'Luis Benítez', relacion: 'Hijo/a', porcentaje: 50, forzoso: true }],
    obras: [], regalias: []
  }
};
function quien(b) { const s = b.system || (b.systemInstruction && b.systemInstruction.parts[0].text) || ''; return /Sos el Director/.test(s) ? 'director' : /Sos Brick/.test(s) ? 'brick' : 'legacy'; }
function crear(estado) {
  estado = Object.assign({ pedidos: [], falla: null, datos: DATOS, espera: 0 }, estado);
  const srv = http.createServer((req, res) => {
    let t = ''; req.on('data', c => t += c); req.on('end', () => {
      const b = JSON.parse(t), q = quien(b); estado.pedidos.push({ q, b, h: req.headers, u: req.url });
      const out = (st, o) => setTimeout(() => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); }, estado.espera);
      const f = estado.falla && (estado.falla[q] || estado.falla.todos);
      if (f) return out(f.status || 200, f.cuerpo);
      if (b.contents) return b.generationConfig.responseFormat && estado.vieja ? out(400, { error: { code: 400, status: 'INVALID_ARGUMENT', message: 'Unknown name "responseFormat" at generation_config' } })
        : out(200, { candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text: 'pensando', thought: true }, { text: JSON.stringify(estado.datos[q]) }] } }] });
      out(200, { type: 'message', role: 'assistant', stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: JSON.stringify(estado.datos[q]) }] });
    });
  });
  return { srv, estado };
}
module.exports = { crear, DATOS };
if (require.main === module) { const { srv } = crear({ espera: +process.env.ESPERA || 0 }); srv.listen(+process.env.PORT || 3299, '127.0.0.1'); }
