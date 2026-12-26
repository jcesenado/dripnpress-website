// Product drawings from the Phase 1 design studio.
export function createProductRenderer(ctx){
let product,view,color,products;
function shade(hex,amount){const rgb=hex.slice(1).match(/../g).map(n=>Math.max(0,Math.min(255,parseInt(n,16)+amount)));return 'rgb('+rgb.join(',')+')';}
function path(d){return new Path2D(d);}
function fillShape(shape,fill,shadow=true){ctx.save();ctx.fillStyle=fill;if(shadow){ctx.shadowColor='#00000022';ctx.shadowBlur=24;ctx.shadowOffsetY=15;}ctx.fill(shape);ctx.restore();ctx.strokeStyle=shade(color,-27);ctx.lineWidth=1.8;ctx.stroke(shape);}
function material(x,w){const g=ctx.createLinearGradient(x,0,x+w,0);g.addColorStop(0,shade(color,-19));g.addColorStop(.17,color);g.addColorStop(.48,shade(color,7));g.addColorStop(.85,color);g.addColorStop(1,shade(color,-26));return g;}
function ground(y,w=300){ctx.save();ctx.translate(500,y);ctx.scale(1,.16);const g=ctx.createRadialGradient(0,0,0,0,0,w);g.addColorStop(0,'#00000022');g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,w,0,Math.PI*2);ctx.fill();ctx.restore();}
function line(d,stroke,width=2){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(path(d));}
function drawShirt(){
 ground(915,270);
 const neck=view==='back'?'M385 130 Q500 173 615 130':'M385 130 Q500 243 615 130';
 const shape=path(neck+' L680 155 L850 310 L748 416 L680 352 L680 860 Q500 885 320 860 L320 352 L252 416 L150 310 L320 155 Z');
 fillShape(shape,material(180,640));
 line(view==='back'?'M385 133 Q500 190 615 133':'M385 133 Q500 265 615 133',shade(color,-35),12);
 line(view==='back'?'M388 128 Q500 171 612 128':'M388 128 Q500 241 612 128',shade(color,12),6);
 line('M161 308 L254 402 M746 402 L839 308 M330 843 Q500 866 670 843',shade(color,-29),2);
 line('M327 187 Q351 220 338 270 M675 189 Q650 223 662 273 M336 380 Q352 491 339 596 M665 380 Q650 489 663 596',shade(color,-14),2);
 line('M326 200 L330 314 M675 200 L670 314',shade(color,13),4);
}
function drawMug(){
 ground(790,300);
 ctx.save();ctx.strokeStyle=shade(color,-35);ctx.lineWidth=56;ctx.lineCap='round';ctx.shadowBlur=12;ctx.shadowColor='#1112';ctx.stroke(path('M674 367 C875 305 871 636 675 613'));ctx.restore();
 line('M674 367 C875 305 871 636 675 613',material(670,150),43);
 const body=path('M268 297 Q475 251 682 297 L672 685 Q474 780 279 685 Z');fillShape(body,material(268,414));
 ctx.fillStyle=shade(color,-12);ctx.beginPath();ctx.ellipse(475,296,207,47,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle=shade(color,-26);ctx.lineWidth=2;ctx.stroke();
 ctx.fillStyle=shade(color,-48);ctx.beginPath();ctx.ellipse(475,293,187,32,0,0,Math.PI*2);ctx.fill();
 const inside=ctx.createLinearGradient(0,266,0,324);inside.addColorStop(0,shade(color,-67));inside.addColorStop(1,shade(color,-19));ctx.fillStyle=inside;ctx.fill();
 line('M282 683 Q475 762 669 683',shade(color,-25),3);
 line('M295 352 L304 649',shade(color,24),7);
}
function drawTote(){
 ground(902,265);
 ctx.save();ctx.strokeStyle=shade(color,-40);ctx.lineWidth=37;ctx.lineCap='round';ctx.stroke(path('M364 368 L364 226 C364 82 636 82 636 226 L636 368'));ctx.restore();
 line('M364 368 L364 226 C364 82 636 82 636 226 L636 368',shade(color,-4),30);
 line('M364 368 L364 226 C364 82 636 82 636 226 L636 368',shade(color,10),2);
 const body=path('M264 339 Q500 362 736 339 L712 855 Q500 888 288 855 Z');fillShape(body,material(264,472));
 line('M281 357 Q500 377 719 357 L697 840 Q500 864 303 840 Z',shade(color,-36),2);
 line('M364 349 L364 416 M636 349 L636 416',shade(color,-26),32);
 line('M354 353 L354 414 M374 353 L374 414 M626 353 L626 414 M646 353 L646 414',shade(color,-49),1);
 ctx.save();ctx.globalAlpha=.09;ctx.strokeStyle=shade(color,-70);ctx.lineWidth=.65;for(let y=380;y<845;y+=7){ctx.beginPath();ctx.moveTo(305,y);ctx.lineTo(695,y);ctx.stroke();}ctx.restore();
}

function rectProduct(x,y,w,h){ground(y+h+45,w*.55);fillShape(path('M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'Z'),material(x,w));}
function drawGarment(){const p=products[product];if(['tee','polo','jersey'].includes(p.style))drawShirt();else{ground(915,270);fillShape(path('M385 130 Q500 243 615 130 L680 155 L780 300 L835 685 L735 705 L680 352 L680 860 Q500 885 320 860 L320 352 L265 705 L165 685 L220 300 L320 155 Z'),material(180,640));line('M385 133 Q500 255 615 133',shade(color,-28),10);}
 if(p.style==='hoodie'){fillShape(path('M355 190 C300 25 700 25 645 190 Q500 130 355 190'),material(350,300),false);if(view==='front')line('M462 200L453 360 M538 200L547 360',shade(color,-65),5);}
 if(view==='front'&&['shirt','polo','jacket'].includes(p.style)){if(p.style==='jacket')line('M500 215L500 860',shade(color,-70),4);else{fillShape(path('M385 130L500 210L440 290L360 150Z'),material(360,140),false);fillShape(path('M615 130L500 210L560 290L640 150Z'),material(500,140),false);ctx.fillStyle=shade(color,-80);for(let y=265;y<(p.style==='polo'?430:840);y+=85){ctx.beginPath();ctx.arc(505,y,4,0,Math.PI*2);ctx.fill();}}}}
function drawProduct2D(){const p=products[product];if(p.type==='garment')drawGarment();else if(p.type==='mug'){ctx.save();if(view==='back'){ctx.translate(1000,0);ctx.scale(-1,1);}drawMug();ctx.restore();}else if(p.type==='tote')drawTote();else if(p.type==='pants'){ground(925,250);fillShape(path('M290 150H710L720 310L680 870H540L500 400L460 870H320L280 310Z'),material(280,440));line('M300 200H700 M500 205V400 M310 255L400 330 M690 255L600 330',shade(color,-45),3);}else if(p.type==='bottle'){ground(925,220);fillShape(path('M355 850V345Q355 290 420 260L440 210V155H560V210L580 260Q645 290 645 345V850Q500 890 355 850Z'),material(355,290));ctx.fillStyle='#383c36';ctx.fillRect(430,115,140,85);line('M440 145H560 M440 175H560', '#666c60',3);}else if(p.type==='lanyard'){rectProduct(420,160,160,620);ctx.strokeStyle='#a9aca5';ctx.lineWidth=17;ctx.beginPath();ctx.ellipse(500,823,45,60,0,0,Math.PI*2);ctx.stroke();line('M430 175H570 M430 765H570',shade(color,-40),3);}else if(p.type==='brochure'){rectProduct(170,260,660,440);line('M390 260V700 M610 260V700',shade(color,-40),2);}else if(p.type==='book'){rectProduct(270,150,460,640);line('M285 150V790',shade(color,-40),6);line('M285 800H740V165','#b5b7ae',4);}else if(p.type==='calendar'){rectProduct(220,260,560,420);ctx.strokeStyle='#747c6e';ctx.lineWidth=10;for(let x=260;x<760;x+=60){ctx.beginPath();ctx.ellipse(x,265,12,29,0,0,Math.PI*2);ctx.stroke();}}else if(p.type==='paper'){if(p.id==='card')rectProduct(180,340,640,380);else rectProduct(270,150,460,640);}else if(p.type==='banner'){rectProduct(320,130,360,650);ctx.fillStyle='#a8aca2';ctx.fillRect(300,790,400,40);}else if(p.type==='flag'){line('M230 150V880','#929c88',15);rectProduct(250,200,580,350);ctx.fillStyle='#767f6d';ctx.fillRect(175,880,110,25);}}

return (item,side,tint)=>{product=item.id;view=side;color=tint;products={[item.id]:item};drawProduct2D();};
}
