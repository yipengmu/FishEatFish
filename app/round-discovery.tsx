"use client";

import { useState } from "react";
import { speciesProfile, type SpeciesId } from "./fish-archive";
import type { PlayerFishId } from "./partners";

export function SpeciesCard({ id }: { id: SpeciesId }) {
  const fish = speciesProfile(id);
  return (
    <div className="discovery-specimen" aria-live="polite">
      <div className="discovery-image">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fish.image} alt={`${fish.name}的外形示意`} />
      </div>
      <div className="discovery-info">
        <small>{fish.habitat} · {fish.group}</small>
        <h3>{fish.name}</h3>
        <dl>
          <div><dt>住哪里</dt><dd>{fish.home}</dd></div>
          <div><dt>记住它</dt><dd>{fish.feature}</dd></div>
          {fish.diet && <div><dt>吃什么</dt><dd>{fish.diet}</dd></div>}
        </dl>
      </div>
    </div>
  );
}

export function RoundDiscovery({ player, attacker }: { player: PlayerFishId; attacker?: SpeciesId }) {
  const cards: { id: SpeciesId; label: string }[] = [{ id: player, label: "我的伙伴" }];
  if (attacker === player) cards[0].label = "我的伙伴 · 刚才遇到同种";
  else if (attacker) cards.push({ id: attacker, label: "刚才遇到" });
  if (!cards.some(({ id }) => {
    const fish = speciesProfile(id);
    return fish.chinese && fish.habitat.includes("海水");
  })) cards.push({ id: "croaker", label: "认识东海鱼" });

  const [id, select] = useState(attacker ?? player);
  return (
    <section className="round-discovery" aria-label="本局发现">
      <nav aria-label="选择本局观察对象">
        {cards.map(card => (
          <button type="button" key={card.id} aria-pressed={id === card.id} onClick={() => select(card.id)}>
            <small>{card.label}</small>{speciesProfile(card.id).name}
          </button>
        ))}
      </nav>
      <SpeciesCard id={id} />
    </section>
  );
}
