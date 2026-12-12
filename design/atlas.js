// 低分辨率画布保持整数坐标。山体、建筑与草地只在尺寸或世界变化时重绘。
(function () {
  "use strict";
  const H = 108, horizon = 69;
  const { sin, cos, floor, round, max, min, abs, PI } = Math;
  const palettes = {
    // 天顶、云层、地平线、背山、前山、林地、水面
    all: ["#151e52", "#7065bb", "#ffad7b", "#a16e9c", "#514684", "#232c5a", "#514781"],
    tale: ["#191247", "#8b52bd", "#ffaec5", "#9058a6", "#543786", "#27245e", "#593c8c"],
    beach: ["#123664", "#1b94b3", "#ffde9a", "#4ca0aa", "#236f8e", "#133556", "#1b96a5"],
    lostcity: ["#3e244c", "#d56563", "#ffcf72", "#ce734c", "#8c4349", "#402443", "#8a4562"],
    eighties: ["#171044", "#753994", "#ff7aac", "#9b488c", "#4c2b75", "#221447", "#5b327f"],
    dino: ["#15355b", "#329096", "#f5eb8a", "#519483", "#26656f", "#132f46", "#217576"],
    modern: ["#0f1b50", "#455bb4", "#fd9c9f", "#755a9e", "#37377a", "#1a1b4d", "#404a9b"],
    steam: ["#211e4b", "#975477", "#ffab5a", "#925267", "#593455", "#29223e", "#693d67"],
    mausoleum: ["#0d1c39", "#166087", "#51f9de", "#197c95", "#13516a", "#0c223f", "#126880"],
    renai: ["#33234d", "#c47496", "#ffde9f", "#c77a87", "#86446b", "#382448", "#a36478"],
    unknown: ["#1d2945", "#537299", "#b8deba", "#627e91", "#42577e", "#152942", "#415b7f"],
    egypt: ["#35223d", "#dd7951", "#ffdf87", "#edaa56", "#9a4a3e", "#582746", "#df9158"],
    pirate: ["#112949", "#337594", "#fdb89c", "#5e7899", "#2d4d75", "#171f3c", "#205891"],
    west: ["#421834", "#cd4442", "#ffb938", "#ed6c41", "#973035", "#411c37", "#9f4145"],
    kungfu: ["#2b2843", "#609576", "#fff2b3", "#8fb180", "#346756", "#192e36", "#447463"],
    future: ["#141043", "#5728c4", "#58ecff", "#7466bb", "#333791", "#10184a", "#1e53ad"],
    dark: ["#090d27", "#493369", "#f27b89", "#774473", "#43264c", "#16132e", "#442a63"],
    ice: ["#123e75", "#41aecb", "#edffff", "#b0e2ff", "#4f91cc", "#193569", "#53b5d4"],
    sky: ["#313875", "#6693ed", "#ffdce5", "#be9bd9", "#7659a6", "#292859", "#8586de"]
  };
  const worlds = {
    "全部世界":"all", "神秘埃及":"egypt", "海盗港湾":"pirate", "狂野西部":"west",
    "功夫世界":"kungfu", "未来世界":"future", "黑暗时代":"dark", "巨浪沙滩":"beach",
    "冰河世界":"ice", "天空之城":"sky", "失落之城":"lostcity", "摇滚年代":"eighties",
    "恐龙危机":"dino", "摩登世界":"modern", "蒸汽时代":"steam", "复兴时代":"renai",
    "童话世界":"tale", "地宫无尽":"mausoleum", "地宫世界":"mausoleum"
  };
  const biome = name => Object.prototype.hasOwnProperty.call(worlds, name) ? worlds[name] : "unknown";
  function selection(names) {
    if (!Array.isArray(names)) return [biome(names)];
    if (!names.length) return ["all"];
    const wanted = new Set(names.map(biome));
    // 点击顺序不改变同一组世界的构图。
    return Object.keys(palettes).filter(key => wanted.has(key));
  }
  function randomSequence() {
    let seed = 472;
    return () => (seed = seed * 16807 % 2147483647) / 2147483647;
  }
  function canvas(w) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = H;
    return c;
  }
  function brush(c) {
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    function rect(x, y, width, height, color) {
      ctx.fillStyle = color;
      ctx.fillRect(round(x), round(y), round(width), round(height));
    }
    function disk(x, y, r, color) {
      for (let dy=-r; dy<=r; dy++) {
        const dx = floor(Math.sqrt(r*r - dy*dy));
        rect(x-dx, y+dy, 2*dx+1, 1, color);
      }
    }
    function line(x, y, X, Y, color, size=1) {
      const steps = max(1, Math.ceil(max(abs(X-x), abs(Y-y))));
      for (let i=0; i<=steps; i++) rect(x+(X-x)*i/steps, y+(Y-y)*i/steps, size, size, color);
    }
    return {ctx, rect, line, disk};
  }

  function paintSky(b, w, cx, p, rand, kind) {
    const {rect, ctx, disk} = b;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, p[0]); sky.addColorStop(.52, p[1]); sky.addColorStop(1, p[2]);
    rect(0,0,w,H,sky);
    const glow = ctx.createRadialGradient(cx,48,10,cx,48,98);
    glow.addColorStop(0,p[2]+"c8"); glow.addColorStop(1,p[2]+"00");
    rect(cx-100,0,200,horizon,glow);
    for (let i=0; i<w*.39; i++) {
      rect(rand()*w, rand()*40, 1, 1, rand()<.35 ? "#fff6deaa" : "#ffeaff50");
    }
    const moon = kind==="mausoleum" ? "#bafffa" : "#fff5b2";
    disk(cx,40,26,moon+"0f");
    disk(cx,40,21,moon+"21");
    disk(cx,40,17,moon);
    disk(cx-1,38,14,"#fffee8a1");
    for(let i=0;i<19;i++) rect(cx-11+rand()*21,34+rand()*13,1+rand()*3,1,moon+"90");
    // 云的上沿和底部倒光。
    function cloud(x, y, len) {
      const h = round(1 + len/10);
      for (let i=0; i<len; i+=2) {
        const u = i/len;
        const high = round((.7 + .18*sin(i*.39)+rand()*.16)*sin(PI*u)*h);
        rect(x+i,y-high,2,high,p[1]+"b8");
        rect(x+i,y-high,2,1,high>2 ? "#ffd5d172" : "#fecaa1aa");
      }
      rect(x-6,y,len+11,1,"#ffe7ce80");
      rect(x+len*.1,y+2,len*.4,1,"#ffc49a8c");
    }
    for(let i=0;i<w/44;i++){
      const x=rand()*w, len=22+round(rand()*54);
      if(x<cx+15 && x+len>cx-22) continue;
      cloud(x, 13+rand()*35, len);
    }
    cloud(cx-77, 38, 56); cloud(cx+9, 48, 62);
    for(let i=0;i<30;i++) rect(cx-80+rand()*160,43+rand()*15,3+rand()*24,1,"#ffdbba67");
  }

  function paintTerrain(b, w, cx, p, rand) {
    const {ctx, rect} = b;
    // 山脊、迎光的岩面、低处的树林。
    for(let layer=0;layer<3;layer++){
      let jitter=0;
      for(let x=0;x<w;x++){
        const u=x-cx, a=abs(u), z=layer*7;
        jitter=jitter*.84+rand()*1.7-.85;
        const y=round(53+z-min(a*.18,16)+5*cos(u/19+z)+2*sin(u/6+z)+jitter);
        const tone=p[layer+3];
        rect(x,y,1,horizon-y,tone);
        if(layer<2 && sin(u/14+z)*u<0){
          const lit = layer===0 ? "#ffbc9c77" : "#dfa2e534";
          rect(x,y,1,round(1+rand()*4+2*sin(u/7)),lit);
        }
        if(layer===2 && a>28) rect(x,y-rand()*5,1,5,tone);
      }
    }
    const water=ctx.createLinearGradient(0,horizon,0,H);
    water.addColorStop(0,p[1]); water.addColorStop(.6,p[6]); water.addColorStop(1,p[5]);
    rect(0,horizon,w,H-horizon,water);
    for(let i=0;i<w;i++) {
      const x=rand()*w, y=horizon+rand()*38;
      rect(x,y,2+rand()*10,1,rand()>.6?"#ffeaff2c":p[5]+"55");
    }
    for (let y=horizon; y<H; y++) {
      const depth=y-horizon;
      const size=12+rand()*24+depth*.9;
      rect(cx-size*.5,y,size,1,p[2]+"84");
      rect(cx-size*.24+rand()*4,y,size*.38,1,rand()>.5?"#fff5b6cf":"#ffb997a0");
    }
  }

  function pine(b, x, foot, h, tone, tip) {
    const {rect} = b;
    rect(x-1,foot-h+3,2,h-3,tone);
    for(let y=0;y<h-3;y++){
      const f=y/h, branch=.56+.44*((y%max(3,floor(h*.18)))/max(2,floor(h*.18)-1));
      const r=floor(h*.34*f*branch);
      rect(x-r,foot-h+y,r*2+1,1,tone);
      if(tip && r>1 && y%3!==0) rect(x-r,foot-h+y,1,1,tip);
    }
  }

  function tower(b,x,y,h,roof,wall,flag=true) {
    const {rect}=b;
    rect(x-5,y-h,11,h,wall);
    rect(x-5,y-h,3,h,"#ffc79d66");
    for(let i=0;i<15;i++) {
      const r=floor(i/2);
      rect(x-r,y-h-14+i,2*r+1,1,roof);
      rect(x-r,y-h-14+i,1,1,"#d29bff");
    }
    rect(x-6,y-h,13,1,"#ffc59d");
    rect(x,y-h-19,1,7,roof);
    if(flag)rect(x+1,y-h-19,6,3,"#ff8d65");
    for(let j=4;j<h-2;j+=7) rect(x-2,y-h+j,2,3,"#ffe698");
  }

  // 长颈龙背对山影，受光边从头颈延伸到背部。
  function sauropod(b,x,y,dark) {
    const {rect}=b, rim="#ace19a", hide="#236866";
    for(let i=0;i<19;i++) {
      const u=i/18;
      rect(x+8+i,y-20+5*sin(u*PI)-5*u,1,round(8-6*u),hide);
    }
    for(const a of [-11,-5,5,11]) {
      rect(x+a,y-16,4,16,dark);rect(x+a-1,y-2,5,2,dark);
      if(a===-11||a===5)rect(x+a,y-14,3,12,hide);
    }
    for(let i=-14;i<=14;i++) {
      const h=round(10*Math.sqrt(1-i*i/210));
      rect(x+i+2,y-18-h,1,h*2+1,dark);
      rect(x+i+2,y-18-h,1,h+3,hide);
      rect(x+i+2,y-18-h,1,1,rim);
    }
    for(let i=0;i<28;i++) {
      const u=i/27, a=x-18+round(9*u*u), w=5+round(u*5);
      rect(a,y-46+i,w,1,dark);rect(a,y-46+i,w-2,1,hide);rect(a,y-46+i,1,1,rim);
    }
    rect(x-22,y-50,9,8,dark);rect(x-25,y-47,8,6,dark);
    rect(x-22,y-50,9,6,hide);rect(x-25,y-47,7,4,hide);
    rect(x-21,y-51,7,1,rim);rect(x-25,y-47,4,1,rim);
    rect(x-24,y-45,1,1,dark);rect(x-19,y-48,2,2,"#ffdc8c");
    for(let i=0;i<4;i++)rect(x-7+i*5,y-24+i%2*3,3,2,"#64ac7d");
  }

  function extraLandmark(b,x,y,kind,p) {
    const {rect,line,disk}=b, {round,abs}=Math, dark=p[5], shade=p[4], light=p[2];
    if(kind==="egypt") {
      // 金顶的迎光面和背光面，右侧独立一根方尖碑。
      for(let i=0;i<=33;i++) {
        const r=round(i*.6), a=x-6-r, h=y-33+i;
        rect(a,h,2*r+1,1,i<6?light:shade);
        rect(a,h,r+1,1,i<6?"#fff4ad":p[3]);
        rect(a,h,1,1,light);
        if(i>7 && i%4===0)rect(a,h,r,1,dark+"38");
      }
      rect(x-9,y-9,7,10,dark);rect(x-10,y-10,9,2,light);
      rect(x+13,y-6,12,7,dark);rect(x+15,y-42,8,37,dark);
      rect(x+15,y-42,3,36,p[3]);rect(x+14,y-7,10,2,light);
      for(let i=0;i<6;i++)rect(x+18-round(i*.6),y-48+i,2+2*round(i*.6),1,i<3?"#fff8bf":light);
      for(let i=0;i<4;i++) {
        rect(x+19,y-38+i*7,2,4,light);rect(x+18,y-37+i*7,4,1,light);
      }
    } else if(kind==="pirate") {
      // 双桅帆船。绳索先于帆布，舷窗嵌在深色船身。
      rect(x-5,y-54,2,42,dark);rect(x+11,y-38,2,27,dark);
      line(x-24,y-14,x-5,y-46,dark);line(x+12,y-37,x+24,y-13,dark);
      for(const [dx,h,w] of [[-5,45,9],[-5,31,12],[11,34,6]]) {
        const a=x+dx;
        rect(a-w-1,y-h,2*w+3,2,dark);
        for(let j=0;j<11;j++) {
          const u=round(2*j*(10-j)/25);
          rect(a-w+u,y-h+2+j,2*w,1,dx<0?"#ffedbc":light);
          rect(a-w+u,y-h+2+j,3,1,dx<0?"#e9946d":p[3]);
        }
      }
      line(x+13,y-11,x+25,y-17,dark,2);
      rect(x-24,y-17,9,6,dark);rect(x-23,y-16,6,2,light);
      for(let i=0;i<=12;i++)rect(x-24+round(i*.6),y-12+i,46-round(i*1.3),1,i===0||i===6?p[3]:dark);
      for(let i=0;i<6;i++)rect(x-17+i*6,y-9,3,2,"#ffcf78");
    } else if(kind==="west") {
      for(const [dx,w,h] of [[-17,8,25],[-6,11,41],[13,7,31]]) {
        const a=x+dx;
        for(let j=0;j<=h;j++) {
          const r=round(w*(j<4 ? .57 : .42+.58*(j/h)**4));
          rect(a-r,y-h+j,2*r+1,1,shade);
          rect(a-r,y-h+j,r,1,j%10<2?light:p[3]);
          if(j===0)rect(a-r,y-h,2*r+1,1,light);
        }
      }
      for(const [dx,h] of [[-18,17],[18,24]]) {
        const a=x+dx;
        rect(a-2,y-h,5,h+1,dark);rect(a-1,y-h-1,3,2,dark);
        rect(a-2,y-h,1,h,"#77ba79");
        for(const s of [-1,1]) {
          const u=y-h+6+s*2;
          line(a+s*5,u,a+s*5,u+4,dark,3);line(a+s*5,u+4,a-1,u+4,dark,3);
        }
      }
    } else if(kind==="kungfu") {
      // 三重飞檐、朱漆廊柱和金色塔刹。
      rect(x,y-56,1,10,dark);disk(x,y-53,2,light);
      for(let i=0;i<3;i++) {
        const r=9+3*i, h=y-42+i*15;
        rect(x-r,h,2*r+1,13,dark);
        for(let a=-r+1;a<r;a+=3) {
          rect(x+a,h+2,1,11,"#d34142");rect(x+a+1,h+4,2,5,light);
        }
        for(let j=-r-6;j<=r+6;j++) {
          const rise=round(8*(1-abs(j)/(r+6))**2+Math.max(0,abs(j)-r-2)*.65);
          rect(x+j,h-rise,1,rise+3,dark);rect(x+j,h-rise,1,1,light);
        }
        rect(x-r-3,h+2,2*r+7,1,"#ef6250");
      }
    } else if(kind==="future") {
      // 充能基座，飞碟在上方浮动。
      rect(x-23,y-4,47,5,dark);rect(x-16,y-8,33,4,shade);
      rect(x-12,y-10,25,2,light);rect(x-8,y-9,17,1,"#e6ffff");
      for(const s of [-1,1]) {
        const a=x+19*s;
        rect(a-2,y-23,5,20,dark);rect(a-1,y-26,3,12,light);
        rect(a,y-25,1,9,"#edffff");rect(a-3,y-12,7,6,dark);
      }
      for(let i=-16;i<=16;i+=4)rect(x+i,y-3,2,1,light);
    } else if(kind==="dark") {
      // 哥特式尖窗、月光下的雉堞。
      for(const [dx,h] of [[-17,30],[16,24],[0,39]]) {
        const a=x+dx;
        rect(a-6,y-h,13,h+1,dark);rect(a-6,y-h,2,h,shade);
        for(let i=0;i<17;i++) {
          const r=round(i*.47);
          rect(a-r,y-h-16+i,2*r+1,1,dark);rect(a-r,y-h-16+i,1,1,p[3]);
        }
        for(const s of [-3,2])rect(a+s,y-h+4,2,6,"#ff9253");
      }
      rect(x-21,y-17,43,18,dark);
      for(let j=-20;j<=20;j+=5)rect(x+j,y-20,3,4,dark);
      disk(x,y-22,6,shade);disk(x,y-22,4,light);
      rect(x,y-26,1,9,dark);rect(x-4,y-22,9,1,dark);
      disk(x,y-8,5,shade);rect(x-5,y-8,11,9,shade);rect(x,y-13,1,14,dark);
    } else if(kind==="ice") {
      for(const [dx,h,w] of [[-15,34,11],[12,43,14],[-3,53,16],[17,21,9],[-19,16,7]]) {
        for(let i=0;i<=h;i++) {
          const r=round(i*w/h), a=x+dx-r, v=y-h+i;
          rect(a,v,2*r+1,1,i<h*.25?light:shade);
          rect(a,v,r+1,1,i<h*.35?"#f1ffff":p[3]);
          rect(a,v,1,1,"#ceffff");
          if(i<h*.5)rect(a+round(r*1.45),v,1,1,light);
        }
      }
      rect(x-26,y-2,53,3,p[3]);rect(x-20,y-2,29,1,"#ecffff");
    } else if(kind==="sky") {
      for(const [dx,h,r] of [[-17,10,8],[15,13,11],[-4,9,9]]) {
        disk(x+dx,y-h,r,p[3]);disk(x+dx,y-h-2,r-1,"#fff4da");
        rect(x+dx-r,y-h,2*r+1,r,p[3]);
      }
      rect(x-25,y-9,50,4,light);rect(x-20,y-5,24,2,"#fff4da");
    }
  }

  function extraAtmosphere(b,x,y,kind,t,p) {
    const {rect,line,disk}=b, {sin,cos,round,abs}=Math, dark=p[5], light=p[2];
    if(kind==="egypt") {
      const r=round(2+2*sin(t*2));
      rect(x+19-r,y-48,2*r+1,1,"#ffeca1");rect(x+19,y-48-r,1,2*r+1,"#fffad5");
      for(let i=0;i<7;i++) {
        const u=(i*.39+t*.17)%1;
        rect(x-26+u*46,y-2-i*1.5+sin(7*u+i),5,1,"#ffdb9d99");
      }
    } else if(kind==="pirate") {
      for(let i=0;i<15;i++) {
        const h=y-54+round(sin(i*.35-t*3));
        rect(x-3+i,h,1,i>11?5:6,dark);
        if(i>=4 && i<9)rect(x-3+i,h+1,1,3,"#ffefd3");
        if(i===5 || i===7)rect(x-3+i,h+2,1,1,dark);
        if(i===6)rect(x-3+i,h+4,1,1,"#ffefd3");
      }
      for(let i=-2;i<=2;i++)rect(x+i*10-3+2*sin(t*2+i),y-1+cos(t*2+i),7,1,"#cdf7ff");
    } else if(kind==="west") {
      const u=(t*.13)%1, a=x-21+42*u, h=y-4-3*abs(sin(u*13));
      for(let i=0;i<6;i++) {
        const v=u*11+i*Math.PI/3;
        line(a,h,a+4*cos(v),h+4*sin(v),light);
        line(a+4*cos(v),h+4*sin(v),a+4*cos(v+1),h+4*sin(v+1),p[3]);
      }
    } else if(kind==="kungfu") {
      for(const s of [-1,1]) {
        const a=x+19*s, u=a+round(1.5*sin(t*2+s*.4));
        line(a,y-10,u,y-8,dark);
        rect(u-2,y-8,5,5,"#ef4244");rect(u-1,y-8,3,5,"#ffae52");
        rect(u,y-7,1,3,"#fff3a7");rect(u,y-3,1,3,"#f34532");
      }
    } else if(kind==="future") {
      const h=y-37+round(2*sin(t*1.6));
      for(let i=0;i<4;i++) {
        const u=(t*.65+i*.25)%1, r=round(4+u*6);
        rect(x-r,h+6+u*(y-17-h),2*r+1,2,light+"88");
      }
      disk(x,h-2,10,dark);disk(x,h-2,8,light);rect(x-6,h-7,3,4,"#edffff");
      for(let i=-4;i<=5;i++) {
        const r=19-round(i*i*.45);
        rect(x-r,h+i,2*r+1,1,i===-4?light:i<0?p[3]:dark);
      }
      for(let i=-2;i<=2;i++)rect(x+i*7-1,h+1,3,2,sin(t*4+i)>.2?"#fff9b8":light);
    } else if(kind==="dark") {
      for(let i=0;i<3;i++) {
        const a=x+round(19*sin(t*.63+i*2)), h=y-47+round(7*cos(t*.9+i*2));
        const wing=round(2*sin(t*8+i));
        for(const s of [-1,1]) {
          line(a,h,a+s*3,h-wing,dark);line(a+s*3,h-wing,a+s*5,h-wing+1,dark);
        }
        rect(a-1,h,3,2,dark);
      }
    } else if(kind==="ice") {
      for(let i=0;i<21;i++) {
        const u=(i*.39+t*(.11+i%4*.023))%1;
        const a=x-22+(i*17)%45+3*sin(i+u*5);
        rect(a,y-58+u*56,1+i%2,1+i%2,"#efffffce");
      }
    } else if(kind==="sky") {
      const a=x+round(3*sin(t*.6)), h=y-41+round(2*cos(t*1.2));
      for(const s of [-1,1])line(a+s*7,h+10,a+s*4,h+19,dark);
      rect(a-5,h+18,11,6,dark);rect(a-5,h+18,11,2,"#ffbf64");
      rect(a-3,h+21,6,2,p[3]);
      for(let i=-13;i<=14;i++) {
        const r=round(Math.sqrt(196-i*i));
        rect(a-r,h+i,2*r+1,1,"#ce405f");
        rect(a-round(r*.86),h+i,round(r*1.5)+1,1,"#ff7956");
        for(const s of [-1,1])rect(a+round(s*r*.5)-round(r*.12),h+i,1+round(r*.24),1,"#fff0ae");
      }
      rect(a-4,h+14,9,2,dark);
    }
  }

  function landmark(b,x,y,kind,p,rand) {
    const {rect,disk}=b, dark=p[5], shade=p[4], warm="#ffd486";
    if (kind==="tale") {
      tower(b,x-15,y,19,dark,shade);
      tower(b,x+14,y,26,dark,shade);
      tower(b,x+1,y,39,dark,"#55397b",false);
      rect(x-13,y-14,26,14,dark);
      tower(b,x+6,y,14,shade,dark);
      rect(x-9,y-10,6,9,shade); rect(x-8,y-12,4,3,shade);
      rect(x-7,y-9,2,7,warm);
    } else if(kind==="renai") {
      // 砖红色穹顶、鎏金灯亭和两侧的拱廊。
      rect(x-24,y-18,49,19,dark);rect(x-25,y-19,51,2,shade);
      rect(x-16,y-28,33,12,dark);
      for(let j=1;j<=16;j++) {
        const r=round(Math.sqrt(256-(16-j)**2));
        rect(x-r,y-44+j,2*r+1,1,"#aa4148");
        rect(x-r,y-44+j,r,1,"#dc6845");
        for(const s of [-1,1])rect(x+round(s*r*.65),y-44+j,1,1,s<0?warm:"#732d3d");
      }
      rect(x-3,y-49,7,6,dark);rect(x-1,y-48,3,4,warm);
      rect(x-4,y-50,9,2,shade);rect(x,y-54,1,4,warm);
      rect(x-18,y-28,37,2,warm);rect(x-17,y-25,35,2,shade);
      for(let i=-21;i<=21;i+=6) {
        rect(x+i-2,y-13,5,12,shade);rect(x+i-1,y-15,3,12,warm);
        if(abs(i)<16)rect(x+i-1,y-22,3,4,"#ea9261");
      }
    } else if(kind==="eighties") {
      const pink="#ff85cb", ice="#8ce7ff";
      rect(x-25,y-7,51,8,dark);rect(x-25,y-8,51,2,pink);
      rect(x-20,y-35,41,4,dark);rect(x-20,y-35,41,1,ice);
      rect(x-12,y-22,25,14,pink);rect(x-11,y-21,23,12,dark);
      rect(x-11,y-10,23,1,ice);
      for(const s of [-1,1]) {
        const a=x+s*19;
        rect(a-6,y-33,13,28,dark);rect(a-6,y-33,13,1,pink);
        for(const h of [14,26]) {
          disk(a,y-h,5,shade);disk(a,y-h,4,"#130f36");
          disk(a,y-h,2,h===14?pink:ice);
        }
      }
    } else if(kind==="modern") {
      for(const [dx,h] of [[-25,23],[16,29],[-17,38],[7,34]]) {
        rect(x+dx,y-h,10,h+1,dark);rect(x+dx,y-h,2,h,shade);
        rect(x+dx+3,y-h-3,5,3,dark);
        for(let j=3;j<h-2;j+=4) for(let k=3;k<=7;k+=4) {
          if(rand()>.23)rect(x+dx+k,y-h+j,2,2,rand()>.3?"#8ce7ff":"#ffc2ac");
        }
      }
      rect(x,y-55,1,13,dark);rect(x-3,y-46,7,9,shade);rect(x-5,y-42,11,6,dark);
      rect(x-7,y-39,15,40,dark);rect(x-7,y-39,2,39,"#746cb5");
      for(let j=0;j<8;j++)rect(x-4,y-36+j*4,9,1,"#89c8ff94");
    } else if(kind==="lostcity") {
      for(let i=0;i<8;i++){
        const r=26-i*3;
        rect(x-r,y-i*4-4,2*r+1,5,dark);
        rect(x-r,y-i*4-4,r-4,4,shade);
        rect(x-r,y-i*4-4,r-4,1,"#ee965d");
        rect(x-3,y-i*4-4,7,1,warm);
      }
      rect(x-5,y-42,11,10,dark);rect(x-7,y-44,15,3,dark);rect(x-1,y-39,3,6,warm);
      rect(x-7,y-44,15,1,warm);rect(x-4,y-46,9,2,shade);rect(x-2,y-48,5,2,warm);
      for(const dx of [-12,12]) {
        rect(x+dx-1,y-27,3,5,dark); rect(x+dx-2,y-28,5,1,warm);
      }
    } else if(kind==="mausoleum") {
      // 青石门的内外轮廓错开一层，门口嵌着不等高的晶簇。
      for(let i=0;i<6;i++) {
        const r=5+i*2;
        rect(x-r,y-43+i*3,r*2+1,44-i*3,shade);
        rect(x-r,y-43+i*3,r*2+1,1,"#50c0c0");
      }
      for(let inset=0;inset<2;inset++)for(let i=0;i<5;i++) {
        const r=3+i*2-inset;
        rect(x-r,y-36+i*2+inset,r*2+1,36-i*2-inset,inset?dark:"#69ecd6");
      }
      for(let i=0;i<4;i++)rect(x-13-i*2,y-11+i*3,27+4*i,2,shade);
      for(const [dx,h] of [[-18,27],[18,35],[-23,16],[23,21]]) {
        const a=x+dx;
        for(let i=0;i<h;i++) {
          const r=min(3,floor(i/2));
          rect(a-r,y-h+i,2*r+1,1,"#127b8f");rect(a-r,y-h+i,r+1,1,"#46cebe");
          if(i<h-6)rect(a-r,y-h+i,1,1,"#befff0");
        }
      }
    } else if(kind==="beach") {
      for(const [dx,h] of [[-9,32],[9,45]]) {
        const a=x+dx;
        for(let j=0;j<=h;j++){
          const u=a+sin(j/h*PI)*dx*.53;
          rect(u-1,y-h+j,4,1,dark);
          if(j%5<4)rect(u-1,y-h+j,1,1,"#b47555");
        }
        for(const span of [-17,-12,-6,5,12,17])for(let i=0;i<=17;i++) {
          const u=i/17, v=a+round(span*u);
          const top=y-h+round((10-abs(span)*.5)*u-(abs(span)===12?10:5)*sin(PI*u));
          rect(v,top,1,i<15?4:2,dark);
          if(i<13)rect(v,top,1,1,"#73c583");
        }
        rect(a-2,y-h+2,3,3,"#cb7548");rect(a+2,y-h+1,3,3,"#fabc62");
      }
    } else if(kind==="dino") {
      sauropod(b,x,y,dark);
    } else if(kind==="steam") {
      for(const [dx,h] of [[-12,42],[12,35]]) {
        rect(x+dx-3,y-h,7,h,dark);rect(x+dx-3,y-h,2,h,"#b05c51");
        rect(x+dx-4,y-h-1,9,3,dark);rect(x+dx-3,y-h+5,7,3,"#f4a264");
      }
      rect(x-24,y-23,49,24,dark);
      for(let i=0;i<3;i++)for(let j=0;j<16;j++) {
        const h=round(j*.45);
        rect(x-24+i*16+j,y-24-h,1,h+2,shade);
        rect(x-24+i*16+j,y-24-h,1,1,"#ed9857");
      }
      for(let i=0;i<3;i++)rect(x-21+5*i,y-18,3,8,warm);
      disk(x+7,y-15,10,"#241b35"); disk(x+7,y-15,8,"#e89256"); disk(x+7,y-15,6,dark);
    } else if(kind==="unknown") {
      // 未标注世界的路口。
      rect(x-3,y-38,7,39,dark);rect(x-2,y-30,2,28,shade);
      rect(x-16,y-43,33,25,dark);rect(x-14,y-41,29,21,"#a97562");
      rect(x-13,y-40,27,19,"#603d55");rect(x-19,y-45,39,3,dark);
      rect(x-16,y-47,33,2,"#b96e59");rect(x-12,y-49,25,2,warm);
      rect(x-4,y-38,9,3,warm);rect(x-6,y-36,3,4,warm);rect(x+3,y-36,3,6,warm);
      rect(x,y-32,4,3,warm);rect(x-2,y-30,4,3,warm);rect(x-2,y-25,4,3,warm);
      rect(x+3,y-16,15,2,dark);rect(x+16,y-14,1,3,dark);
    } else if(kind==="all") {
      // 山坡上的风车小屋。
      for(let i=0;i<30;i++)rect(x-5-floor(i/7),y-30+i,11+2*floor(i/7),1,"#593751");
      rect(x-5,y-30,6,27,"#ffbf80"); rect(x-6,y-28,2,26,"#d77957");
      for(let i=0;i<10;i++)rect(x-i,y-40+i,i*2+1,2,"#ae424f");
      rect(x-4,y-18,3,5,"#5a354c"); rect(x-3,y-17,1,3,"#fff3a2");
      rect(x-26,y-11,23,12,"#643451");
      rect(x-25,y-16,4,6,dark);
      rect(x-23,y-20,4,3,"#ffbcbe94");rect(x-27,y-26,6,5,"#fecef0a8");
      for(let i=0;i<7;i++)rect(x-22-i,y-17+i,14+2*i,1,i%2?"#dc594e":"#ff8858");
      rect(x-28,y-10,26,2,dark);
      for(let i=0;i<3;i++)rect(x-23+6*i,y-7,3,5,warm);
    } else extraLandmark(b,x,y,kind,p);
  }

  function meadow(b,w,cx,ground,rand,sites) {
    const {rect}=b;
    const many=sites.length>1, first=cx+6, last=cx-(many ? 28 : 71);
    const p=palettes[sites[sites.length-1].kind];
    for(let i=0;i<13;i++){
      const x=first+46+rand()*100;
      pine(b,x,ground-1,16+rand()*28,p[5]);
    }
    drawSites(b,sites,ground);
    for(let x=0;x<w;x++) {
      if(x>last && x<first)continue;
      const d = x<first ? last-x : x-first;
      const y = many ? ground-2 : ground + (x<first ? -3+6*cos(x/20) : 0) + (d>40?3*sin(d/16):0);
      rect(x,y,1,H-y,"#101c31");
      rect(x,y,1,2+rand()*3,"#375564");
      rect(x,y,1,1+rand()*2,"#73955f");
      if(rand()>.4)rect(x,y-rand()*3,1,3,rand()>.4?"#92b85b":"#537956");
      if(d<7)rect(x,y+6,1,2+d,"#2d384b");
      if(rand()>.92)rect(x,y+8+rand()*12,4,2,"#1d3046");
      if(rand()>.87 && d>26 && !sites.some(site=>site.scale<.65 && abs(x-site.x)<28*site.scale)) {
        const h=3+rand()*4;
        rect(x,y-h,1,h,"#76aa70");rect(x-1,y-h-1,3,2,rand()>.4?"#ffae55":"#ff8398");
        rect(x,y-h-2,1,2,"#fff99a");
      }
    }
    if(!many && w>260){
      for(let i=0;i<16;i++){
        const x=cx-80-rand()*112;
        pine(b,x,ground+1,20+rand()*35,"#121d38","#2d4257");
      }
    }
    for(let i=0;i<5;i++){
      const x=w-i*6;
      if(!many && x>sites[0].x+23)pine(b,x,ground+7,65-rand()*31,"#101b33","#233457");
    }
  }

  // 只在地标和水面附近补几帧像素，沿用主场景时钟和暂停状态。
  function atmosphere(b,kind,x,y,t,p) {
    const {rect,line}=b;
    if(kind==="tale") {
      for(let i=0;i<8;i++) {
        const v=y-57+round(sin(t*4-i*.72)*i/6);
        rect(x+2+i,v,1,i<6?4:3,"#ff6a80"); rect(x+2+i,v,1,1,"#ffd190");
      }
      for(let i=0;i<3;i++)if(sin(t*1.8-i*1.5)>.42) {
        rect(x-2,y-36+i*7,4,5,"#ffbb9344"); rect(x-1,y-35+i*7,2,3,"#fffcc3");
      }
    } else if(kind==="eighties") {
      const top=y-51+round(2*sin(t*2.2));
      rect(x-5,top+1,7,3,"#ff85cb");rect(x+2,top,6,3,"#ff85cb");
      for(const dx of [-5,6]) {
        const h=top+(dx<0?12:10);
        rect(x+dx,top+1,2,h-top,"#ff85cb");rect(x+dx-4,h,6,4,"#ffb5ef");
        rect(x+dx-5,h+1,6,3,"#ff85cb");
      }
      for(let i=0;i<8;i++) {
        const h=round(4+2*sin(3*t-i*.9)+sin(5*t+i*1.4));
        rect(x-11+i*3,y-11-h,2,h,i%2?"#ff85cb":"#8ce7ff");
      }
    } else if(kind==="modern") {
      const level=round(3.5+3.5*sin(t*.65));
      rect(x-4,y-36+level*4,9,1,"#ffe7a2");
      rect(x-1,y-56,3,3,"#ff8a9844"); rect(x,y-55,1,1,sin(t*3)>.3?"#ffe9b9":"#ff7676");
    } else if(kind==="mausoleum") {
      const h=y-52+round(1.5*sin(t*1.8));
      for(let i=-4;i<=4;i++) {
        const r=round((4-abs(i))*.7);
        rect(x-r,h+i,2*r+1,1,"#48dfce"); rect(x-r,h+i,r+1,1,"#d0fffb");
      }
      for(let i=0;i<5;i++) {
        const v=(t*.25+i*.2)%1, a=x-7+i*3+round(sin(t+i));
        rect(a,y-10-v*16,1,2,"#9bfff499");
      }
      rect(x-3,y-12+round(sin(t*1.8)),7,1,"#a6fff3");
    } else if(kind==="lostcity") {
      for(const dx of [-12,12]) {
        const a=x+dx, h=round(4+sin(7*t+dx));
        rect(a-2,y-31,5,3,"#ff844f"); rect(a-1,y-28-h,3,h,"#ffd072");
        rect(a+sin(t*6+dx),y-29-h,1,3,"#fff9af");
      }
    } else if(kind==="steam") {
      for(let i=0;i<4;i++) {
        const age=(t*.26+i*.25)%1, s=round(2+age*5);
        const a=x-13-round(age*12+sin(age*9)), h=y-44-round(age*14);
        rect(a,h,s,s-1,age<.4?"#ffe1cf94":age<.75?"#ffe1cf55":"#ffe1cf24");
      }
      for(let i=0;i<8;i++) {
        const a=t*.42+i*PI/4, dx=cos(a), dy=sin(a);
        rect(x+6+dx*9,y-16+dy*9,3,3,"#e89256");
        if(i%2===0)line(x+6,y-16,x+6+dx*6,y-16+dy*6,"#f5bc70",2);
      }
      rect(x+5,y-17,4,4,"#ffc277");rect(x+6,y-16,2,2,p[5]);
    } else if(kind==="unknown") {
      const a=x+16+round(sin(t*2)), h=y-10;
      rect(a-3,h-2,7,2,p[5]);rect(a-3,h,7,6,p[5]);rect(a-2,h,5,5,"#ffa75d");
      rect(a-1,h+1,3,3,sin(t*3)>.2?"#fff9c7":"#ffd58c");
      rect(a-5,h-3,11,10,"#ffc16825");
      if(sin(t*2.2)>.6)rect(x-2,y-25,4,3,"#fffbd4");
    } else if(kind==="dino" || kind==="renai") {
      if(kind==="dino" && t%5>4.78)rect(x-19,y-48,2,2,"#236866");
      if(kind==="renai") {
        const r=round(1.5+1.5*sin(t*2));
        rect(x-r,y-54,2*r+1,1,"#ffe598");rect(x,y-54-r,1,r*2+1,"#fff5cf");
      }
    } else if(kind!=="beach") extraAtmosphere(b,x,y,kind,t,p);
  }

  // 船与飞鸟以湖面为参照，不随岸上的地标缩放或重复绘制。
  function lakeEffects(b,kinds,cx,y,t) {
    const {rect,line}=b;
    if(kinds.includes("beach")) {
      const p=palettes.beach, many=kinds.length>1;
      const a=cx-(many?11:30)+round((many?6:13)*sin(t*.23)), h=y-5+round(sin(t*2));
      rect(a,h-13,1,13,p[5]); rect(a+1,h-13,4,2,"#ff895c");
      for(let i=1;i<=9;i++) {
        const sail=round(i*.65);
        rect(a-sail,h-12+i,sail,1,"#fff6d0");
        if(i>3)rect(a+1,h-12+i,i-3,1,"#ffd18a");
      }
      rect(a-8,h-2,17,1,"#ff9768"); rect(a-7,h-1,15,2,p[5]);
      rect(a-5,h+1,11,1,p[5]); rect(a-9,h+2,19,1,"#d8ffffa0");
      rect(a-4+sin(t*2)*2,h+4,8,1,"#ffebbb98");
    }
    const kind=kinds.includes("dino")?"dino":"renai";
    if(kinds.includes(kind)) {
      const p=palettes[kind];
      // 一对剪影滑翔过月面，远处的翼展更小。
      for(let i=0;i<2;i++) {
        const phase=t*.31-i*.45, a=cx-16+round(24*sin(phase)), h=y-52+i*7+round(4*cos(phase));
        const span=(kind==="dino"?8:5)-i*2, rise=round(span*.5*sin(t*3.5+i));
        line(a-span,h-rise,a,h,p[5]); line(a,h,a+span,h-rise,p[5]);
        if(kind==="dino")rect(a-2,h,5,2,p[5]);
      }
    }
  }

  // 月亮、湖面和小鼠共用一条地平线。地标向两岸排开，数量增加时缩小。
  function layout(w, cx, kinds, start) {
    if (kinds.length===1) {
      const kind=kinds[0], x=min(w-24,cx+max(68,min(87,round(w*.17))));
      return [{kind,x,scale:min(1,max(.52,(x-cx-21)/27))}];
    }
    const left = Math.ceil(kinds.length/2);
    const groups = [];
    function bank(list, lo, hi, right) {
      const space=min(73, (hi-lo)/list.length);
      list.forEach((kind,i)=>{
        const x=right ? lo+space*(i+.5) : hi-space*(list.length-i-.5);
        // 手机上左岸的屋顶需避开标题下的计数。
        const limit=!start && x<w*.51 ? .59 : 1;
        groups.push({kind, x:round(x), scale:min(limit,space/55)});
      });
    }
    bank(kinds.slice(0,left),max(3,start),cx-28,false);
    bank(kinds.slice(left),cx+40,w-3,true);
    return groups;
  }

  // 各段共享山脊和星空的坐标，只混合邻近地标的色板。仅在选择或尺寸变化时绘制。
  function landscape(b,w,cx,sites) {
    const scratch = sites.length>1 ? canvas(w) : null;
    sites.forEach(({kind,x},i)=>{
      const target=i ? brush(scratch) : b;
      const rand=randomSequence(), p=palettes[kind];
      paintSky(target,w,cx,p,rand,kind);
      paintTerrain(target,w,cx,p,rand);
      if (!i) return;
      const ctx=target.ctx;
      const fade=ctx.createLinearGradient(sites[i-1].x,0,x,0);
      fade.addColorStop(0,"transparent");
      fade.addColorStop(1,"black");
      ctx.globalCompositeOperation="destination-in";
      target.rect(0,0,w,H,fade);
      ctx.globalCompositeOperation="source-over";
      b.ctx.drawImage(scratch,0,0);
    });
  }

  // 地标和它的动态部件共用变换，保持窗灯、烟囱和帆船的位置一致。
  function drawSites(b,sites,ground,time) {
    for (const {kind,x,scale} of sites) {
      const p=palettes[kind];
      const ctx=b.ctx;
      ctx.save();
      ctx.translate(x,ground-2);
      ctx.scale(scale,scale);
      if (time===undefined) {
        landmark(b,0,0,kind,p,randomSequence());
      } else if(kind!=="all") {
        atmosphere(b,kind,0,0,time,p);
      }
      ctx.restore();
    }
  }

  function build(w,kinds,compact,start) {
    const land=canvas(w), b=brush(land), rand=randomSequence();
    const many=kinds.length>1;
    const cx=round(compact ? w*.38 : many ? min(w-60,max(w*.57,(w+start)/2-6,142)) :
      min(w*.5+min(w*.165,116),max(w*.59,w-93)));
    const ground=88;
    const sites=layout(w,cx,kinds,start);
    landscape(b,w,cx,sites);
    meadow(b,w,cx,ground,rand,sites);
    const sparks=Array.from({length:round(w/10)},()=>[round(rand()*w),round(rand()*34+3),rand()*7]);
    const flies=Array.from({length:round(w/14)},()=>[round(rand()*w),round(68+rand()*38),rand()*7]);
    const ripples=Array.from({length:48},()=>[rand()*100-75,round(horizon+rand()*33),rand()*6]);
    const mill = kinds[0]==="all";

    function draw(out,t) {
      const {ctx,rect,line}=out;
      ctx.drawImage(land,0,0);
      for(const [x,y,phase] of sparks){
        const f=sin(t*2+phase);
        if(f>.93){
          rect(x-1,y,3,1,"#ffffcc");rect(x,y-1,1,3,"#fffde1");
        }else if(f>.2)rect(x,y,1,1,"#ffffffdb");
      }
      const meteor=t%6;
      if(meteor<1.4){
        const x=cx+54-meteor*91, y=meteor*30-6;
        for(let j=0;j<16;j++) rect(x+j*1.6,y-j*.6,2,1,j<3?"#fff7d8":"#fff7eb77");
      }
      for(const [x,y,phase] of ripples) {
        const f=sin(phase+t*3);
        const dx=x+sin(t+phase)*4;
        if(f>.1 && (y<ground-(many?2:10) || (dx>(many?-28:-71) && dx+f*6<6)))
          rect(cx+dx,y,f*6,1,abs(x)<13?"#fff6b8":"#ffdcff90");
      }
      lakeEffects(out,kinds,cx,ground-2,t);
      drawSites(out,sites,ground,t);
      if(mill){
        const {x:tower,scale}=sites[0];
        ctx.save();ctx.translate(tower,ground-2);ctx.scale(scale,scale);ctx.translate(-tower,2-ground);
        for (let i=0;i<4;i++) {
          const a=t*.47+PI*.16+i*PI/2;
          const u=cos(a), v=sin(a), cy=ground-33;
          line(tower,cy,tower+u*21,cy+v*21,"#39284a");
          for(let j=1;j<=4;j++){
            line(tower+u*7-v*j,cy+v*7+u*j,tower+u*21-v*j,cy+v*21+u*j,j===4?"#ffa761":"#ffdda2");
          }
        }
        rect(tower-1,ground-34,3,3,"#ffb345");
        ctx.restore();
      }
      for(const [a,b,phase] of flies){
        if(sin(t*2+phase)<.2)continue;
        const x=round(a+sin(t*.8+phase)*7),y=round(b+cos(t*1.5+phase)*3);
        rect(x-1,y-1,3,3,"#fff26742");rect(x,y,1,1,"#fffc99");
      }
    }
    return {draw, compact, start, mouseX:cx+23};
  }

  function mount(host, name) {
    const picture=canvas(1);
    if (!picture.getContext("2d")) return null;
    picture.setAttribute("aria-hidden","true");
    host.appendChild(picture);
    const mouse=window.PixelMouse && PixelMouse.mount(host);
    const search=host.parentElement.querySelector(".search-box");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const button=document.querySelector(".motion-toggle");
    let kinds=selection(name), paint, out, timer, last, elapsed=0, visible=true;
    let paused=false, previous=null;
    const pauseKey="maapvz-pause";
    function restore() {
      try { paused = localStorage.getItem(pauseKey)==="1"; } catch (_) {}
      sync();
    }

    function redraw(force) {
      const box=host.getBoundingClientRect();
      if (!box.height || !box.width) return;
      const width=min(1440,max(130,round(H*box.width/box.height)));
      const field=search && search.getBoundingClientRect();
      const start=field && field.bottom<=box.bottom ? round((field.right-box.left+10)*width/box.width) : 0;
      const compact=getComputedStyle(host).getPropertyValue("--compact-scene").trim()==="1";
      if(!force && paint && picture.width===width && paint.compact===compact && paint.start===start) {
        if(mouse)mouse.place(paint.mouseX*box.width/width,box.height*89/H,box.height/H);
        return;
      }
      if(previous && previous.width!==width) previous=null;
      picture.width=width;
      out=brush(picture);
      paint=build(width,kinds,compact,start);
      if(mouse)mouse.place(paint.mouseX*box.width/width,box.height*89/H,box.height/H);
      draw();
    }
    // 切换世界时用旧画面的水平像素条做短暂过渡，沿用场景时钟。
    function draw() {
      if(!paint)return;
      paint.draw(out,elapsed);
      if(mouse)mouse.draw(elapsed);
      if(!previous)return;
      if(elapsed>=.46 || paused || reduced.matches || !visible || document.hidden) {
        previous=null;
        return;
      }
      const width=picture.width;
      for(let y=0; y<H; y+=6) {
        const shift=elapsed*3-(y/6*7%5)*.09;
        const x=max(0,round(shift*width/5)*5);
        if(x<width)out.ctx.drawImage(previous,x,y,width-x,6,x,y,width-x,6);
      }
    }
    function frame() {
      const now=performance.now();
      elapsed+=min(120,now-last)/1000;
      last=now;
      draw();
      timer=setTimeout(frame,65);
    }
    function sync(){
      clearTimeout(timer);
      const frozen=paused || reduced.matches;
      if(previous && (frozen || !visible || document.hidden))draw();
      document.documentElement.classList.toggle("motion-off", frozen);
      button.hidden=reduced.matches;
      button.title=paused?"播放场景动画":"暂停场景动画";
      button.setAttribute("aria-label",button.title);
      if(document.hidden || !visible || frozen)return;
      last=performance.now();
      frame();
    }
    button.addEventListener("click",()=>{
      paused=!paused;
      try { localStorage.setItem(pauseKey,paused?"1":"0"); } catch (_) {}
      sync();
    });
    if(window.ResizeObserver)new ResizeObserver(()=>redraw(false)).observe(host);
    else window.addEventListener("resize",()=>redraw(false));
    if(window.IntersectionObserver)new IntersectionObserver(records=>{
      visible=records[records.length-1].isIntersecting;
      sync();
    }).observe(host);
    document.addEventListener("visibilitychange",sync);
    window.addEventListener("pageshow",event=>{if(event.persisted)restore();});
    window.addEventListener("storage",event=>{if(event.key===pauseKey)restore();});
    if (reduced.addEventListener) reduced.addEventListener("change",sync);
    else reduced.addListener(sync);
    redraw(true);
    restore();
    return {
      select(world){
        const next=selection(world);
        if(kinds.join()===next.join())return;
        if(paint && !paused && !reduced.matches && visible && !document.hidden) {
          previous=canvas(picture.width);
          previous.getContext("2d").drawImage(picture,0,0);
        }
        kinds=next;
        elapsed=0;
        redraw(true);
      },
      replay(){elapsed=0;sync();}
    };
  }
  window.Atlas={mount,biome};
})();
