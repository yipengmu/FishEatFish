"use client";

import { useEffect, useRef } from "react";

export const seaNames = { bohai: "渤海", east: "东海", south: "南海" } as const;
export type Sea = keyof typeof seaNames;
type Region = Sea | "river";
type Brush = CanvasRenderingContext2D;

// The panoramas are painted once per region. The depth camera moves their
// DOM layers, so swimming never redraws the terrain or allocates a canvas.
function fill(c: Brush, color: string, path: string) {
  c.fillStyle = color;
  c.fill(new Path2D(path));
}

function skyline(c: Brush, region: Region) {
  const east = region === "east";
  fill(c, "#83b9ba", "M0 123 Q70 91 114 105 T225 98 Q271 67 322 101 T415 109 Q490 65 548 92 T644 115 Q699 103 744 107 T841 89 Q887 72 950 108 T1082 103 Q1144 83 1200 100 V160 H0Z");
  fill(c, "#518c92", "M0 131 Q95 117 154 130 T295 125 Q350 106 412 126 T635 135 Q710 120 794 130 T967 119 T1200 122 V160 H0Z");
  if (east) {
    // Cable-stayed sea crossing and a fully battened fishing sail.
    fill(c, "#456d78", "M75 127 L538 115 V120 L75 132Z M204 130 L209 58 H214 L218 130Z M386 123 L390 52 H395 L399 123Z");
    c.strokeStyle = "#648b94";
    c.lineWidth = 1.7;
    for (const mast of [211, 393]) {
      for (let i = 1; i <= 5; i++) {
        c.beginPath();
        c.moveTo(mast, mast === 211 ? 61 : 55);
        c.lineTo(mast - 16*i, 126 - (mast - 16*i - 75)*.026);
        c.moveTo(mast, mast === 211 ? 61 : 55);
        c.lineTo(mast + 16*i, 126 - (mast + 16*i - 75)*.026);
        c.stroke();
      }
    }
    fill(c, "#254f5d", "M820 140 Q852 146 903 136 L892 149 Q852 155 829 149Z M864 143 V75 H867 V143Z");
    fill(c, "#bc7755", "M861 80 Q834 97 827 131 L861 135Z M871 91 L891 129 L871 132Z");
    fill(c, "#8b5c4b", "M836 110 L861 107 V110 L835 113Z M830 123 L861 120 V123 L829 126Z");
  } else if (region === "river") {
    fill(c, "#386c72", "M120 142 V117 Q178 114 220 83 Q267 112 332 118 V139 H295 Q285 107 251 118 Q231 125 227 143 H195 Q182 106 153 124 L146 143Z");
  } else if (region === "bohai") {
    fill(c, "#547981", "M672 140 L677 88 H693 L700 140Z M674 86 H697 V91 H674Z M678 85 V72 H693 V85Z M674 72 L685 63 L697 72Z");
  } else {
    fill(c, "#397f7d", "M826 146 Q868 134 887 98 Q905 76 920 101 L935 122 Q961 85 980 113 Q991 128 1040 145Z");
  }
}

function seabed(c: Brush, region: Region) {
  const reef = region === "south";
  const shelf = region === "east";
  const mud = region === "bohai" || region === "river";
  const ridge = shelf
    ? "M0 134 Q110 109 249 119 L331 144 L359 202 L481 225 Q663 247 780 186 L847 144 Q1005 103 1200 135"
    : "M0 197 Q151 147 282 185 T543 202 T796 177 T1033 174 Q1123 182 1200 151";
  const grad = c.createLinearGradient(0, 120, 0, 295);
  grad.addColorStop(0, mud ? "#958e68" : reef ? "#568e91" : "#508185");
  grad.addColorStop(1, mud ? "#504f40" : "#194658");
  c.fillStyle = grad;
  c.fill(new Path2D(ridge + " V310 H0Z"));
  c.save();
  c.clip(new Path2D(ridge + " V310 H0Z"));
  for (let i = 0; i < 320; i++) {
    const x = (i * 277 + 6) % 1200, y = (i * 157) % 300;
    c.fillStyle = i % 2 ? "#ebdba64a" : "#163f474d";
    c.beginPath();
    c.ellipse(x, y, mud ? 2 + i % 14 : 2 + i % 5, 1 + i % 2, -.08, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  if (region === "river") {
    for (const [x,y,r] of [[94,190,16],[128,190,10],[343,209,22],[367,211,11],[780,180,16],[1090,177,22]]) {
      c.beginPath(); c.fillStyle = "#5f746c"; c.ellipse(x,y,r,r*.43,-.12,0,Math.PI*2); c.fill();
      c.beginPath(); c.fillStyle = "#9ca590"; c.ellipse(x-2,y-r*.17,r*.7,r*.14,-.12,0,Math.PI*2); c.fill();
    }
  }
  if (shelf || reef) {
    // The water-coloured opening is a real cutout in the rock silhouette.
    const arch = new Path2D("M585 231 Q622 197 649 145 Q685 76 753 91 L804 108 Q843 136 899 195 L839 201 Q783 131 740 147 Q698 151 685 223Z");
    c.fillStyle = reef ? "#356f7b" : "#345969";
    c.fill(arch);
    fill(c, reef ? "#659b9a" : "#66888a", "M638 168 Q680 73 753 91 L804 108 L842 151 L787 124 L741 113 Q698 110 668 146Z");
  }
  if (reef) {
    for (const [x, y, scale, color] of [[162,196,1,"#c98c77"],[216,195,.65,"#ae7281"],[956,189,.8,"#e1ac80"],[1020,183,.55,"#a37899"]] as const) {
      c.save(); c.translate(x,y); c.scale(scale,scale);
      c.lineCap = "round"; c.strokeStyle = color;
      for (let i = -3; i <= 3; i++) {
        const tip = -89 + 4*i*i;
        c.lineWidth = 6;
        c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(i*12,-23,i*16,tip); c.stroke();
        c.lineWidth = 3;
        for (const side of [-1,1]) {
          c.beginPath(); c.moveTo(i*13,tip+19); c.lineTo(i*15+side*9,tip+5); c.stroke();
        }
      }
      c.restore();
    }
  }
}

function waterDistance(c: Brush, region: Region) {
  if (region === "south") {
    // Several terraces give the clear-water reef a readable silhouette at mid-depth.
    fill(c, "#175e814d", "M0 184 Q72 173 93 132 L112 125 L124 91 L139 89 L149 122 L174 124 L187 150 L231 158 L267 198 Q387 245 508 229 L561 204 L581 185 L622 176 L646 134 L666 129 L684 97 L706 95 L720 133 L753 140 L773 167 Q834 215 894 195 L947 168 L973 129 L987 126 L1004 76 L1017 72 L1030 119 L1062 141 Q1144 162 1200 123 V300 H0Z");
  } else if (region === "east") {
    fill(c, "#26566144", "M0 154 Q112 134 182 154 L276 159 L302 184 L373 190 L414 234 Q529 261 641 224 L704 198 L792 187 L832 151 L944 141 L1001 129 L1118 128 L1200 113 V300 H0Z");
  } else {
    fill(c, "#44696144", "M0 177 Q135 125 298 173 T605 194 Q756 158 889 177 T1200 151 V300 H0Z");
    c.strokeStyle = "#d6d2a343";
    for (let i = 0; i < 65; i++) {
      const x = i*227 % 1200, y = i*79 % 210;
      c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(x+6,y-2,x+15,y-1); c.stroke();
    }
  }
}

function Panorama({ region, layer }: { region: Region; layer: "shore" | "bed" | "distance" }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (layer === "shore") skyline(c, region);
    else if (layer === "bed") seabed(c, region);
    else waterDistance(c, region);
  }, [region, layer]);
  return <canvas aria-hidden="true" className={'panorama-' + layer} ref={ref} width={1200} height={layer === "shore" ? 150 : 300} />;
}

export function Waterscape({ region }: { region: Region }) {
  return <>
    <div aria-hidden="true" className="water-column" />
    <Panorama region={region} layer="distance" />
    <div className="depth-shading" />
    <div className="surface-air"><Panorama region={region} layer="shore" /></div>
    <Panorama region={region} layer="bed" />
    <div aria-hidden="true" className="kelp-fringe">{[9,11,13,36,38,73,75,78,91].map((x,i) =>
      <i key={x} style={{left: x + "%", height: (43 + (i*23)%55) + "%", animationDelay: -i*.43 + "s"}} />
    )}</div>
  </>;
}
