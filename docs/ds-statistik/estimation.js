'use strict';

(() => {
  const maxReplications = 3000;
  const maxSampleSize = 100;

  function drawVarianceSamples() {
    return S.sample(maxReplications, () => {
      let mean = 0;
      let squaredDeviations = 0;
      return S.sample(maxSampleSize, (_, i) => {
        const x = S.normal();
        const difference = x - mean;
        mean += difference / (i + 1);
        squaredDeviations += difference * (x - mean);
        return squaredDeviations;
      });
    });
  }

  function varianceComparison({n, populationVariance, replications}, data) {
    const axisMax = 5 * populationVariance;
    const squaredDeviations = data.samples.slice(0, replications).map(sample => populationVariance * sample[n - 1]);
    const estimatesN = squaredDeviations.map(value => value / n);
    const estimatesNMinusOne = squaredDeviations.map(value => value / (n - 1));
    const binsN = histogram(estimatesN, 0, axisMax, 40);
    const binsNMinusOne = histogram(estimatesNMinusOne, 0, axisMax, 40);
    const yMax = 1.08 * Math.max(.001, ...binsN.map(bin => bin.y), ...binsNMinusOne.map(bin => bin.y));
    const outsideN = estimatesN.filter(value => value > axisMax).length;
    const outsideNMinusOne = estimatesNMinusOne.filter(value => value > axisMax).length;

    const distribution = graph('Simulierte Stichprobenverteilungen', {
      x: [0, axisMax], y: [0, yMax], xt: [0, 1, 2, 3, 4, 5].map(tick => tick * populationVariance),
      xlab: 'Schätzwert der Varianz', ylab: 'Dichte'
    }, g => {
      const bars = binsN.map(bin => g.rect(bin.a, bin.b, 0, bin.y, BLUE, 0.56)).join('');
      const outline = [[0, 0], ...binsNMinusOne.flatMap(bin => [[bin.a, bin.y], [bin.b, bin.y]]), [axisMax, 0]];
      return bars + g.path(outline, RED, 2.2) + g.line(populationVariance, 0, populationVariance, yMax, BLACK, '5 3');
    });
    const bias = -populationVariance / n;
    const sdN = populationVariance * Math.sqrt(2 * (n - 1)) / n;
    const sdNMinusOne = populationVariance * Math.sqrt(2 / (n - 1));
    const summaryRows = [
      ['Mittelwert der simulierten Schätzwerte', S.mean(estimatesN), S.mean(estimatesNMinusOne)],
      ['Theoretischer Erwartungswert', populationVariance + bias, populationVariance],
      ['Theoretischer Bias', bias, 0],
      ['Theoretische Standardabweichung', sdN, sdNMinusOne]
    ];
    const summary = '<table class="matrix"><caption class="sr">Kennzahlen der Schätzfunktionen</caption>' +
      '<thead><tr><th scope="col">Kennzahl</th><th scope="col">Divisor <i>n</i></th>' +
      '<th scope="col">Divisor <i>n</i> − 1</th></tr></thead><tbody>' +
      summaryRows.map(([label, first, second]) => '<tr><th scope="row">' + label + '</th><td>' +
        S.fmt(first, 3) + '</td><td>' + S.fmt(second, 3) + '</td></tr>').join('') + '</tbody></table>';
    const tailNote = outsideN + outsideNMinusOne === 0 ? '' : '<p class="hint">Schätzwerte über ' + S.fmt(axisMax) + ' im Diagramm ausgeblendet. ' +
      'Divisor <i>n</i> (' + outsideN + '), Divisor <i>n</i> − 1 (' + outsideNMinusOne + ').</p>';

    return metrics(metric('Wahre Varianz σ²', S.fmt(populationVariance)), metric('Unabhängige Stichproben', S.fmt(replications, 0))) +
      plots(distribution) + legend([['Divisor <i>n</i>', BLUE], ['Divisor <i>n</i> − 1', RED], ['Wahre Varianz', BLACK, true]]) +
      tailNote + reading('Beide Schätzfunktionen verwenden dieselben Stichproben. Jede Stichprobe besteht aus <i>n</i> unabhängigen ' +
        'Ziehungen aus der Normalverteilung mit Mittelwert 0 und Varianz σ². Die Schätzfunktionen teilen die Summe ' +
        'quadrierter Abweichungen vom Stichprobenmittelwert durch <i>n</i> bzw. <i>n</i> − 1.') +
      summary + reading('Der Bias ist der Erwartungswert der Schätzfunktion minus σ². Mit Divisor <i>n</i> beträgt er −σ²/<i>n</i>. ' +
        'Mit Divisor <i>n</i> − 1 ist er null. Die Schätzfunktion mit Divisor <i>n</i> hat die kleinere Standardabweichung. ' +
        'Sie beträgt (<i>n</i> − 1)/<i>n</i> des Wertes für den Divisor <i>n</i> − 1. ' +
        'Ziehe bei gleichem <i>n</i> und σ² neue Stichproben. In der Tabelle schwankt nur der simulierte Mittelwert jeder Schätzfunktion um ihren Erwartungswert. ' +
        'Mit mehr unabhängigen Stichproben schwankt dieser Mittelwert weniger. ' +
        'Erhöhe nun den Stichprobenumfang <i>n</i> bei festem σ². Der Bias beim Divisor <i>n</i> nähert sich null, und die Standardabweichungen beider Schätzfunktionen gehen gegen null. ' +
        'Beide Schätzfunktionen sind konsistent.');
  }

  stations.push({
    id: 'schaetzer',
    short: 'Schätzereigenschaften',
    title: 'Erwartungstreue und Konsistenz',
    lecture: 'VL 09',
    question: 'Wie unterscheiden sich zwei Schätzfunktionen für die Varianz bei kleinen und großen Stichproben?',
    defaults: { n: 5, populationVariance: 1, replications: 1500 },
    fields: () => [range('n', 'Stichprobenumfang n', 2, maxSampleSize),
      range('populationVariance', 'Wahre Varianz σ²', .5, 4, .25, S.fmt),
      range('replications', 'Anzahl unabhängiger Stichproben', 100, maxReplications, 100, count => S.fmt(count, 0))],
    init: () => ({ samples: drawVarianceSamples() }),
    actions: (_s, data) => [button('Stichproben neu ziehen', () => { data.samples = drawVarianceSamples(); }, true)],
    render: varianceComparison,
    quiz: 'Welche Schätzfunktion ist bei kleinem n erwartungstreu? Welche ist bei wachsendem n konsistent?',
    answer: 'Die Schätzfunktion mit Divisor n − 1 ist für jedes n ≥ 2 erwartungstreu. Beide Schätzfunktionen sind konsistent. Bei festem σ² verschwindet der negative Bias des Schätzers mit Divisor n im Grenzwert, und die Varianz beider Schätzfunktionen geht gegen null.'
  });

  function likelihoodComparison({ successes, failures, p }) {
    const n = successes + failures;
    const estimate = n === 0 ? null : successes / n;
    const likelihood = value => (successes === 0 ? 1 : value ** successes) *
      (failures === 0 ? 1 : (1 - value) ** failures);
    const maxLikelihood = likelihood(estimate ?? 0);
    const relative = value => likelihood(value) / maxLikelihood;
    const selected = relative(p);
    const selectedLabel = selected > 0 && selected < .0001 ? '&lt; 0,01 %' : S.pct(selected, 2);
    const factors = [];
    if (successes > 0) factors.push('<i>p</i><sup>' + successes + '</sup>');
    if (failures > 0) factors.push('(1 − <i>p</i>)<sup>' + failures + '</sup>');
    const formula = factors.join(' · ') || '1';
    const points = curve(relative, 0, 1);
    if (estimate !== null) {
      points.push([estimate, 1]);
      points.sort(([a], [b]) => a - b);
    }
    const likelihoodPlot = graph('Relative Likelihood der beobachteten Folge', {
      x: [0, 1], y: [0, 1.08], yt: [0, .25, .5, .75, 1], xlab: 'Erfolgswahrscheinlichkeit p', ylab: 'L(p) / max L'
    }, g => g.path(points, BLUE, 2.5) +
      (estimate === null ? '' : g.line(estimate, 0, estimate, 1, BLACK, '5 3')) +
      g.line(p, 0, p, selected, RED) + g.dot(p, selected, RED, 4));

    let interpretation;
    if (estimate === null) {
      interpretation = 'Bei einer leeren Stichprobe ist die Likelihood für alle Werte von <i>p</i> gleich 1. Jeder Wert maximiert die Likelihood.';
    } else if (successes === 0) {
      interpretation = 'Bei ausschließlich Misserfolgen fällt die Likelihood mit <i>p</i>. Ihr Maximum liegt bei <i>p</i> = 0.';
    } else if (failures === 0) {
      interpretation = 'Bei ausschließlich Erfolgen steigt die Likelihood mit <i>p</i>. Ihr Maximum liegt bei <i>p</i> = 1.';
    } else {
      interpretation = 'Die Likelihood ist beim beobachteten Erfolgsanteil maximal. Ändere beide Anzahlen im gleichen Verhältnis. ' +
        'Der ML-Schätzwert bleibt gleich, und die Kurve wird mit wachsendem Stichprobenumfang schmaler.';
    }

    return metrics(metric('Stichprobenumfang n', S.fmt(n, 0)),
      metric('Gewähltes p', S.fmt(p)),
      metric('Relative Likelihood bei diesem p', selectedLabel),
      metric('ML-Schätzwert', estimate === null ? 'Alle p ∈ [0, 1]' : S.fmt(estimate, 3))) +
      plots(likelihoodPlot) + legend([['Relative Likelihood', BLUE], ['Gewähltes <i>p</i>', RED],
        ...(estimate === null ? [] : [['ML-Schätzwert', BLACK, true]])]) +
      reading('Bei unabhängigen Bernoulli-Beobachtungen trägt jeder Erfolg den Faktor <i>p</i> und jeder Misserfolg den Faktor 1 − <i>p</i> bei. ' +
        'Für die beobachtete Folge gilt <i>L</i>(<i>p</i>) = ' + formula + '. ' +
        'Das Diagramm zeigt die Likelihood geteilt durch ihren größten Wert. Bei einer relativen Likelihood von 50 % ' +
        'ist die beobachtete Folge halb so wahrscheinlich wie beim Maximum. ' + interpretation);
  }

  stations.push({
    id: 'likelihood',
    short: 'Maximum Likelihood',
    title: 'Maximum-Likelihood-Methode',
    lecture: 'VL 09',
    question: 'Welche Erfolgswahrscheinlichkeit macht die beobachteten Daten am wahrscheinlichsten?',
    defaults: { successes: 8, failures: 4, p: .5 },
    fields: () => [range('successes', 'Anzahl Erfolge', 0, 20), range('failures', 'Anzahl Misserfolge', 0, 20),
      range('p', 'Erfolgswahrscheinlichkeit p', 0, 1, .01, value => S.fmt(value))],
    init: () => ({}),
    render: likelihoodComparison,
    quiz: 'Vergleiche je 4 Erfolge und Misserfolge mit je 16 Erfolgen und Misserfolgen. Was ändert sich an der Kurve?',
    answer: 'Der ML-Schätzwert bleibt in beiden Fällen bei 0,5. Bei 32 Beobachtungen fällt die relative Likelihood seitlich des Maximums stärker ab als bei 8 Beobachtungen.'
  });
})();
