'use strict';
(() => {
  const population = 100000;
  const dotCount = 2000;
  const ratio = population / dotCount;
  const percent = value => S.pct(value / 100);

  function populationGrid(cells) {
    // Preserve the total population and the infection margin when rounding to dots.
    const infected = Math.round((cells.tp + cells.fn) / ratio);
    const truePos = Math.round(cells.tp / ratio);
    const falsePos = Math.round(cells.fp / ratio);
    const positive = truePos + falsePos;
    const groups = [
      { size: positive, infected: truePos },
      { size: dotCount - positive, infected: infected - truePos }
    ];
    const columns = window.innerWidth <= 600 ? 40 : 64;
    const gap = 9, pad = 4;
    let top = pad;
    const layers = groups.map((group, index) => {
      const rows = Math.ceil(group.size / columns);
      const dots = Array.from({length:group.size}, (_, i) => {
        const x = pad + (i % columns + .5) * gap;
        const y = top + (Math.floor(i / columns) + .5) * gap;
        return '<circle cx="'+x+'" cy="'+y+'" r="2.85" fill="'+(i < group.infected ? RED : BLUE)+'"/>';
      }).join('');
      const frame = index === 0 && group.size ? '<rect x="'+pad+'" y="'+top+'" width="'+
        Math.min(columns,group.size)*gap+'" height="'+rows*gap+'" fill="none" stroke="black" stroke-width="1.8"/>' : '';
      top += rows * gap + gap;
      return '<g data-test="'+(index===0?'positiv':'negativ')+'">'+dots+frame+'</g>';
    });
    const grid = '<svg viewBox="0 0 '+(columns*gap+2*pad)+' '+(top-gap+pad)+'" role="img" aria-label="Punktpopulation. Infizierte sind rot, Nichtinfizierte blau. Der Rahmen umfasst alle positiv Getesteten.">'+layers.join('')+'</svg>';
    return figure('Population nach Infektionsstatus und Testergebnis', grid+
      '<div class="population-key"><span><i class="infected"></i>Infiziert</span><span><i class="uninfected"></i>Nicht infiziert</span><span><i class="positive"></i>Test positiv</span></div>'+
      '<p class="hint">Ein Punkt entspricht 50 Personen. Für die Grafik werden die Gruppengrößen auf ganze Punkte gerundet.</p>');
  }

  stations.push({
    id:'bayes', short:'Satz von Bayes', title:'Bedingte Wahrscheinlichkeit und Satz von Bayes', lecture:'VL 02',
    question:'Wie wahrscheinlich ist eine Infektion nach einem positiven Test?',
    defaults:{prevalence:1,sensitivity:95,specificity:95,direction:'reverse'},
    fields:()=>[
      range('prevalence','Grundrate P(B)',.1,50,.1,percent),
      range('sensitivity','Sensitivität P(A | B)',50,100,1,percent),
      range('specificity','Spezifität P(Aᶜ | Bᶜ)',50,100,1,percent),
      select('direction','Bedingung',[['reverse','Positiver Test (A)'],['forward','Infektion (B)']])
    ],
    init:()=>({}),
    render(s){
      const infected = Math.round(population*s.prevalence/100), noninfected = population-infected;
      const tp = Math.round(infected*s.sensitivity/100), fn = infected-tp;
      const tn = Math.round(noninfected*s.specificity/100), fp = noninfected-tn;
      const positive = tp+fp, reverse = s.direction==='reverse';
      const denominator = reverse?positive:infected, fraction = reverse?'P(B | A)':'P(A | B)';
      const cell = (value,highlight='',heading='td')=>'<'+heading+' class="'+highlight+'">'+S.fmt(value)+'</'+heading+'>';
      const condition = 'in-condition';
      const table = '<table class="matrix population-table"><thead><tr><th>Test</th><th>Infiziert</th><th>Nicht infiziert</th><th>Gesamt</th></tr></thead><tbody>'+
        '<tr><th scope="row">Positiv</th>'+cell(tp,'joint')+cell(fp,reverse?condition:'')+cell(positive,reverse?condition:'')+'</tr>'+
        '<tr><th scope="row">Negativ</th>'+cell(fn,reverse?'':condition)+cell(tn)+cell(fn+tn)+'</tr>'+
        '<tr><th scope="row">Gesamt</th>'+cell(infected,reverse?'':condition)+cell(noninfected)+cell(population)+'</tr></tbody></table>';
      return metrics(metric(fraction,S.pct(tp/denominator,2)),metric('Infiziert und positiv getestet',S.fmt(tp)),metric(reverse?'Positiv Getestete':'Infizierte',S.fmt(denominator)))+
        plots(populationGrid({tp,fn,fp,tn}),figure('Erwartete Häufigkeiten unter 100.000 Personen',table))+
        reading('A steht für einen positiven Test, B für eine Infektion. '+(reverse?
          'Wie viele der eingerahmten Punkte sind rot? Unter allen positiv Getesteten beträgt der Anteil der Infizierten ':
          'Wie viele der roten Punkte liegen im Rahmen? Unter allen Infizierten beträgt der Anteil der positiv Getesteten ')+
          fraction+' = '+S.fmt(tp)+' / '+S.fmt(denominator)+(Number.isInteger(10000*tp/denominator)?' = ':' ≈ ')+S.pct(tp/denominator,2)+'.');
    },
    quiz:'Die Grundrate der Infektion sinkt. Sensitivität und Spezifität bleiben konstant. Wie ändert sich der Anteil Infizierter unter den positiv Getesteten?',
    answer:'Bei einer Spezifität unter 100 % sinkt P(B | A). In der Population gibt es anteilig weniger Infizierte, die richtig positiv testen können, und mehr Nichtinfizierte, die falsch positiv testen können. Bei 100 % Spezifität sind alle positiv Getesteten infiziert. Solange positive Tests vorkommen, bleibt P(B | A) dann bei 100 %.'
  });
})();
