import { waterRegions, type WaterRegion } from "./water-regions";

const mapOrder = ["bohai", "yellow", "zhejiang", "east", "pearl", "south"] as const;

export function WaterMap({ recommended, onEnter }: {
  recommended: WaterRegion;
  onEnter: (region: WaterRegion) => void;
}) {
  return (
    <section className="water-map" aria-labelledby="water-map-title">
      <div className="water-map-heading">
        <h2 id="water-map-title">从浙江江河，走向中国近海</h2>
        <span>点击地图直接进入</span>
      </div>
      <div className="water-map-chart">
        <div className="water-map-coast" aria-hidden="true" />
        {mapOrder.map(region => (
          <button
            key={region}
            type="button"
            className="water-map-region"
            data-destination={region}
            data-recommended={region === recommended || undefined}
            aria-label={`进入${waterRegions[region].name}`}
            onClick={() => onEnter(region)}
          >
            {waterRegions[region].name}
          </button>
        ))}
      </div>
    </section>
  );
}
