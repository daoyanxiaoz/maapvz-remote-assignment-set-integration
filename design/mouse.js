(function () {
  "use strict";
  function sheet(size) {
    const c=document.createElement("canvas");
    c.width=c.height=size;
    c.setAttribute("aria-hidden","true");
    return c;
  }
  // 岸边和加载动画使用同一套点阵。脚底固定在第 32 行。
  const colors={
    "#":"#211d39", w:"#fffdf9", s:"#b8c5e6", p:"#ff9295", P:"#ffbeb6",
    f:"#ffe7ca", r:"#ff624a", d:"#ce3544", y:"#ffda59", g:"#70db94", z:"#78253f",
    b:"#66afff", h:"#b9ebff", t:"#175aaf", c:"#21dcff"
  };
  const body=[
    "....#####...........#####",
    "...#wwwww#...###...#wwwww#",
    "..#wwppppw###yyy###wppppww#",
    "..#wpPPP##bb#rrr#bb##PPPpw#",
    "..#wpPP#ggb#rzzzz#bbg#PPpw#",
    "..#wpP#ggb#rrrrzrr#bbg#Ppw#",
    "...#w#ggbb#rrrzrrr#bbgg#w#",
    "....#ggbb#rrrzzzzrr#bbgg#",
    "....#bb#######ww#########",
    "..###bhhhhhbb#wwwww#sswww##",
    ".#hbbbbbbbb#wwwwwwwwwwwwww#",
    ".#########wwwsswwwswwwwww#",
    "...#wwwwwwws#wswwwws#ssww#",
    "..#wwwswss##ff#sswww##sww#",
    "...#wws#####fff##ss####ww#",
    "...#wswf#wt#fffff##wt#fws#",
    "..#wswwf#tb#ffffff#tb#fwws#",
    ".#ssswff#ch#ffffff#ch#ffws#",
    "..##swfpp##ffffffff##pppws#",
    "...#sswpppff#f#f#fffpppws#",
    "....##swfffff#f#ffffffws#",
    "......##w##ffffffff##w##",
    "........##rd########r#",
    ".........#rrrrrrrrrd#",
    "........#bb#ddrrddd#b#",
    "........#bhbb#yy#bbhb#",
    "........#ff#b#yy#b#ff#",
    ".........##bb#yy#bb##",
    "..........##########",
    "..........#yy#..#yy#",
    ".........#hbb#..#bbh#",
    ".........#####..#####",
  ];
  const tails=[
    [".....####","..###rrr#","##rrrdd#","#ddd###",".#rrrd#","..##ddd#","....####"],
    ["......##","...###r#",".##rrrd#","#rrdd##","#dd##",".#rrr###","..###dd#",".....###"]
  ];
  const feet=[
    ["..#yy#..#yy#",".#hbb#..#bbh#",".#####..#####"],
    ["##yy#..#yyy##","#hbb#...#bbh#","####.....####"],
    ["..#yy###yy#","..#bbh#hbb#","...#######"]
  ];
  function create(mode) {
    const sprite=sheet(32);
    paint(sprite,mode,0);
    return sprite;
  }
  function paint(sprite,mode,t) {
    const ctx=sprite.getContext("2d");
    if(!ctx)return;
    const wave=mode==="greet", run=mode==="run";
    const frame=Math.floor(t*(run?10:5));
    const expression=wave?"star":t%4.6>4.42?"blink":"smile";
    const stride=run?[0,1,0,2][frame%4]:0;
    const wind=frame%2, key=expression+stride+wind;
    if(sprite.dataset.frame===key)return;
    sprite.dataset.frame=key;
    ctx.clearRect(0,0,32,32);
    function stamp(lines,x,y) {
      lines.forEach((row,j)=>{
        for(let i=0;i<row.length;i++){
          const color=colors[row[i]];
          if(!color)continue;
          ctx.fillStyle=color;
          ctx.fillRect(x+i,y+j,1,1);
        }
      });
    }
    stamp(tails[wind],21,19);
    stamp(body,1,0);
    if(expression!=="smile") {
      const eye=wave?["f#y#f","#ywy#","f#y#f"]:["fffff","f###f","#fff#"];
      for(const x of [8,18])stamp(eye,x,15);
      if(!wave)stamp(["ppfffffffffffpp"],8,18);
    }
    if(wave) {
      stamp(["#####","frrrf","ffpff"],13,19);
      stamp(["..###",".#fff#",".#fff#","#bbh#","#bb#","###"],20+wind,20);
    }
    if(run) {
      ctx.clearRect(0,29,32,3);
      stamp(feet[stride],9,29);
    }
  }

  function mount(host) {
    const button=document.createElement("button");
    const sprite=create("idle");
    button.type="button";
    button.className="scene-mouse";
    button.title="和小鼠打个招呼";
    button.setAttribute("aria-label",button.title);
    button.appendChild(sprite);
    host.after(button);
    let greeting=-Infinity, last=0, timeout;
    button.addEventListener("click",()=>{
      greeting=last;
      button.classList.add("waving");
      paint(sprite,"greet",0);
      clearTimeout(timeout);
      timeout=setTimeout(()=>{
        greeting=-Infinity;
        button.classList.remove("waving");
        paint(sprite,"idle",last);
      },1350);
    });
    return {
      place(x,y,unit) {
        button.style.left=x+"px";
        button.style.top=y+"px";
        // 尽量对齐物理像素。小屏保留 44px 触控范围，画面本身仅约 32px。
        const dpr=window.devicePixelRatio||1;
        const pixels=Math.max(1,Math.round(Math.min(2,unit*.82)*dpr));
        button.style.setProperty("--sprite-size",(32*pixels/dpr)+"px");
      },
      draw(t) {
        last=t;
        const waving=button.classList.contains("waving");
        const phase=waving ? (t-greeting)*2.6 : (t%6-.56)*1.9;
        const lift=phase>0 && phase<1 ? Math.round(4*phase*(1-phase)*14) : 0;
        sprite.style.transform="translateY(-"+lift+"%)";
        const arriving=t<.6 && button.closest(".entering");
        paint(sprite,waving ? "greet" : arriving ? "run" : "idle",t);
      }
    };
  }
  window.PixelMouse={create,paint,mount};

})();
