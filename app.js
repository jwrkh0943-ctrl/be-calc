/* Meerwaarde Lab — rekenkern voor de Belgische meerwaardebelasting 2026.
   Bedragen in euro. Regels: wet van 6 april 2026 (BS 21 april 2026),
   art. 90, 1e lid, 9°, c) en art. 102, § 4-5 WIB 92. */
(function () {
  'use strict';

  var lang = (document.documentElement.getAttribute('data-lang') || 'nl').slice(0, 2);
  var LOCALE = lang === 'fr' ? 'fr-BE' : 'nl-BE';

  var T = {
    nl: {
      headNoTax: 'Geen belasting',
      headRefund: 'Terug te vorderen',
      headDue: 'Te betalen',
      subNoTax: 'Je blijft onder je vrijstelling van {ex}.',
      subRefund: 'je bank hield meer in dan nodig',
      subDue: 'in je aangifte van 2027',
      subPaid: 'je inhouding dekt de belasting precies',
      noteTax: 'Je betaalt 10 % op {taxable} belastbare basis.',
      noteWithheldRefund: 'Je bank of broker hield al {wh} in. Zonder aangifte blijft de {refund} die je te veel betaalde bij de fiscus — je vraagt ze terug via je aangifte in de personenbelasting (aanslagjaar 2027).',
      noteWithheldDue: 'Je bank of broker hield al {wh} in; er blijft {due} te betalen in je aangifte.',
      noteLossLeft: 'Je verlies van {loss} is groter dan je winst. Het overschot van {left} is niet verrekenbaar en gaat niet naar volgend jaar.',
      noteCarry: 'Je gebruikt {unused} van je basisvrijstelling niet. {carry} daarvan kun je doorschuiven naar volgend jaar (max. € 1.000 per persoon, 5 jaar, tot € 15.000 per persoon).',
      noteCarryNone: 'Je basisvrijstelling is volledig benut; er is niets om door te schuiven.',
      noteZero: 'Vul je meerwaarde in om je saldo te zien.',
      stepBase: 'We gebruiken de fotowaarde van 31 december 2025 ({base}): die ligt hoger dan je aankoopprijs.',
      stepPurchase: 'We gebruiken je historische aankoopprijs ({base}): die ligt hoger dan de fotowaarde. Dat mag alleen voor verkopen tot en met 31 december 2030, met bewijsstukken.',
      stepPhotoHigher: 'Je aankoopprijs ({purchase}) ligt hoger dan de fotowaarde, maar de fotowaarde ({base}) blijft de basis.',
      stepNoGain: 'Geen belastbare meerwaarde: je verkoopprijs ligt onder de fiscale aankoopbasis.',
      stepHistLoss: 'Het verschil van {diff} is een historisch verlies. Je kunt het niet aftrekken van andere winsten; de belastbare meerwaarde blijft 0.',
      added: 'Toegevoegd aan je meerwaarde.',
      needNumbers: 'Vul aankoopprijs, fotowaarde en verkoopprijs in.'
    },
    fr: {
      headNoTax: 'Aucune taxe',
      headRefund: 'À récupérer',
      headDue: 'À payer',
      subNoTax: 'Vous restez sous votre exonération de {ex}.',
      subRefund: 'votre banque a retenu plus que nécessaire',
      subDue: 'dans votre déclaration 2027',
      subPaid: 'votre retenue couvre exactement la taxe',
      noteTax: 'Vous payez 10 % sur une base imposable de {taxable}.',
      noteWithheldRefund: 'Votre banque ou courtier a déjà retenu {wh}. Sans déclaration, les {refund} payés en trop restent au fisc — vous les récupérez via votre déclaration à l’impôt des personnes physiques (exercice d’imposition 2027).',
      noteWithheldDue: 'Votre banque ou courtier a déjà retenu {wh} ; il reste {due} à payer dans votre déclaration.',
      noteLossLeft: 'Votre moins-value de {loss} dépasse votre plus-value. L’excédent de {left} n’est pas déductible et n’est pas reporté à l’année suivante.',
      noteCarry: 'Vous n’utilisez pas {unused} de votre exonération de base. {carry} peuvent être reportés à l’année suivante (max. 1.000 € par personne, 5 ans, jusqu’à 15.000 € par personne).',
      noteCarryNone: 'Votre exonération de base est entièrement utilisée ; rien à reporter.',
      noteZero: 'Saisissez votre plus-value pour voir votre solde.',
      stepBase: 'Nous utilisons la valeur au 31 décembre 2025 ({base}) : elle est plus élevée que votre prix d’achat.',
      stepPurchase: 'Nous utilisons votre prix d’achat historique ({base}) : il dépasse la valeur au 31 décembre 2025. Possible uniquement pour les ventes jusqu’au 31 décembre 2030, justificatifs à l’appui.',
      stepPhotoHigher: 'Votre prix d’achat ({purchase}) dépasse la valeur au 31 décembre 2025, mais cette valeur ({base}) reste la base.',
      stepNoGain: 'Aucune plus-value imposable : votre prix de vente est inférieur à la base d’acquisition fiscale.',
      stepHistLoss: 'L’écart de {diff} est une moins-value historique. Elle n’est pas déductible d’autres gains ; la plus-value imposable reste 0.',
      added: 'Ajouté à votre plus-value.',
      needNumbers: 'Saisissez le prix d’achat, la valeur au 31/12/2025 et le prix de vente.'
    }
  }[lang] || {};

  var nf = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function money(v) { return nf.format(v); }
  function round2(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
  function $(id) { return document.getElementById(id); }
  function val(id) {
    var el = $(id);
    if (!el) { return 0; }
    var v = parseFloat(String(el.value).replace(/\s/g, '').replace(',', '.'));
    return isFinite(v) && v > 0 ? v : 0;
  }
  function tpl(s, map) {
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return map[k] !== undefined ? map[k] : m; });
  }

  /* ---------------- rekenkern ---------------- */
  function personCount(mode) { return mode === 'couple-split' ? 2 : 1; }

  function calc(o) {
    var persons = personCount(o.mode);
    var net = Math.max(0, round2(o.gains - o.losses));
    var baseExemption = persons * 10000;
    var carried = Math.min(Math.max(0, o.carried), persons * 5000);
    var exemption = Math.min(baseExemption + carried, persons * 15000);
    var taxable = Math.max(0, round2(net - exemption));
    var tax = round2(taxable * 0.10);
    var balance = round2(o.withheld - tax);
    var baseUnused = Math.max(0, Math.min(net, baseExemption));
    var carryNext = round2(Math.max(0, Math.min(persons * 1000, persons * 1000 - baseUnused)));
    var unusedExemption = Math.max(0, round2(exemption - net));
    return {
      persons: persons,
      net: net,
      baseExemption: baseExemption,
      carried: carried,
      exemption: exemption,
      taxable: taxable,
      tax: tax,
      withheld: round2(o.withheld),
      balance: balance,
      refund: balance > 0 ? balance : 0,
      due: balance < 0 ? -balance : 0,
      carryNext: carryNext,
      unusedExemption: unusedExemption,
      lossLeft: Math.max(0, round2(o.losses - o.gains))
    };
  }

  function stepUp(purchase, photo, sale) {
    var base = Math.max(purchase, photo);
    var gain = Math.max(0, round2(sale - base));
    var raw = round2(sale - base);
    return {
      base: round2(base),
      gain: gain,
      raw: raw,
      usedPurchase: purchase > photo,
      historicalLoss: raw < 0 ? -raw : 0
    };
  }

  /* ---------------- state ---------------- */
  var mode = 'single';

  function readInputs() {
    return { mode: mode, gains: val('fGains'), losses: val('fLosses'), carried: val('fCarried'), withheld: val('fWithheld') };
  }

  function setText(id, text) { var el = $(id); if (el) { el.textContent = text; } }

  function render() {
    var i = readInputs();
    var r = calc(i);

    var head = $('rHead');
    var headLabel = $('rHeadLabel');
    var headSub = $('rHeadSub');
    var note = $('rNote');
    var noteCls = 'result-note';

    if (r.tax === 0 && r.withheld === 0) {
      head.textContent = money(0);
      head.className = 'rh-value';
      headLabel.textContent = T.headNoTax;
      headSub.textContent = tpl(T.subNoTax, { ex: money(r.exemption) });
    } else if (r.refund > 0) {
      head.textContent = money(r.refund);
      head.className = 'rh-value is-refund';
      headLabel.textContent = T.headRefund;
      headSub.textContent = T.subRefund;
      noteCls += ' is-refund';
    } else if (r.due > 0) {
      head.textContent = money(r.due);
      head.className = 'rh-value is-due';
      headLabel.textContent = T.headDue;
      headSub.textContent = T.subDue;
      noteCls += ' is-due';
    } else {
      head.textContent = money(0);
      head.className = 'rh-value';
      headLabel.textContent = T.headDue;
      headSub.textContent = T.subPaid;
    }

    setText('rGains', money(i.gains));
    setText('rLosses', i.losses ? '− ' + money(i.losses) : money(0));
    setText('rNet', money(r.net));
    setText('rExemption', '− ' + money(r.exemption));
    var exSub = r.persons === 2
      ? (lang === 'fr' ? '2 × 10.000 € (un par partenaire)' : '2 × € 10.000 (één per partner)')
      : (lang === 'fr' ? '1 × 10.000 €' : '1 × € 10.000');
    if (r.carried > 0) { exSub += (lang === 'fr' ? ' + ' : ' + ') + money(r.carried); }
    setText('rExemptionSub', exSub);
    setText('rTaxable', money(r.taxable));
    setText('rTax', money(r.tax));

    var rowWh = $('rowWithheld');
    if (rowWh) { rowWh.hidden = !r.withheld; }
    setText('rWithheld', '− ' + money(r.withheld));

    var rBal = $('rBalance');
    if (rBal) {
      rBal.textContent = (r.balance > 0 ? '+ ' : r.balance < 0 ? '− ' : '') + money(Math.abs(r.balance));
      rBal.className = 'r ' + (r.balance > 0 ? '' : r.balance < 0 ? 'neg' : '');
    }

    /* notes */
    var lines = [];
    if (!i.gains && !i.losses) {
      lines.push(T.noteZero);
    } else {
      if (r.taxable > 0) { lines.push(tpl(T.noteTax, { taxable: money(r.taxable) })); }
      if (r.refund > 0 && r.withheld > 0) {
        lines.push(tpl(T.noteWithheldRefund, { wh: money(r.withheld), refund: money(r.refund) }));
      } else if (r.due > 0 && r.withheld > 0) {
        lines.push(tpl(T.noteWithheldDue, { wh: money(r.withheld), due: money(r.due) }));
      }
      if (r.lossLeft > 0) { lines.push(tpl(T.noteLossLeft, { loss: money(i.losses), left: money(r.lossLeft) })); }
      if (r.net > 0 && r.carryNext > 0) {
        lines.push(tpl(T.noteCarry, { unused: money(r.unusedExemption), carry: money(r.carryNext) }));
      } else if (r.net > 0 && r.exemption <= r.net) {
        lines.push(T.noteCarryNone);
      }
    }
    if (note) {
      note.className = noteCls;
      note.innerHTML = lines.map(function (l) { return '<p>' + l + '</p>'; }).join('');
    }

    /* shareable url */
    try {
      var q = new URLSearchParams();
      if (mode !== 'single') { q.set('m', mode); }
      if (i.gains) { q.set('g', i.gains); }
      if (i.losses) { q.set('l', i.losses); }
      if (i.carried) { q.set('c', i.carried); }
      if (i.withheld) { q.set('w', i.withheld); }
      var qs = q.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    } catch (err) { /* file:// of sandbox */ }

    renderStep();
    return r;
  }

  function renderStep() {
    var purchase = val('fPurchase'), photo = val('fPhoto'), sale = val('fSale');
    var has = purchase > 0 || photo > 0 || sale > 0;
    var out = $('sGain'), sub = $('sSub');
    if (!out) { return; }
    if (!has) {
      out.textContent = money(0);
      sub.textContent = T.needNumbers;
      return;
    }
    var s = stepUp(purchase, photo, sale);
    out.textContent = money(s.gain);
    var txt;
    if (s.raw < 0) {
      txt = T.stepNoGain + ' ' + tpl(T.stepHistLoss, { diff: money(s.historicalLoss) });
    } else if (s.usedPurchase) {
      txt = tpl(T.stepPurchase, { base: money(s.base) });
    } else if (purchase > 0 && purchase > photo) {
      txt = tpl(T.stepPhotoHigher, { purchase: money(purchase), base: money(s.base) });
    } else {
      txt = tpl(T.stepBase, { base: money(s.base) });
    }
    sub.textContent = txt;
  }

  /* ---------------- wiring ---------------- */
  function init() {
    /* mode */
    Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'), function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-mode');
        Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'), function (x) {
          x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
        });
        render();
      });
    });

    ['fGains', 'fLosses', 'fCarried', 'fWithheld'].forEach(function (id) {
      var el = $(id);
      if (el) { el.addEventListener('input', render); }
    });
    ['fPurchase', 'fPhoto', 'fSale'].forEach(function (id) {
      var el = $(id);
      if (el) { el.addEventListener('input', renderStep); }
    });

    /* quick chips */
    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-add]'), function (b) {
      b.addEventListener('click', function () {
        var target = $(b.getAttribute('data-target') || 'fGains');
        if (!target) { return; }
        var add = parseFloat(b.getAttribute('data-add'));
        var cur = parseFloat(String(target.value).replace(',', '.')) || 0;
        target.value = String(Math.min(100000000, Math.round((cur + add) * 100) / 100));
        render();
      });
    });

    var reset = $('btnReset');
    if (reset) {
      reset.addEventListener('click', function () {
        ['fGains', 'fLosses', 'fCarried', 'fWithheld'].forEach(function (id) { var el = $(id); if (el) { el.value = ''; } });
        mode = 'single';
        Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'), function (x) {
          x.setAttribute('aria-pressed', x.getAttribute('data-mode') === 'single' ? 'true' : 'false');
        });
        render();
      });
    }

    var addBtn = $('btnUseStep');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        var purchase = val('fPurchase'), photo = val('fPhoto'), sale = val('fSale');
        if (!sale) { toast(T.needNumbers); return; }
        var s = stepUp(purchase, photo, sale);
        var g = $('fGains');
        var cur = parseFloat(String(g.value).replace(',', '.')) || 0;
        g.value = String(round2(cur + s.gain));
        render();
        toast(T.added);
        var card = document.querySelector('.calc-card');
        if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
    }

    /* url parameters */
    try {
      var q = new URLSearchParams(location.search);
      if (q.get('m') === 'couple-split' || q.get('m') === 'couple-one' || q.get('m') === 'single') {
        mode = q.get('m');
        Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'), function (x) {
          x.setAttribute('aria-pressed', x.getAttribute('data-mode') === mode ? 'true' : 'false');
        });
      }
      var map = { g: 'fGains', l: 'fLosses', c: 'fCarried', w: 'fWithheld' };
      Object.keys(map).forEach(function (k) {
        var v = q.get(k);
        if (v && $(map[k])) { $(map[k]).value = v; }
      });
    } catch (err) { /* ignore */ }

    render();
  }

  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* exposed for tests */
  window.MeerwaardeLab = { calc: calc, stepUp: stepUp, fund: { personCount: personCount } };
})();
