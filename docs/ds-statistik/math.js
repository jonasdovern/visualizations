'use strict';
const S = (() => {
  const sum = a => a.reduce((x,y) => x+y,0);
  const mean = a => sum(a)/a.length;
  const variance = a => { const m=mean(a); return sum(a.map(x=>(x-m)**2))/(a.length-1); };
  const sd = a => Math.sqrt(variance(a));
  const normal = () => Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(2*Math.PI*Math.random());
  const phi = x => Math.exp(-x*x/2)/Math.sqrt(2*Math.PI);
  function cdf(x) {
    if (x===0) return .5;
    const t=1/(1+.2316419*Math.abs(x));
    const tail=phi(x)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
    return x>0?1-tail:tail;
  }
  function inv(p) {
    let a=-10,b=10;
    for(let i=0;i<55;i++){const m=(a+b)/2; if(cdf(m)<p)a=m;else b=m;}
    return (a+b)/2;
  }
  const sample=(n,draw)=>Array.from({length:n},draw);
  const formats = new Map();
  function fmt(x,d=2) {
    if(!formats.has(d))formats.set(d,new Intl.NumberFormat('de-DE',{maximumFractionDigits:d}));
    return formats.get(d).format(x);
  }
  const pct=(x,d=1)=>fmt(100*x,d)+' %';
  return {sum,mean,variance,sd,normal,phi,cdf,inv,sample,fmt,pct};
})();
const BLUE='#04316A', RED='#C50F3C', BLACK='#000000';
const stations=[];
const range=(key,label,min,max,step=1,format=null)=>({key,label,min,max,step,format,type:'range'});
const select=(key,label,options)=>({key,label,options,type:'select'});
const button=(label,run,primary=false)=>({label,run,primary});
const metric=(label,value)=>'<div class="metric">'+label+'<b>'+value+'</b></div>';
const metrics=(...m)=>'<div class="metrics">'+m.join('')+'</div>';
const plots=(...p)=>'<div class="plots">'+p.join('')+'</div>';
const reading=t=>'<p class="reading">'+t+'</p>';
const legend=items=>'<div class="legend">'+items.map(([name,color,dash])=>'<span><i class="swatch" style="border-color:'+color+';border-top-style:'+(dash?'dashed':'solid')+'"></i>'+name+'</span>').join('')+'</div>';
const figure=(title,body)=>'<figure class="plot"><figcaption>'+title+'</figcaption>'+body+'</figure>';
