'use strict';
// Graphs are sized for the actual panel width so axis labels stay readable on phones.
function graph(title,config,draw) {
  const panel=document.querySelector('.results');
  const available=panel?panel.clientWidth-2*parseFloat(getComputedStyle(panel).paddingLeft):600;
  const columns=window.innerWidth>750?Math.min(config.columns||1,Math.max(1,Math.floor((available+22)/312))):1;
  const w=Math.max(210,Math.round((available-(columns-1)*22)/columns)),h=Math.min(300,Math.max(185,w/2));
  const l=48,r=w-14,t=24,b=h-39;
  const [xmin,xmax]=config.x,[ymin,ymax]=config.y;
  const X=x=>l+(x-xmin)/(xmax-xmin)*(r-l),Y=y=>b-(y-ymin)/(ymax-ymin)*(b-t);
  const parts=[], ticks=(a,z,n)=>Array.from({length:n+1},(_,i)=>a+(z-a)*i/n);
  const line=(x1,y1,x2,y2,c=BLACK,dash='',width=1.6)=>'<line x1="'+X(x1)+'" y1="'+Y(y1)+'" x2="'+X(x2)+'" y2="'+Y(y2)+'" stroke="'+c+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/>';
  const path=(points,c=BLACK,width=2,dash='')=>'<polyline points="'+points.map(([x,y])=>X(x).toFixed(2)+','+Y(y).toFixed(2)).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>';
  const rect=(a,z,lower,upper,c,opacity=1)=>'<rect x="'+X(a)+'" y="'+Y(upper)+'" width="'+Math.max(0,X(z)-X(a))+'" height="'+Math.max(0,Y(lower)-Y(upper))+'" fill="'+c+'" opacity="'+opacity+'"/>';
  const dot=(x,y,c=BLACK,size=3)=>'<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="'+size+'" fill="'+c+'"/>';
  const clip='clip-'+(++graph.serial);
  parts.push('<svg role="img" aria-label="'+title+'" viewBox="0 0 '+w+' '+h+'" style="font:12px Arial,sans-serif;fill:black"><defs><clipPath id="'+clip+'"><rect x="'+(l-1)+'" y="'+(t-2)+'" width="'+(r-l+3)+'" height="'+(b-t+4)+'"/></clipPath></defs><g clip-path="url(#'+clip+')">'+draw({X,Y,line,path,rect,dot,l,r,t,b})+'</g>');
  parts.push('<path d="M'+l+' '+t+' V'+b+' H'+r+'" fill="none" stroke="black"/>');
  const axisFormat=span=>value=>S.fmt(value,Math.max(0,Math.min(7,1-Math.floor(Math.log10(span/4)))));
  for(const x of config.xt||ticks(xmin,xmax,4))parts.push('<path d="M'+X(x)+' '+b+'v4" stroke="black"/><text x="'+X(x)+'" y="'+(b+17)+'" text-anchor="'+(X(x)>r-8?'end':'middle')+'">'+(config.xfmt||axisFormat(xmax-xmin))(x)+'</text>');
  for(const y of config.yt||ticks(ymin,ymax,3))parts.push('<path d="M'+l+' '+Y(y)+'h-4" stroke="black"/><text x="'+(l-7)+'" y="'+(Y(y)+4)+'" text-anchor="end">'+(config.yfmt||axisFormat(ymax-ymin))(y)+'</text>');
  parts.push('<text x="'+(w-10)+'" y="'+(h-2)+'" text-anchor="end">'+config.xlab+'</text><text x="'+l+'" y="14">'+config.ylab+'</text></svg>');
  return figure(title,parts.join(''));
}
graph.serial=0;
function curve(fn,lo,hi,n=160){return Array.from({length:n+1},(_,i)=>{const x=lo+(hi-lo)*i/n;return [x,fn(x)];});}
function histogram(values,lo,hi,k=24){
  const step=(hi-lo)/k,counts=Array(k).fill(0);
  for(const x of values)if(x>=lo&&x<=hi) counts[Math.min(k-1,Math.floor((x-lo)/step))]++;
  return counts.map((count,i)=>({a:lo+i*step,b:lo+(i+1)*step,y:count/(Math.max(1,values.length)*step)}));
}
function histFigure(title,values,lo,hi,{overlay=null,xlab='Wert',columns=1,k=24,ref=null}={}){
  const bins=histogram(values,lo,hi,k),theory=overlay?curve(overlay,lo,hi):[];
  const top=Math.max(.001,...bins.map(v=>v.y),...theory.map(p=>p[1]))*1.08;
  return graph(title,{x:[lo,hi],y:[0,top],xlab,ylab:'Dichte',columns},g=>bins.map(v=>g.rect(v.a,v.b,0,v.y,overlay?BLUE:BLACK,.76)).join('')+(overlay?g.path(theory,RED,2.4):'')+(ref===null?'':g.line(ref,0,ref,top,RED,'5 3')));
}
