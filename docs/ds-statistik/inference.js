'use strict';

const inferenceP = p => p < .001 ? '&lt; 0,001' : S.fmt(p, 4);
const inferenceLevels = [['0.80', '80 %'], ['0.90', '90 %'], ['0.95', '95 %'], ['0.99', '99 %']];
function inferenceProbability(p) {
  if (p < .00001) return '&lt; 0,001 %';
  if (p > .99999) return '&gt; 99,999 %';
  return S.pct(p, 3);
}
const inferenceAlphas = [['0.01', '1 %'], ['0.05', '5 %'], ['0.10', '10 %']];

const intervalMean = 0;
const intervalLimit = 25;
const testNullMean = 0;
const testSigma = 1;

function intervalBatch(s, d, repetitions) {
  const critical = S.inv((1 + Number(s.level)) / 2);
  const halfWidth = critical * s.sigma / Math.sqrt(s.n);
  for (let i = 0; i < repetitions; i++) {
    const estimate = S.mean(S.sample(s.n, () => intervalMean + s.sigma * S.normal()));
    const lo = estimate - halfWidth;
    const hi = estimate + halfWidth;
    const hit = lo <= intervalMean && hi >= intervalMean;
    d.total++;
    d.hits += Number(hit);
    d.recent.push({ estimate, lo, hi, hit });
  }
  d.recent = d.recent.slice(-intervalLimit);
}

stations.push({
  id: 'intervalle',
  short: 'Konfidenzintervalle',
  title: 'Konfidenzintervalle für den Mittelwert',
  lecture: 'VL 10',
  question: 'Wie oft überdecken Konfidenzintervalle den wahren Mittelwert?',
  defaults: { n: 20, sigma: 2, level: '0.95' },
  fields: () => [
    range('n', 'Stichprobenumfang n', 5, 200),
    range('sigma', 'Bekannte Standardabweichung σ', .25, 5, .25),
    select('level', 'Konfidenzniveau', inferenceLevels)
  ],
  init: s => {
    const d = { recent: [], total: 0, hits: 0 };
    intervalBatch(s, d, 1);
    return d;
  },
  change: (key, s, d) => {
    Object.assign(d, { recent: [], total: 0, hits: 0 });
    intervalBatch(s, d, 1);
  },
  actions: (s, d) => [
    button('Ein Intervall erzeugen', () => intervalBatch(s, d, 1), true),
    button(intervalLimit + ' Intervalle erzeugen', () => intervalBatch(s, d, intervalLimit))
  ],
  render: (s, d) => {
    const intervals = d.recent;
    const latest = intervals[intervals.length - 1];
    const spread = Math.max(2.5, ...intervals.map(v => 1.06 * Math.max(intervalMean - v.lo, v.hi - intervalMean)));
    const chart = graph('Zuletzt erzeugte Konfidenzintervalle', {
      x: [intervalMean - spread, intervalMean + spread], y: [0, intervals.length + 1],
      yt: [], xlab: 'Mittelwert', ylab: ''
    }, g => g.line(intervalMean, 0, intervalMean, intervals.length + 1, BLACK, '5 3') + intervals.map((v, i) => {
      const row = i + 1;
      const color = v.hit ? BLUE : RED;
      return g.line(v.lo, row, v.hi, row, color) + g.dot(v.estimate, row, color);
    }).join(''));
    return metrics(
      metric('Letztes Intervall', '[' + S.fmt(latest.lo, 3) + ' bis ' + S.fmt(latest.hi, 3) + ']'),
      metric('Intervallbreite', S.fmt(latest.hi - latest.lo, 3)),
      metric('Empirische Überdeckung', d.hits + ' / ' + d.total + ' (' + S.pct(d.hits / d.total) + ')')
    ) + plots(chart) + legend([
      ['Überdeckt μ', BLUE], ['Verfehlt μ', RED], ['Wahrer Mittelwert μ = 0', BLACK, true]
    ]) + reading('Wir ziehen unabhängige Beobachtungen aus einer Normalverteilung mit wahrem Mittelwert μ = 0 und bekannter Standardabweichung σ. Für das Konfidenzniveau 1 − α sind die Intervallgrenzen x̄ ± z<sub>1−α/2</sub>·σ/√n. Der Punkt markiert das Stichprobenmittel x̄. Die Grafik zeigt bis zu ' + intervalLimit + ' Intervalle. Die Überdeckungsrate zählt alle Intervalle seit der letzten Änderung der Einstellungen.');
  },
  quiz: 'Was passiert mit der Intervallbreite und der langfristigen Überdeckungsrate, wenn du n bei unverändertem Konfidenzniveau und gleicher Standardabweichung vervierfachst?',
  answer: 'Die Intervallbreite halbiert sich, weil sie proportional zu 1/√n ist. Die Überdeckungswahrscheinlichkeit entspricht weiterhin dem Konfidenzniveau.'
});

function meanTest(s) {
  const alpha = Number(s.alpha);
  const se = testSigma / Math.sqrt(s.n);
  const twoSided = s.side === 'two';
  const critical = S.inv(1 - alpha / (twoSided ? 2 : 1));
  const lower = testNullMean - critical * se;
  const upper = testNullMean + critical * se;
  const z = (s.observed - testNullMean) / se;
  const p = twoSided ? 2 * S.cdf(-Math.abs(z)) : S.cdf(z);
  const left = (lower - s.actual) / se;
  const right = (upper - s.actual) / se;
  const power = S.cdf(left) + (twoSided ? S.cdf(-right) : 0);
  const beta = twoSided && left <= 0
    ? S.cdf(right) - S.cdf(left)
    : S.cdf(-left) - (twoSided ? S.cdf(-right) : 0);
  return { se, lower, upper, z, p, beta, power, reject: x => x <= lower || (twoSided && x >= upper) };
}

function simulateMeanTests(s, d, n) {
  const test = meanTest(s);
  for (let i = 0; i < n; i++) {
    const underNull = testNullMean + test.se * S.normal();
    const underAlternative = s.actual + test.se * S.normal();
    d.typeI += Number(test.reject(underNull));
    d.typeII += Number(!test.reject(underAlternative));
  }
  d.total += n;
}

function inferenceArea(g, density, low, high, color, opacity) {
  if (low >= high) return '';
  const coordinates = [[low, 0], ...curve(density, low, high, 90), [high, 0]];
  return '<polygon points="' + coordinates.map(([x, y]) => g.X(x).toFixed(2) + ',' + g.Y(y).toFixed(2)).join(' ') +
    '" fill="' + color + '" opacity="' + opacity + '"/>';
}

stations.push({
  id: 'testen',
  short: 'Hypothesentest',
  title: 'Hypothesentest für den Mittelwert',
  lecture: 'VL 11',
  question: 'Wie stark sprechen die Beobachtungen gegen die Nullhypothese μ = 0?',
  defaults: { n: 12, alpha: '0.05', side: 'left', actual: -.5, observed: -.5 },
  fields: s => [
    select('side', 'Alternativhypothese', [['left', 'Einseitig: μ < 0'], ['two', 'Zweiseitig: μ ≠ 0']]),
    range('n', 'Stichprobenumfang n', 5, 200),
    select('alpha', 'Signifikanzniveau α', inferenceAlphas),
    range('observed', 'Beobachteter Stichprobenmittelwert', -2, 2, .01),
    range('actual', 'Wahrer Mittelwert unter der Alternative', -2, s.side === 'left' ? -.05 : 2, .05)
  ],
  init: s => ({ typeI: 0, typeII: 0, total: 0, previousActual: s.actual }),
  change: (key, s, d) => {
    if (s.side === 'left') s.actual = Math.min(s.actual, -.05);
    if (key === 'actual' && s.actual === testNullMean) s.actual = d.previousActual < testNullMean ? .05 : -.05;
    d.previousActual = s.actual;
    if (key !== 'observed') Object.assign(d, { typeI: 0, typeII: 0, total: 0 });
  },
  actions: (s, d) => [
    button('Je 100 Tests simulieren', () => simulateMeanTests(s, d, 100), true),
    button('Je 1.000 Tests simulieren', () => simulateMeanTests(s, d, 1000))
  ],
  render: (s, d) => {
    const test = meanTest(s);
    const { se, lower, upper, p, beta, power } = test;
    const twoSided = s.side === 'two';
    const lo = Math.min(testNullMean - 4.3 * se, s.actual - 4.3 * se, s.observed - .25 * se, testNullMean - Math.abs(s.observed - testNullMean) - .25 * se);
    const hi = Math.max(testNullMean + 4.3 * se, s.actual + 4.3 * se, s.observed + .25 * se, testNullMean + Math.abs(s.observed - testNullMean) + .25 * se);
    const nullDensity = x => S.phi((x - testNullMean) / se) / se;
    const altDensity = x => S.phi((x - s.actual) / se) / se;
    const top = nullDensity(testNullMean) * 1.08;
    const axes = { x: [lo, hi], y: [0, top], xlab: 'Stichprobenmittelwert', ylab: 'Dichte', columns: 2, xfmt: x => S.fmt(x, 2), yfmt: x => S.fmt(x, 1) };
    const limits = g => g.line(lower, 0, lower, top, BLACK, '5 3') + (twoSided ? g.line(upper, 0, upper, top, BLACK, '5 3') : '');
    const alphaPlot = graph('Fehlerwahrscheinlichkeiten und Teststärke', axes, g =>
      inferenceArea(g, nullDensity, lo, lower, BLUE, .34) +
      (twoSided ? inferenceArea(g, nullDensity, upper, hi, BLUE, .34) : '') +
      inferenceArea(g, altDensity, lo, lower, RED, .14) +
      (twoSided ? inferenceArea(g, altDensity, upper, hi, RED, .14) : '') +
      inferenceArea(g, altDensity, lower, twoSided ? upper : hi, RED, .38) +
      g.path(curve(nullDensity, lo, hi, 240), BLUE) +
      g.path(curve(altDensity, lo, hi, 240), RED) + limits(g)
    );
    const distance = Math.abs(s.observed - testNullMean);
    const pPlot = graph('p-Wert unter H₀', axes, g =>
      inferenceArea(g, nullDensity, lo, twoSided ? testNullMean - distance : s.observed, BLUE, .34) +
      (twoSided ? inferenceArea(g, nullDensity, testNullMean + distance, hi, BLUE, .34) : '') +
      g.path(curve(nullDensity, lo, hi, 240), BLUE) +
      g.line(s.observed, 0, s.observed, top, BLACK, '', 1.4)
    );
    const reject = test.reject(s.observed);
    return metrics(
      metric('Teststatistik z', S.fmt(test.z, 3)),
      metric('p-Wert', inferenceP(p)),
      metric('Testentscheidung', reject ? 'H₀ verwerfen' : 'H₀ nicht verwerfen'),
      metric('Fehler 1. Art α', S.pct(Number(s.alpha))),
      metric('Fehler 2. Art β', inferenceProbability(beta)),
      metric('Teststärke 1 − β', inferenceProbability(power))
    ) + plots(alphaPlot, pPlot) + legend([
      ['Verteilung unter H₀', BLUE], ['Verteilung beim gewählten μ unter H₁', RED], ['Grenze des Ablehnungsbereichs', BLACK, true]
    ]) + reading('Die Beobachtungen sind unabhängig normalverteilt mit bekannter Standardabweichung σ = 1. Daher verwenden wir die Prüfgröße z = (x̄ − μ₀)/(σ/√n). Die blaue Fläche in der ersten Grafik zeigt α. Dunkelrot zeigt β und Hellrot die Teststärke. In der zweiten Grafik markiert die schwarze Linie den beobachteten Mittelwert. Die dort schattierte Fläche ist der p-Wert.') +
    (d.total ? metrics(
      metric('H₀ verworfen bei μ = 0', d.typeI + ' / ' + d.total + ' (' + S.pct(d.typeI / d.total) + ')'),
      metric('H₀ nicht verworfen bei μ = ' + S.fmt(s.actual), d.typeII + ' / ' + d.total + ' (' + S.pct(d.typeII / d.total) + ')')
    ) : '');
  },
  quiz: 'Wie verändert sich die Teststärke bei größerem n, wenn α und der wahre Mittelwert unter H₁ gleich bleiben?',
  answer: 'Die Teststärke steigt. Der Standardfehler sinkt, und die wahre Abweichung vom Nullwert wird relativ zum Standardfehler größer.'
});

function chiData(s) {
  const independence = s.mode === 'independence';
  const base = independence ? [s.aa, s.ab, s.ba, s.bb] : [s.a, s.b, s.c];
  const observed = base.map(x => x * s.factor);
  const total = S.sum(observed);
  const expected = observed.map((x, i) => {
    if (!independence) return total / 3;
    const rowStart = i - i % 2;
    const col = i % 2;
    return (observed[rowStart] + observed[rowStart + 1]) * (observed[col] + observed[col + 2]) / total;
  });
  const contributions = observed.map((x, i) => (x - expected[i]) ** 2 / expected[i]);
  const statistic = S.sum(contributions);
  // Survival functions for χ² with one and two degrees of freedom.
  const tail = independence ? x => 2 * S.cdf(-Math.sqrt(x)) : x => Math.exp(-x / 2);
  return { observed, expected, contributions, statistic, total, tail, independence };
}

stations.push({
  id: 'chi-quadrat',
  short: 'Chi-Quadrat-Test',
  title: 'Chi-Quadrat-Anpassungs- und Unabhängigkeitstest',
  lecture: 'VL 13',
  question: 'Wie stark weichen beobachtete Häufigkeiten von den unter H₀ erwarteten Häufigkeiten ab?',
  defaults: { mode: 'fit', a: 35, b: 25, c: 15, aa: 30, ab: 20, ba: 20, bb: 30, factor: 1 },
  fields: s => [
    select('mode', 'Test', [['fit', 'Anpassungstest'], ['independence', 'Unabhängigkeitstest']]),
    ...(s.mode === 'fit'
      ? [range('a', 'Kategorie A', 1, 100), range('b', 'Kategorie B', 1, 100), range('c', 'Kategorie C', 1, 100)]
      : [range('aa', 'Gruppe A, Ja', 1, 100), range('ab', 'Gruppe A, Nein', 1, 100),
         range('ba', 'Gruppe B, Ja', 1, 100), range('bb', 'Gruppe B, Nein', 1, 100)]),
    range('factor', 'Faktor für alle Häufigkeiten', 1, 10, 1, x => '× ' + x)
  ],
  init: () => ({}),
  actions: () => [],
  render: s => {
    const { observed, expected, contributions, statistic, total, tail, independence } = chiData(s);
    const labels = independence ? ['A / Ja', 'A / Nein', 'B / Ja', 'B / Nein'] : ['A', 'B', 'C'];
    const table = '<table style="width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums"><thead><tr>' +
      '<th scope="col">Kategorie</th><th scope="col">Beobachtet</th><th scope="col">Erwartet</th><th scope="col">Beitrag</th></tr></thead><tbody>' +
      observed.map((x, i) => '<tr style="border-top:1px solid #ddd"><th scope="row" style="padding:6px">' + labels[i] +
        '</th><td style="text-align:right;padding:6px">' + S.fmt(x, 0) +
        '</td><td style="text-align:right;padding:6px">' + S.fmt(expected[i], 2) +
        '</td><td style="text-align:right;padding:6px">' + S.fmt(contributions[i], 3) + '</td></tr>').join('') +
      '</tbody></table>';
    const top = Math.max(...observed, ...expected) * 1.14;
    const bars = graph('Beobachtete und erwartete Häufigkeiten', {
      x: [-.5, observed.length - .5], y: [0, top], xt: observed.map((x, i) => i), xfmt: x => labels[x],
      yfmt: x => S.fmt(x, 0), xlab: '', ylab: 'Anzahl', columns: 2
    }, g => observed.map((x, i) => g.rect(i - .35, i - .02, 0, x, BLUE) +
      g.rect(i + .02, i + .35, 0, expected[i], RED)).join(''));
    const lowExpected = Math.min(...expected) < 5;
    return metrics(
      metric('Stichprobenumfang n', S.fmt(total, 0)),
      metric('Teststatistik χ²', S.fmt(statistic, 3)),
      metric('Freiheitsgrade', independence ? '1' : '2'),
      metric('Approximativer p-Wert', inferenceP(tail(statistic))),
      metric('p-Wert bei Faktor 1', inferenceP(tail(statistic / s.factor)))
    ) + plots(bars, figure('Zellbeiträge zur Teststatistik', table)) + legend([
      ['Beobachtet', BLUE], ['Unter H₀ erwartet', RED]
    ]) + reading((independence
      ? 'Unter H₀ sind Gruppenzugehörigkeit und Antwort unabhängig. Die erwartete Häufigkeit einer Zelle ist Zeilensumme × Spaltensumme / n.'
      : 'Unter H₀ sind die drei Kategorien gleich wahrscheinlich. Die erwartete Häufigkeit beträgt n/3 je Kategorie.') +
      ' Der Zellbeitrag ist (beobachtet − erwartet)² / erwartet. Der p-Wert ist die Wahrscheinlichkeit, dass eine χ²-verteilte Zufallsvariable mit den angegebenen Freiheitsgraden mindestens den beobachteten Wert annimmt.' +
      (lowExpected ? ' Mindestens eine erwartete Häufigkeit liegt unter 5. Die χ²-Approximation kann hier ungenau sein.' : ''));
  },
  quiz: 'Was passiert mit χ² und dem p-Wert, wenn du alle Häufigkeiten bei unveränderten Anteilen verdoppelst?',
  answer: 'Die erwarteten Häufigkeiten und die Abweichungen verdoppeln sich. Daher verdoppelt sich χ². Bei positivem χ² sinkt der p-Wert. Bei χ² = 0 bleibt der p-Wert gleich 1.'
});
