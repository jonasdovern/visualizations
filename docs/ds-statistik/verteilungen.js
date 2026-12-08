'use strict';

(() => {
  const unit = x => Math.max(0, Math.min(1, x));
  const tolerance = 8 * Number.EPSILON;

  function choose(n, k) {
    const m = Math.min(k, n - k);
    let value = 1;
    for (let i = 1; i <= m; i++) value *= (n - i + 1) / i;
    return value;
  }

  function discrete(lower, upper, pmf, closedCdf) {
    const masses = [];
    const cumulative = [];
    if (!closedCdf) {
      let total = 0;
      const limit = Number.isFinite(upper) ? upper : 200;
      for (let k = lower; k <= limit; k++) {
        const mass = pmf(k);
        masses.push(mass);
        total += mass;
        cumulative.push(unit(total));
      }
    }
    const cdf = x => {
      if (x < lower) return 0;
      if (x >= upper) return 1;
      if (closedCdf) return unit(closedCdf(Math.floor(x)));
      return cumulative[Math.floor(x) - lower] ?? 1;
    };
    return {
      discrete: true, lower, upper, cdf,
      pmf: k => k < lower || k > upper || !Number.isInteger(k) ? 0
        : masses[k - lower] ?? pmf(k)
    };
  }

  const lanczos = [676.5203681218851, -1259.1392167224028, 771.3234287776531,
    -176.6150291621406, 12.507343278686905, -.13857109526572012,
    9.984369578019572e-6, 1.5056327351493116e-7];

  // All gamma arguments in these models are at least 1/2.
  function logGamma(z) {
    let series = .9999999999998099;
    for (let i = 0; i < lanczos.length; i++) series += lanczos[i] / (z + i);
    const t = z + 6.5;
    return .5 * Math.log(2 * Math.PI) + (z - .5) * Math.log(t) - t + Math.log(series);
  }

  // Lower regularized gamma: series near 0, continued fraction for the upper tail.
  function gammaCdf(x, shape, logShape) {
    if (x <= 0) return 0;
    if (x === Infinity) return 1;
    const scale = Math.exp(shape * Math.log(x) - x - logShape);
    if (x < shape + 1) {
      let term = 1 / shape;
      let sum = term;
      for (let i = 1; i <= 500; i++) {
        term *= x / (shape + i);
        sum += term;
        if (term <= sum * 1e-14) break;
      }
      return unit(sum * scale);
    }
    const tiny = 1e-30;
    let b = x + 1 - shape;
    let c = 1 / tiny;
    let d = 1 / b;
    let fraction = d;
    for (let i = 1; i <= 500; i++) {
      const a = i * (shape - i);
      b += 2;
      d = 1 / nonzero(b + a * d);
      c = nonzero(b + a / c);
      const delta = c * d;
      fraction *= delta;
      if (Math.abs(delta - 1) < 1e-14) break;
    }
    return unit(1 - scale * fraction);
  }

  function nonzero(x) {
    return Math.abs(x) < 1e-30 ? (x < 0 ? -1e-30 : 1e-30) : x;
  }

  function betaFraction(x, a, b) {
    let c = 1;
    let d = 1 / nonzero(1 - (a + b) * x / (a + 1));
    let fraction = d;
    for (let i = 1; i <= 500; i++) {
      const twice = 2 * i;
      const even = i * (b - i) * x / ((a + twice - 1) * (a + twice));
      d = 1 / nonzero(1 + even * d);
      c = nonzero(1 + even / c);
      fraction *= d * c;
      const odd = -(a + i) * (a + b + i) * x / ((a + twice) * (a + twice + 1));
      d = 1 / nonzero(1 + odd * d);
      c = nonzero(1 + odd / c);
      const delta = d * c;
      fraction *= delta;
      if (Math.abs(delta - 1) < 1e-14) break;
    }
    return fraction;
  }

  function betaCdf(x, a, b, logBeta) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const scale = Math.exp(a * Math.log(x) + b * Math.log1p(-x) - logBeta);
    return unit(x < (a + 1) / (a + b + 2)
      ? scale * betaFraction(x, a, b) / a
      : 1 - scale * betaFraction(1 - x, b, a) / b);
  }

  function student(df) {
    const logBeta = logGamma(df / 2) + logGamma(.5) - logGamma((df + 1) / 2);
    return {
      lower: -Infinity, upper: Infinity, peak: 0,
      density: x => Math.exp(-logBeta - .5 * Math.log(df) - (df + 1) / 2 * Math.log1p(x * x / df)),
      cdf(x) {
        if (x === 0) return .5;
        const tail = .5 * betaCdf(df / (df + x * x), df / 2, .5, logBeta);
        return x > 0 ? 1 - tail : tail;
      }
    };
  }

  function chiSquare(df) {
    const shape = df / 2;
    const logShape = logGamma(shape);
    return {
      lower: 0, upper: Infinity, peak: Math.max(0, df - 2), singular: df === 1,
      density(x) {
        if (x === 0) return df === 1 ? Infinity : df === 2 ? .5 : 0;
        return Math.exp((shape - 1) * Math.log(x / 2) - x / 2 - logShape) / 2;
      },
      cdf: x => gammaCdf(x / 2, shape, logShape)
    };
  }

  function fisher(df1, df2) {
    const a = df1 / 2;
    const b = df2 / 2;
    const ratio = df1 / df2;
    const logBeta = logGamma(a) + logGamma(b) - logGamma(a + b);
    return {
      lower: 0, upper: Infinity, peak: df1 <= 2 ? 0 : (df1 - 2) / df1 * df2 / (df2 + 2),
      singular: df1 === 1,
      density(x) {
        if (x === 0) return df1 === 1 ? Infinity : df1 === 2 ? 1 : 0;
        return Math.exp(a * Math.log(ratio) + (a - 1) * Math.log(x) -
          (a + b) * Math.log1p(ratio * x) - logBeta);
      },
      cdf: x => x <= 0 ? 0 : x === Infinity ? 1 : betaCdf(ratio * x / (1 + ratio * x), a, b, logBeta)
    };
  }

  function normal(mu, sigma) {
    const logHalfGamma = .5 * Math.log(Math.PI);
    return {
      lower: -Infinity, upper: Infinity, peak: mu,
      density: x => S.phi((x - mu) / sigma) / sigma,
      cdf(x) {
        const z = (x - mu) / sigma;
        return .5 + Math.sign(z) * .5 * gammaCdf(z ** 2 / 2, .5, logHalfGamma);
      }
    };
  }

  function quantile(model, p) {
    if (model.quantile) return model.quantile(p);
    if (model.discrete) {
      let lo = model.lower;
      let hi = model.upper;
      if (!Number.isFinite(hi)) {
        hi = Math.max(1, lo);
        while (model.cdf(hi) < p - tolerance) hi *= 2;
      }
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (model.cdf(mid) < p - tolerance) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    }
    let lo = model.lower;
    let hi = model.upper;
    if (!Number.isFinite(lo)) {
      lo = -1;
      while (model.cdf(lo) > p) lo *= 2;
    }
    if (!Number.isFinite(hi)) {
      hi = 1;
      while (model.cdf(hi) < p) hi *= 2;
    }
    for (let i = 0; i < 72; i++) {
      const mid = (lo + hi) / 2;
      if (model.cdf(mid) < p) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  const probabilityField = key => range(key, 'Erfolgswahrscheinlichkeit p', 0, 1, .01, S.pct);
  const degrees = (key, label = 'Freiheitsgrade ν') => range(key, label, 1, 100);
  const discreteBounds = [-11, 120, 1];
  const continuousBounds = [-35, 100, .25];

  const families = {
    'diskrete-gleich': {
      name: 'Diskrete Gleichverteilung', limits: discreteBounds, interval: [1, 4],
      fields: () => [range('discreteLo', 'Kleinster Wert', -10, 30), range('discreteHi', 'Größter Wert', -10, 30)],
      model: s => discrete(s.discreteLo, s.discreteHi, () => 1 / (s.discreteHi - s.discreteLo + 1))
    },
    hypergeometrisch: {
      name: 'Hypergeometrische Verteilung', limits: discreteBounds, interval: [1, 3],
      fields: () => [range('population', 'Anzahl der Objekte N', 1, 60), range('marked', 'Markierte Objekte M', 0, 60),
        range('draws', 'Anzahl der Ziehungen n', 0, 60)],
      model(s) {
        const { population: N, marked: M, draws: n } = s;
        const normalizer = choose(N, n);
        return discrete(Math.max(0, n - (N - M)), Math.min(n, M),
          k => choose(M, k) * choose(N - M, n - k) / normalizer);
      }
    },
    bernoulli: {
      name: 'Bernoulli-Verteilung', limits: [-1, 1, 1], interval: [0, 1],
      fields: () => [probabilityField('bernoulliP')],
      model: s => discrete(0, 1, k => k === 1 ? s.bernoulliP : 1 - s.bernoulliP)
    },
    binomial: {
      name: 'Binomialverteilung', limits: discreteBounds, interval: [3, 7],
      fields: () => [range('n', 'Anzahl der Versuche n', 1, 30), probabilityField('binomialP')],
      model: s => discrete(0, s.n, k => choose(s.n, k) * s.binomialP ** k * (1 - s.binomialP) ** (s.n - k))
    },
    poisson: {
      name: 'Poisson-Verteilung', limits: discreteBounds, interval: [1, 5],
      fields: () => [range('poissonRate', 'Ereignisrate λ', .25, 30, .25)],
      model(s) {
        const rate = s.poissonRate;
        return discrete(0, Infinity,
          k => Math.exp(k * Math.log(rate) - rate - logGamma(k + 1)));
      }
    },
    geometrisch: {
      name: 'Geometrische Verteilung', limits: discreteBounds, interval: [0, 5],
      fields: () => [range('geometricP', 'Erfolgswahrscheinlichkeit p', .05, 1, .01, S.pct)],
      model: s => discrete(0, Infinity, k => s.geometricP * (1 - s.geometricP) ** k,
        k => -Math.expm1((k + 1) * Math.log1p(-s.geometricP))),
      note: 'X zählt die Misserfolge vor dem ersten Erfolg und kann daher den Wert 0 annehmen.'
    },
    'stetige-gleich': {
      name: 'Stetige Gleichverteilung', limits: continuousBounds, interval: [1, 3],
      fields: () => [range('uniformLo', 'Unterer Rand', -10, 10, .25), range('uniformHi', 'Oberer Rand', -9.75, 12, .25)],
      model(s) {
        const { uniformLo: lower, uniformHi: upper } = s;
        const width = upper - lower;
        return { lower, upper, peak: (lower + upper) / 2, density: () => 1 / width,
          cdf: x => unit((x - lower) / width), quantile: p => lower + p * width };
      }
    },
    exponential: {
      name: 'Exponentialverteilung', limits: continuousBounds, interval: [0, 2],
      fields: () => [range('exponentialRate', 'Ereignisrate λ', .25, 5, .25)],
      model: s => ({
        lower: 0, upper: Infinity, peak: 0,
        density: x => s.exponentialRate * Math.exp(-s.exponentialRate * x),
        cdf: x => x <= 0 ? 0 : -Math.expm1(-s.exponentialRate * x),
        quantile: p => -Math.log1p(-p) / s.exponentialRate
      })
    },
    pareto: {
      name: 'Pareto-Verteilung', limits: [-5, 120, .25], interval: [1, 4],
      fields: () => [range('paretoMin', 'Mindestwert κ', .25, 5, .25), range('paretoShape', 'Formparameter α', .25, 5, .25)],
      model(s) {
        const { paretoMin: lower, paretoShape: shape } = s;
        return {
          lower, upper: Infinity, peak: lower, preview: .75,
          density: x => shape / x * (lower / x) ** shape,
          cdf: x => x < lower ? 0 : -Math.expm1(shape * Math.log(lower / x)),
          quantile: p => lower * Math.exp(-Math.log1p(-p) / shape)
        };
      }
    },
    normal: {
      name: 'Normalverteilung', limits: continuousBounds, interval: [-1, 1],
      fields: () => [range('mu', 'Erwartungswert μ', -4, 4, .25), range('sigma', 'Standardabweichung σ', .25, 3, .25)],
      model: s => normal(s.mu, s.sigma)
    },
    standardnormal: {
      name: 'Standardnormalverteilung', limits: continuousBounds, interval: [-1, 1],
      fields: () => [], model: () => normal(0, 1), note: 'Für die Standardnormalverteilung gilt μ = 0 und σ = 1.'
    },
    student: {
      name: 'Student-t-Verteilung', limits: continuousBounds, interval: [-2, 2],
      fields: () => [degrees('tDf')], model: s => student(s.tDf)
    },
    chi: {
      name: 'Chi-Quadrat-Verteilung', limits: continuousBounds, interval: [2, 11],
      fields: () => [degrees('chiDf')], model: s => chiSquare(s.chiDf)
    },
    fisher: {
      name: 'F-Verteilung', limits: continuousBounds, interval: [0, 3],
      fields: () => [degrees('fDf1', 'Zählerfreiheitsgrade ν₁'), degrees('fDf2', 'Nennerfreiheitsgrade ν₂')],
      model: s => fisher(s.fDf1, s.fDf2)
    }
  };

  function graphRange(model, markers) {
    if (model.discrete) {
      const last = Number.isFinite(model.upper) ? model.upper : quantile(model, .995);
      return [Math.min(model.lower, ...markers) - .65, Math.max(last, ...markers) + .65];
    }
    const left = Number.isFinite(model.lower) ? model.lower : quantile(model, .01);
    const right = Number.isFinite(model.upper) ? model.upper : quantile(model, model.preview ?? .99);
    const pad = (right - left) * .045;
    return [Math.min(left - pad, ...markers), Math.max(right + pad, ...markers)];
  }

  function axisTicks(lo, hi, integer) {
    const interval = (hi - lo) / 4;
    const scale = 10 ** Math.floor(Math.log10(interval));
    const step = Math.max(integer ? 1 : 0, ([1, 2, 5, 10].find(x => x >= interval / scale) ?? 10) * scale);
    const ticks = [];
    for (let k = Math.ceil(lo / step); k <= Math.floor(hi / step); k++) ticks.push(k * step);
    return ticks;
  }

  // Extra points near 0 resolve sharply curved densities with long right tails.
  function points(fn, lo, hi, anchors = []) {
    const xs = new Set([lo, hi, ...anchors.filter(x => x >= lo && x <= hi)]);
    for (let i = 1; i < 160; i++) {
      const weight = i / 160;
      xs.add(lo + (hi - lo) * weight);
      if (lo <= 0 && hi >= 0) {
        if (hi > 0) xs.add(hi * weight ** 4);
        if (lo < 0) xs.add(lo * weight ** 4);
      }
    }
    return [...xs].sort((a, b) => a - b).map(x => [x, fn(x)]);
  }

  function shadedArea(values, g) {
    const polygon = [[values[0][0], 0], ...values, [values.at(-1)[0], 0]]
      .map(([x, y]) => g.X(x).toFixed(2) + ',' + g.Y(y).toFixed(2)).join(' ');
    return '<polygon points="' + polygon + '" fill="' + RED + '" opacity=".3"/>';
  }

  function valuePlot(model, config, selected, shadeFrom, shadeTo, panelZoomed) {
    const [lo, hi] = config.x;
    if (model.discrete) {
      const values = Array.from({ length: Math.floor(hi) - Math.ceil(lo) + 1 }, (_, i) => {
        const x = Math.ceil(lo) + i;
        return [x, model.pmf(x)];
      });
      const top = 1.12 * Math.max(...values.map(([, p]) => p));
      return graph('Wahrscheinlichkeitsfunktion', { ...config, y: [0, top], ylab: 'P(X = x)' },
        g => values.filter(([, p]) => p > 0).map(([x, p]) =>
          g.rect(x - .32, x + .32, 0, p, selected(x) ? RED : BLUE)).join(''));
    }
    const a = Math.max(lo, model.lower);
    const b = Math.min(hi, model.upper);
    const peak = model.singular ? quantile(model, .06) : model.peak;
    const top = model.density(peak) * 1.12;
    const density = x => Math.min(model.density(x), top * 2);
    const curve = points(density, a, b, [peak, shadeFrom, shadeTo]);
    return graph(model.singular || panelZoomed ? 'Dichtefunktion (Ausschnitt)' : 'Dichtefunktion',
      { ...config, y: [0, top], ylab: 'f(x)' }, g => {
        const from = Math.max(a, shadeFrom);
        const to = Math.min(b, shadeTo);
        const area = from < to ? shadedArea(points(density, from, to, [peak]), g) : '';
        return area + g.path(curve, BLUE) +
          (lo < a ? g.line(lo, 0, a, 0, BLUE) : '') +
          (hi > b ? g.line(b, 0, hi, 0, BLUE) : '');
      });
  }

  function cdfPlot(model, config, quantileMode, a, b, q, p) {
    const [lo, hi] = config.x;
    const { cdf } = model;
    return graph('Verteilungsfunktion', { ...config, y: [0, 1], ylab: 'F(x) = P(X ≤ x)', yt: [0, .25, .5, .75, 1] }, g => {
      let plot;
      if (model.discrete) {
        const first = Math.ceil(lo);
        const segments = [g.line(lo, cdf(lo), first, cdf(lo), BLUE)];
        for (let k = first; k <= hi; k++) {
          const y = cdf(k);
          const old = cdf(k - 1);
          segments.push(g.line(k, y, Math.min(hi, k + 1), y, BLUE));
          if (y - old > tolerance) {
            segments.push('<circle cx="' + g.X(k) + '" cy="' + g.Y(old) + '" r="2" fill="white" stroke="' + BLUE + '"/>',
              g.dot(k, y, BLUE, 2.5));
          }
        }
        plot = segments.join('');
      } else {
        plot = g.path(points(cdf, lo, hi, [model.lower, model.upper, model.peak, ...(quantileMode ? [q] : [a, b])]), BLUE);
      }
      if (quantileMode) return plot + g.line(lo, p, q, p, RED, '5 3') +
        g.line(q, 0, q, cdf(q), RED, '5 3') + g.dot(q, cdf(q), RED, 4);
      return plot + [...new Set([a, b])].map(x => g.line(lo, cdf(x), x, cdf(x), RED, '5 3') +
        g.line(x, 0, x, cdf(x), RED, '5 3') + g.dot(x, cdf(x), RED, 4)).join('');
    });
  }

  stations.push({
    id: 'verteilungen',
    short: 'Verteilungen',
    title: 'Wahrscheinlichkeitsfunktion, Dichte und Verteilungsfunktion',
    lecture: 'VL 04–06, 09–13',
    question: 'Wie liest du Intervallwahrscheinlichkeiten und Quantile bei diskreten und stetigen Verteilungen ab?',
    defaults: {
      law: 'binomial', mode: 'interval', a: 3, b: 7, level: .9, n: 12, binomialP: .5, bernoulliP: .5,
      discreteLo: 1, discreteHi: 6, population: 20, marked: 5, draws: 8, poissonRate: 4, geometricP: .25,
      uniformLo: 1, uniformHi: 5, exponentialRate: 1, paretoMin: 1, paretoShape: .5,
      mu: 0, sigma: 1, tDf: 5, chiDf: 5, fDf1: 5, fDf2: 8
    },
    fields(s) {
      const family = families[s.law];
      return [
        select('law', 'Verteilung', Object.entries(families).map(([key, info]) => [key, info.name])),
        select('mode', 'Aufgabe', [['interval', 'Intervallwahrscheinlichkeit'], ['quantile', 'Quantil']]),
        ...family.fields(s),
        ...(s.mode === 'quantile'
          ? [range('level', 'Quantilniveau p₀', .01, .99, .01, S.pct)]
          : [range('a', 'Untere Grenze a', ...family.limits), range('b', 'Obere Grenze b', ...family.limits)])
      ];
    },
    init: () => ({}),
    change(key, s) {
      if (key === 'law') [s.a, s.b] = families[s.law].interval;
      if (key === 'discreteLo') s.discreteHi = Math.max(s.discreteHi, s.discreteLo);
      if (key === 'discreteHi') s.discreteLo = Math.min(s.discreteLo, s.discreteHi);
      if (key === 'uniformLo') s.uniformHi = Math.max(s.uniformHi, s.uniformLo + .25);
      if (key === 'uniformHi') s.uniformLo = Math.min(s.uniformLo, s.uniformHi - .25);
      if (key === 'population') {
        s.marked = Math.min(s.marked, s.population);
        s.draws = Math.min(s.draws, s.population);
      }
      if (key === 'marked' || key === 'draws') s.population = Math.max(s.population, s.marked, s.draws);
    },
    render(s) {
      const family = families[s.law];
      const model = family.model(s);
      const { a, b, level } = s;
      const quantileMode = s.mode === 'quantile';
      const q = quantileMode ? quantile(model, level) : null;
      const [lo, hi] = graphRange(model, quantileMode ? [q] : [a, b]);
      const config = { x: [lo, hi], xlab: 'x', xt: axisTicks(lo, hi, model.discrete), columns: 2 };
      const zoomLimit = !model.discrete && Number.isFinite(model.lower) && !Number.isFinite(model.upper)
        ? quantile(model, .55) : Infinity;
      const localWidth = zoomLimit - model.lower;
      const panelZoomed = hi - lo > 12 * localWidth;
      const localLo = panelZoomed ? Math.max(lo, model.lower - .08 * localWidth) : lo;
      const localHi = panelZoomed ? zoomLimit + .08 * localWidth : hi;
      const valueConfig = panelZoomed
        ? { ...config, x: [localLo, localHi], xt: axisTicks(localLo, localHi, false) }
        : config;
      const selected = x => quantileMode ? x <= q : x > a && x <= b;
      const distribution = valuePlot(model, valueConfig, selected, quantileMode ? lo : a, quantileMode ? q : b, panelZoomed);
      const cumulative = cdfPlot(model, config, quantileMode, a, b, q, level);
      const values = quantileMode
        ? metrics(metric('p₀-Quantil q', S.fmt(Math.abs(q) < .00005 ? 0 : q, 4)), metric('F(q)', S.pct(model.cdf(q), 2)),
            ...(model.discrete ? [metric('F(q − 1)', S.pct(model.cdf(q - 1), 2))] : []))
        : metrics(metric('P(a &lt; X ≤ b)', S.pct(Math.max(0, model.cdf(b) - model.cdf(a)), 2)),
            metric('F(a)', S.pct(model.cdf(a), 2)), metric('F(b)', S.pct(model.cdf(b), 2)));
      const note = quantileMode
        ? (model.discrete
            ? 'Das p₀-Quantil q ist der kleinste Wert mit F(q) ≥ p₀. Es gilt F(q − 1) &lt; p₀ ≤ F(q). Markiert sind alle Werte bis einschließlich q.'
            : 'Das p₀-Quantil q erfüllt F(q) = p₀. Die Fläche links von q entspricht p₀.')
        : (a > b
            ? 'Das Intervall ist leer, da a > b gilt. Seine Wahrscheinlichkeit ist 0.'
            : 'Es gilt P(a &lt; X ≤ b) = F(b) − F(a). ' +
              (model.discrete
                ? 'Addiere die Einzelwahrscheinlichkeiten für ganzzahlige Werte mit a &lt; x ≤ b.'
                : 'Die Fläche unter der Dichte zwischen a und b entspricht der Intervallwahrscheinlichkeit.'));
      return values + plots(distribution, cumulative) +
        legend([['Verteilung', BLUE], [quantileMode ? 'Quantil und Niveau p₀' : 'Intervall und Grenzen', RED]]) +
        reading(note + (model.singular ? ' Die Dichte steigt für x → 0 von rechts unbegrenzt an. Die Grafik zeigt einen Ausschnitt.' : '') +
          (panelZoomed ? ' Die Dichtegrafik zeigt einen engeren x-Bereich als die Verteilungsfunktion.' : '') +
          (s.law === 'pareto' && s.paretoShape <= 1 ? ' Für den gewählten Formparameter hat X keinen endlichen Erwartungswert.' : '') +
          (family.note ? ' ' + family.note : ''));
    },
    quiz: 'Sei a &lt; b. Für welches Intervall liefert F(b) − F(a) die Wahrscheinlichkeit? Wie ändert sich das Ergebnis, wenn auch der Wert a zum Intervall zählt?',
    answer: 'F(b) − F(a) = P(a &lt; X ≤ b). F(b) erfasst alle Werte bis einschließlich b. Durch Abziehen von F(a) entfallen alle Werte bis einschließlich a. Wird a einbezogen, erhöht sich die Wahrscheinlichkeit um P(X = a). Bei einer diskreten Verteilung entspricht das der Sprunghöhe von F an der Stelle a. Bei einer stetigen Verteilung ist P(X = a) = 0.'
  });
})();
