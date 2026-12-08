'use strict';
(() => {
  const experiments = {
    coin:{label:'Faire Münze',mu:.5,draw:()=>Number(Math.random()<.5),bounds:[0,1],unit:'Kopfanteil'},
    die:{label:'Fairer Würfel',mu:3.5,draw:()=>1+Math.floor(Math.random()*6),bounds:[1,6],unit:'Mittlere Augenzahl'}
  };
  const nPaths=250;
  function extendPaths(s,d){
    const model=experiments[s.model];
    if(!d.paths) d.paths=Array.from({length:nPaths},()=>({sum:0,means:[]}));
    for(const p of d.paths){
      for(let j=p.means.length;j<s.n;j++){
        p.sum+=model.draw();
        p.means.push(p.sum/(j+1));
      }
    }
  }
  stations.push({
    id:'grosse-zahlen',short:'Gesetz der großen Zahlen',title:'Gesetz der großen Zahlen',lecture:'VL 08',
    question:'Wie oft liegt der laufende Mittelwert noch weit vom Erwartungswert entfernt?',
    defaults:{model:'die',n:100,eps:.25},
    fields:s=>[select('model','Zufallsexperiment',Object.entries(experiments).map(([v,m])=>[v,m.label])),range('n','Beobachtungen je Folge',2,800),range('eps','Toleranz ε',.05,s.model==='coin'?.45:1,.05)],
    init:s=>{const d={};extendPaths(s,d);return d;},
    change:(key,s,d)=>{if(key==='model'){d.paths=null;s.eps=s.model==='coin'?.1:.25;}extendPaths(s,d);},
    actions:(s,d)=>[button('Neue Folgen ziehen',()=>{d.paths=null;extendPaths(s,d);},true)],
    render(s,d){
      const m=experiments[s.model], [lo,hi]=m.bounds;
      const outside=k=>d.paths.filter(p=>Math.abs(p.means[k]-m.mu)>s.eps+1e-12).length;
      const atEnd=outside(s.n-1),indices=[];
      for(let i=0;i<s.n;i+=Math.max(1,Math.floor(s.n/220)))indices.push(i);
      if(indices.at(-1)!==s.n-1)indices.push(s.n-1);
      const xt=[1,...[.25,.5,.75,1].map(q=>Math.round(s.n*q))].filter((v,i,a)=>v>=1&&a.indexOf(v)===i);
      const p1=graph('Laufende Mittelwerte aller '+nPaths+' Folgen',{x:[1,s.n],y:[lo,hi],xlab:'Beobachtungen je Folge',ylab:m.unit,columns:2,xt},g=>
        g.rect(1,s.n,m.mu-s.eps,m.mu+s.eps,BLUE,.10)+'<g stroke-opacity=".14">'+d.paths.slice(1).map(p=>g.path(indices.map(i=>[i+1,p.means[i]]),'#53677f',.75)).join('')+'</g>'+
        g.path(indices.map(i=>[i+1,d.paths[0].means[i]]),BLUE,2)+g.line(1,m.mu,s.n,m.mu,RED,'5 3'));
      const p2=graph('Abweichungen über alle 250 Folgen',{x:[1,s.n],y:[0,1],xt,yt:[0,.25,.5,.75,1],yfmt:v=>S.pct(v,0),xlab:'Beobachtungen',ylab:'Anteil außerhalb der Toleranz',columns:2},g=>
        g.path(indices.map(i=>[i+1,outside(i)/nPaths]))+g.dot(s.n,atEnd/nPaths));
      return metrics(metric('Erwartungswert μ',S.fmt(m.mu)),metric('Mittelwert der blauen Folge',S.fmt(d.paths[0].means[s.n-1],3)),metric('Außerhalb der Toleranz bei n = '+s.n,atEnd+' von '+nPaths))+
        plots(p1,p2)+legend([['Ausgewählte Folge',BLUE],['Erwartungswert μ',RED,true]])+
        reading('Das helle Band reicht von '+S.fmt(m.mu-s.eps)+' bis '+S.fmt(m.mu+s.eps)+'. Bei n = '+s.n+' liegen '+S.pct(atEnd/nPaths)+' der simulierten Mittelwerte außerhalb. Mit dem Regler für n kannst du dieselben Folgen weiterverfolgen.');
    },
    quiz:'Muss die blaue Linie mit jeder neuen Beobachtung näher an μ rücken?',
    answer:'Nein. Ein einzelner Wurf kann den laufenden Mittelwert wieder weiter von μ entfernen. Das schwache Gesetz der großen Zahlen besagt hier, dass für jedes feste ε > 0 die Wahrscheinlichkeit P(|X̄ₙ − μ| > ε) mit wachsendem n gegen null geht. Die rechte Grafik schätzt diese Wahrscheinlichkeit für jedes n aus denselben 250 Folgen.'
  });
  const models={
    skew:{label:'Exponentialverteilt (λ = 0,75)',mu:1/.75,sd:1/.75,axisMax:8,draw:()=>-Math.log1p(-Math.random())/.75,density:x=>.75*Math.exp(-.75*x)},
    flat:{label:'Gleichverteilt auf [0, 4]',mu:2,sd:4/Math.sqrt(12),axisMax:4,draw:()=>4*Math.random(),density:()=>.25},
    twin:{label:'Zweigipflig',mu:2,sd:Math.sqrt(7/6),axisMax:4,draw:()=>(Math.random()<.5?0:2)+Math.random()+Math.random(),density:x=>.5*Math.max(0,1-Math.min(Math.abs(x-1),Math.abs(x-3)))}
  };
  function addMeans(s,d,count){
    const model=models[s.model];
    for(let i=0;i<count;i++){
      const values=S.sample(s.n,model.draw);
      d.latest=values;d.means.push(S.mean(values));
    }
  }
  stations.push({
    id:'grenzwertsatz',short:'Zentraler Grenzwertsatz',title:'Zentraler Grenzwertsatz',lecture:'VL 08',
    question:'Wie verändert sich die Verteilung der Mittelwerte, wenn du mehr Beobachtungen pro Stichprobe ziehst?',
    defaults:{model:'skew',n:5,scale:'raw'},
    fields:s=>[select('model','Ausgangsverteilung',Object.entries(models).map(([v,m])=>[v,m.label])),range('n','Stichprobenumfang n',1,150),
      select('scale','Darstellung der Mittelwerte',[['raw','Originalskala'],['standard','Standardisiert']])],
    init:s=>{const d={means:[],latest:[]};addMeans(s,d,400);return d;},
    change:(key,s,d)=>{if(key==='scale')return; const count=Math.max(1,d.means.length);d.means=[];addMeans(s,d,count);},
    actions:(s,d)=>[button('1 Stichprobe ziehen',()=>addMeans(s,d,1),true),button('+ 500 Stichproben',()=>addMeans(s,d,500)),button('Mit 1 Stichprobe beginnen',()=>{d.means=[];addMeans(s,d,1);})],
    render(s,d){
      const m=models[s.model],se=m.sd/Math.sqrt(s.n),z=s.scale==='standard';
      const average=S.mean(d.latest),transform=x=>z?(x-m.mu)/se:x;
      const a=Math.max(m.axisMax,Math.ceil(Math.max(...d.latest)));
      const f=curve(m.density,0,a,300),maxY=Math.max(...f.map(p=>p[1]))*1.1;
      const parent=graph('1 · Verteilung der Einzelwerte',{x:[0,a],y:[0,maxY],yt:[0,maxY/2],yfmt:x=>S.fmt(x,3),xlab:'Einzelwert',ylab:'Dichte',columns:3},g=>g.path(f));
      const bins=histogram(d.latest,0,a,20),maxCount=Math.max(...bins.map(v=>Math.round(v.y*s.n*a/20)),1);
      const sample=graph('2 · Zuletzt gezogene Stichprobe',{x:[0,a],y:[0,maxCount],yt:[...new Set([0,Math.round(maxCount/2),maxCount])],xlab:'Einzelwert',ylab:'Anzahl Beobachtungen',columns:3},g=>
        bins.map(v=>g.rect(v.a,v.b,0,Math.round(v.y*s.n*a/20),BLACK,.72)).join('')+g.line(average,0,average,maxCount,BLUE,'5 3',2));
      const values=d.means.map(transform);
      let lo=z?-4:0,hi=z?4:a;
      for(const v of values){lo=Math.min(lo,v);hi=Math.max(hi,v);}
      const binCount=z?24:Math.max(16,Math.ceil(a/(.36*se)));
      const means=histFigure('3 · Mittelwerte aller Stichproben',values,lo,hi,{k:binCount,columns:3,overlay:x=>z?S.phi(x):S.phi((x-m.mu)/se)/se,xlab:z?'Standardisierter Mittelwert':'Stichprobenmittelwert'});
      return metrics(metric('Beobachtungen je Stichprobe',S.fmt(s.n)),metric('Gezogene Stichproben',S.fmt(d.means.length)),metric('Letzter Mittelwert',S.fmt(average,3)),metric('Theoretischer Standardfehler',S.fmt(se,3)))+
        plots(parent,sample,means)+legend([['Letzter Mittelwert (Grafik 2)',BLUE,true],['Normalapproximation (Grafik 3)',RED]])+
        reading('Jede Stichprobe liefert genau einen Wert für das letzte Histogramm. '+(z?'Standardisiert wird jeder Mittelwert mit (X̄ − μ) / (σ / √n). Die rote Kurve zeigt die Standardnormaldichte.':'Die rote Normaldichte hat den Erwartungswert μ = '+S.fmt(m.mu,3)+' und die Standardabweichung σ / √n = '+S.fmt(se,3)+'.'));
    },
    quiz:'Was verändert sich, wenn du mehr Stichproben ziehst? Was verändert sich, wenn du n erhöhst?',
    answer:'Bei festem n bleibt die theoretische Verteilung des Stichprobenmittels gleich. Mehr unabhängige Stichproben bilden diese Verteilung im Histogramm genauer ab. Erhöhst du n, sinkt der Standardfehler des Mittelwerts auf σ / √n. Für die hier unabhängig und identisch verteilten Beobachtungen mit endlicher positiver Varianz konvergiert die Verteilung von (X̄ − μ) / (σ / √n) gegen die Standardnormalverteilung.'
  });
})();
