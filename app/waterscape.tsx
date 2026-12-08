"use client";

import { memo, useEffect, useRef, type ReactNode } from "react";
import { waterRegions, type WaterRegion } from "./water-regions";

type Brush = CanvasRenderingContext2D;

// The panoramas are painted once per region. The depth camera moves their
// DOM layers, so swimming never redraws the terrain or allocates a canvas.
function fill(c: Brush, color: string, path: string) {
  c.fillStyle = color;
  c.fill(new Path2D(path));
}

const shorePlaces = {
  zhejiang: [["宁波", "三江口"]],
  east: [["宁波", "北仑港区"], ["舟山", "花鸟灯塔"]],
  bohai: [["秦皇岛", "山海关老龙头"]],
  yellow: [["青岛", "栈桥回澜阁"]],
  south: [["三亚", "三亚湾凤凰岛"]],
  pearl: [["广州", "广州塔"]],
} satisfies Record<WaterRegion, readonly (readonly [city: string, landmark: string])[]>;

// Three tiles cover the viewport at every phase of the two-tile mirror loop.
function ScrollingStrip({ layer, children }: { layer: "shore" | "distance" | "bed" | "kelp"; children: ReactNode }) {
  return <div className={`scenery-strip strip-${layer}`}>
    {[0, 1, 2].map(tile => <div className="scenery-tile" key={tile} aria-hidden={tile > 0 || undefined}>{children}</div>)}
  </div>;
}

function Shoreline({ region }: { region: WaterRegion }) {
  return (
    <div className="surface-air">
      <ScrollingStrip layer="shore">
      <div aria-hidden="true" className="panorama-shore" style={{ backgroundImage: `url(/shorelines/${region}.webp)` }} />
      <div className="shore-places">
        {shorePlaces[region].map(([city, landmark]) => (
          <p className="shore-place" key={city}><strong>{city}</strong> · {landmark}</p>
        ))}
      </div>
      </ScrollingStrip>
    </div>
  );
}

function seabed(c: Brush, region: WaterRegion) {
  const reef = region === "south";
  const shelf = region === "east";
  const river = waterRegions[region].habitat === "river";
  const mud = region === "bohai" || region === "yellow" || river;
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
  if (river) {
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

function waterDistance(c: Brush, region: WaterRegion) {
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

function Panorama({ region, layer }: { region: WaterRegion; layer: "bed" | "distance" }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (layer === "bed") seabed(c, region);
    else waterDistance(c, region);
  }, [region, layer]);
  return <canvas aria-hidden="true" className={'panorama-' + layer} ref={ref} width={1200} height={300} />;
}

export const Waterscape = memo(function Waterscape({ region }: { region: WaterRegion }) {
  return <>
    <div aria-hidden="true" className="water-column" />
    <ScrollingStrip layer="distance"><Panorama region={region} layer="distance" /></ScrollingStrip>
    <div className="depth-shading" />
    <Shoreline region={region} />
    <ScrollingStrip layer="bed"><Panorama region={region} layer="bed" /></ScrollingStrip>
    <ScrollingStrip layer="kelp"><div aria-hidden="true" className="kelp-fringe">{[9,11,13,36,38,73,75,78,91].map((x,i) =>
      <i key={x} style={{left: x + "%", height: (43 + (i*23)%55) + "%", animationDelay: -i*.43 + "s"}} />
    )}</div></ScrollingStrip>
  </>;
});
