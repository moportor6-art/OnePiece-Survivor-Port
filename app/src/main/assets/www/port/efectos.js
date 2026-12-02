// ─── Efectos KanaWorks (VFX: KanaWorks_AI @KanaWorks_AI, con permiso del autor) ───────────────────────────
// Se dibujan ENCIMA de los efectos de PXVLO (no reemplazan nada): destello en los críticos, rayo al llegar un jefe,
// explosión al morir, columna al subir de nivel y aura al evolucionar o activar un Gear. Cada personaje y jefe
// tiene su elemento. Hojas en port/vfx/ (tools/vfx_pixel.py). Opción: Opciones → PORT → Efectos KanaWorks.
(function () {
  'use strict';
  var OP = window.OPPort, IDX = window.SAKUGA_IDX;
  if (!OP || !IDX) return;
  function bloque(n, fn) { try { fn(); } catch (e) { console.warn('[port] efectos ' + n + ' desactivado:', e); } }
  var EL = { luffy: 'light', zoro: 'wind', sanji: 'fire', nami: 'thunder', usopp: 'poison', chopper: 'water', robin: 'dark',
    franky: 'rock', brook: 'ice', jinbe: 'water' };
  var JEFE = { boss_akainu: 'fire', boss_arlong: 'water', boss_bigmom: 'fire', boss_crocodile: 'wind', boss_enel: 'thunder',
    boss_franky: 'rock', boss_kaido: 'thunder', boss_krieg: 'fire', boss_kuro: 'wind', boss_lucci: 'dark', boss_moria: 'dark',
    boss_morgan: 'rock', boss_wapol: 'rock' };
  var IMG = {}, fx = [], ultCrit = -1, MAX = 24;
  function modo() { return OP.o.vfx || 'completo'; }
  function img(id) {
    if (!IMG[id]) { IMG[id] = new Image(); IMG[id].src = 'port/vfx/' + id + '.png'; }
    return IMG[id];
  }
  function elem() { return EL[typeof selectedCharacter !== 'undefined' && selectedCharacter] || 'light'; }
  // pasadas: cuántas veces se repite (auras); sigue: pegado al jugador; atras: debajo del personaje
  function poner(id, x, y, s, op) {
    if (modo() === 'no' || !IDX[id] || fx.length >= MAX) return;
    op = op || {};
    fx.push({ id: id, x: x, y: y, s: s, t0: gameTime, pasadas: op.pasadas || 1, sigue: !!op.sigue, atras: !!op.atras });
  }
  function dibujar(atras) {
    if (!fx.length) return;
    var vivos = [];
    for (var i = 0; i < fx.length; i++) {
      var f = fx[i], m = IDX[f.id], k = Math.floor((gameTime - f.t0) * m.fps);
      if (k >= m.n * f.pasadas || k < 0) continue;
      vivos.push(f);
      if (f.atras !== atras) continue;
      var x = f.sigue ? player.x : f.x, y = f.sigue ? player.y + 18 : f.y, w = m.w * f.s, h = m.h * f.s, im = img(f.id);
      if (!im.complete || !onScreen(x, y, Math.max(w, h))) continue;
      k %= m.n;
      ctx.drawImage(im, (k % 8) * m.w, Math.floor(k / 8) * m.h, m.w, m.h, Math.round(x - m.px * w), Math.round(y - m.py * h), Math.round(w), Math.round(h));
    }
    if (!atras) fx = vivos;   // se limpia una vez por cuadro (la pasada de delante va última)
  }

  bloque('dibujo', function () {
    var dp = drawParticles, da = drawPlayerAuraBack;
    drawParticles = function () { var r = dp.apply(this, arguments); dibujar(false); return r; };   // eslint-disable-line no-global-assign
    drawPlayerAuraBack = function () { var r = da.apply(this, arguments); dibujar(true); return r; };   // eslint-disable-line no-global-assign
  });
  bloque('reinicio', function () {
    var r0 = resetGame;
    resetGame = function () { fx = []; ultCrit = -1; return r0.apply(this, arguments); };   // eslint-disable-line no-global-assign
  });
  bloque('criticos', function () {
    var sd = spawnDamageText;
    spawnDamageText = function (x, y, info) {   // eslint-disable-line no-global-assign
      // como mucho uno cada 0.12 s (con muchos golpes por segundo no tapa la pantalla) y nada con calidad baja
      if (info && info.isCrit && modo() === 'completo' && !lowFx() && gameTime - ultCrit > 0.12) {
        ultCrit = gameTime;
        poner(elem() + '_impact_01', x, y, info.isOvercrit ? 0.8 : 0.55);
      }
      return sd.apply(this, arguments);
    };
  });
  bloque('jefes', function () {
    var sb = spawnBoss, ke = killEnemy;
    spawnBoss = function () {   // eslint-disable-line no-global-assign
      var r = sb.apply(this, arguments);
      enemies.forEach(function (e) { if (e.isBoss && !e._opFx) { e._opFx = 1; poner('thunder_strike_01', e.x, e.y + 20, 1.1); } });
      return r;
    };
    killEnemy = function (e) {   // eslint-disable-line no-global-assign
      if (e && e.isBoss && !e._dead) {
        poner('fire_impact_03', e.x, e.y, 2);
        poner((JEFE[e.type] || 'fire') + '_impact_01', e.x, e.y, 1.4);
        poner('light_column_01', e.x, e.y + 20, 1.2);
      }
      return ke.apply(this, arguments);
    };
  });
  bloque('nivel y evoluciones', function () {
    var lu = levelUp, ev = evolveWeapon;
    levelUp = function () {   // eslint-disable-line no-global-assign
      if (modo() === 'completo') poner('light_column_01', player.x, player.y + 18, 0.7, { sigue: true });
      return lu.apply(this, arguments);
    };
    evolveWeapon = function () {   // eslint-disable-line no-global-assign
      poner(elem() + '_aura_01', 0, 0, 0.8, { sigue: true, atras: true, pasadas: 2 });
      return ev.apply(this, arguments);
    };
  });
  bloque('gears', function () {
    var ga = gearActivate;
    gearActivate = function () {   // eslint-disable-line no-global-assign
      var antes = gearState.active, r = ga.apply(this, arguments);
      if (gearState.active && gearState.active !== antes) poner(elem() + '_aura_01', 0, 0, 0.8, { sigue: true, atras: true, pasadas: 3 });
      return r;
    };
  });
  // Precarga (2.7 MB) para que el primer efecto no salga tarde
  bloque('precarga', function () { if (modo() !== 'no') Object.keys(IDX).forEach(img); });
  OP.vfxActivos = function () { return fx.length; };   // para las pruebas
})();
