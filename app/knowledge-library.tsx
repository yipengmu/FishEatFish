"use client";
import { brand } from "./brand";

import { useEffect, useRef, useState } from "react";
import { oceanKnowledge, type KnowledgeCard } from "./ocean-knowledge";
import { speciesProfile } from "./fish-archive";

const themes = ["全部", "淡水", "海水", "中国特色", "捕食小鱼", "江海相连", "湿地生命"] as const;

function matchesTheme(card: KnowledgeCard, theme: string) {
  const fish = card.specimen && speciesProfile(card.specimen);
  if (theme === "淡水") return !!fish && (fish.habitat === "淡水" || fish.habitat === "江海洄游");
  if (theme === "海水") return !!fish && (fish.habitat.includes("海水") || fish.habitat === "江海洄游");
  if (theme === "中国特色") return !!fish && fish.chinese;
  if (theme === "捕食小鱼") return !!fish && fish.feeding === theme;
  return theme === "全部" || card.theme === theme;
}

export function KnowledgeLibrary({ initialId = "river", onClose }: {
  initialId?: string;
  onClose: () => void;
}) {
  const [activeId, setActiveId] = useState(initialId);
  const [theme, setTheme] = useState<string>("全部");
  const [read, setRead] = useState<string[]>([]);
  const [answer, setAnswer] = useState("");
  const [spotlight, setSpotlight] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const article = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = oceanKnowledge.find(card => card.id === activeId) ?? oceanKnowledge[0];
  const filtered = oceanKnowledge.filter(card => matchesTheme(card, theme));

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem("fish-local-knowledge") ?? "[]");
        if (Array.isArray(saved)) {
          const known = saved.filter((id): id is string => typeof id === "string" && oceanKnowledge.some(card => card.id === id));
          setRead(known);
        }
      } catch { /* Begin with the first picture when stored progress is unavailable. */ }
      heading.current?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
      previous?.focus();
    };
  }, []);

  function select(id: string) {
    setActiveId(id);
    setAnswer("");
    setSpotlight(false);
    heading.current?.focus();
    article.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  function markRead() {
    const updated = Array.from(new Set([...read, active.id]));
    setRead(updated);
    try { localStorage.setItem("fish-local-knowledge", JSON.stringify(updated)); } catch { /* Session progress remains available. */ }
  }

  return (
    <div className="knowledge-backdrop" role="presentation">
      <div ref={panel} className="knowledge-library" role="dialog" aria-modal="true" aria-labelledby="knowledge-title"
        onKeyDown={event => {
          if (event.key === "Escape") onClose();
          if (event.key === "Tab") {
            const buttons = panel.current?.querySelectorAll<HTMLElement>('button, a[href], summary, [tabindex="0"]');
            if (!buttons?.length) return;
            const first = buttons[0], last = buttons[buttons.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
          }
        }}>
        <header className="knowledge-header">
          <div>
            <span className="knowledge-eyebrow">{brand.name} · 从认识到守护</span>
            <h2 id="knowledge-title">江海生物知识库</h2>
          </div>
          <button type="button" className="knowledge-close" onClick={onClose} aria-label="关闭知识库">×</button>
        </header>
        <div className="knowledge-body">
          <aside className="knowledge-catalog">
            <div className="knowledge-progress">我的探索 <strong>{read.length} / {oceanKnowledge.length}</strong></div>
            <nav className="knowledge-filters" aria-label="知识主题">
              {themes.map(item => <button type="button" key={item} aria-pressed={theme === item} onClick={() => {
                setTheme(item);
                if (!matchesTheme(active, item)) select(oceanKnowledge.find(card => matchesTheme(card, item))!.id);
              }}>{item}</button>)}
            </nav>
            <nav className="knowledge-cards" aria-label="选择知识图">
              {filtered.map(card => <button type="button" key={card.id} aria-current={active.id === card.id ? "page" : undefined} onClick={() => select(card.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={card.specimen ? "specimen-thumb" : undefined} src={card.specimen ? speciesProfile(card.specimen).image : `/knowledge/${card.id}.webp`} alt="" width="96" height="72" />
                <span><small>{card.region}</small><strong>{card.title}</strong>{read.includes(card.id) && <em>已读</em>}</span>
              </button>)}
            </nav>
          </aside>
          <article ref={article} className="knowledge-article">
            <span className="knowledge-place">{active.region}</span>
            <h3 ref={heading} tabIndex={-1}>{active.title}</h3>
            <p className="knowledge-intro">{active.intro}</p>
            <figure className={`knowledge-picture ${spotlight ? "observing" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img key={active.id} className={active.specimen ? "specimen-plate" : undefined} src={active.specimen ? speciesProfile(active.specimen).image : `/knowledge/${active.id}.webp`} width="768" height="512" alt={active.imageAlt} />
              <figcaption>
                <button type="button" aria-pressed={spotlight} onClick={() => setSpotlight(value => !value)}>{spotlight ? "收起观察提示" : "找一找 · 看图里的细节"}</button>
                {spotlight && <p>{active.observation}</p>}
              </figcaption>
            </figure>
            <div className="knowledge-explanations">
              {active.steps.map(step => <section key={step.title}><h4>{step.title}</h4><p>{step.text}</p></section>)}
            </div>
            <section className="knowledge-connections" aria-label="相关知识图">
              <h4>顺着这张图，继续发现</h4>
              <div className="knowledge-graph">
                <span className="knowledge-node">{active.title}</span>
                <div className="knowledge-branches">
                  {active.links.map(link => {
                    const related = oceanKnowledge.find(card => card.id === link.id)!;
                    return <button type="button" key={link.id} onClick={() => select(link.id)}><small>{link.relation} →</small><strong>{related.title}</strong></button>;
                  })}
                </div>
              </div>
            </section>
            <details className="knowledge-question" key={active.id}>
              <summary>想一想</summary>
              <p>{active.question}</p>
              <div>{active.choices.map(option => <button type="button" key={option} aria-pressed={answer === option} onClick={() => setAnswer(option)}>{option}</button>)}</div>
              {answer && <p className="knowledge-answer" role="status"><strong>{answer === active.correct ? "你观察得很仔细！" : `一起看看答案 · ${active.correct}`}</strong>{active.explanation}</p>}
            </details>
            <button className="knowledge-read" type="button" onClick={markRead}>{read.includes(active.id) ? "✓ 这张知识图已读" : "我读懂了，收入探索册"}</button>
            <details className="knowledge-sources">
              <summary>和家长一起看资料出处</summary>
              <p>插图为 AI 绘制的科普示意图。物种外形和地理关系请结合下列资料观察。</p>
              {active.source.map(source => <a href={source.url} target="_blank" rel="noreferrer" key={source.url}>{source.title} ↗</a>)}
            </details>
          </article>
        </div>
        <footer className="knowledge-footer">
          <span>从钱塘江走向近海，把好奇心带向外海。认识鱼类，也认识它们需要的家园。</span>
        </footer>
      </div>
    </div>
  );
}
