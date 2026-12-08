import assert from 'node:assert/strict';
import test from 'node:test';
import { paintScenery } from '../app/scenery-camera.ts';
import { screenY } from '../app/ocean-rules.ts';

function element(dataset = {}) {
  const values = new Map();
  const writes = [];
  return { dataset, writes, style: {
    getPropertyValue: name => values.get(name) ?? '',
    setProperty: (name, value) => { values.set(name, value); writes.push(name); },
  } };
}
function scene() {
  return {
    strips: [['shore', .18], ['distance', .38], ['bed', .8], ['kelp', 1]].map(([layer, factor]) => ({ layer, factor, node: element() })),
    water: [['light', .36, .12], ['current', .68, .23], ['particles', 1.05, .38]].map(([layer, horizontal, vertical]) => ({ layer, horizontal, vertical, node: element() })),
    air: element(), silt: element(), shade: element(), effects: [element({ worldX: '50', worldY: '40' })],
  };
}

test('camera crosses mirrored terrain seams in either direction without changing layout', () => {
  for (const camera of [-1000, -250, -.01, 0, 249.99, 250, 1000]) {
    const nodes = scene();
    paintScenery(nodes, 800, 400, camera, 85, false, false);
    for (const { factor, node } of nodes.strips) {
      const phase = ((camera * factor % 200) + 200) % 200;
      assert.ok(phase >= 0 && phase < 200);
      assert.ok(Math.abs(Number(node.style.getPropertyValue('transform').match(/translate3d\(([^p]+)px/)[1]) + phase * 8) < 1e-8);
      assert.deepEqual(node.writes, ['transform']);
    }
    const [x, y] = nodes.effects[0].style.getPropertyValue('translate').split(' ').map(parseFloat);
    assert.ok(Math.abs(x - (50 - camera) * 8) < 1e-8);
    assert.ok(Math.abs(y - screenY(40, 85) * 4) < 1e-8);
  }
});

test('mobile skips hidden layers and unchanged camera frames do not write styles', () => {
  const nodes = scene();
  paintScenery(nodes, 800, 400, 120, 52, true, false);
  for (const { layer, node } of [...nodes.strips, ...nodes.water]) {
    if (['distance', 'kelp', 'light', 'current'].includes(layer)) assert.equal(node.writes.length, 0);
  }
  const all = [...nodes.strips.map(x => x.node), ...nodes.water.map(x => x.node), nodes.air, nodes.silt, nodes.shade, ...nodes.effects];
  const counts = all.map(x => x.writes.length);
  paintScenery(nodes, 800, 400, 120, 52, true, false);
  assert.deepEqual(all.map(x => x.writes.length), counts);
});

test('surface stays bounded across jumps, depth and viewport resizing; reduced motion stays still', () => {
  const nodes = scene();
  for (const height of [390, 844]) {
    for (const depth of [-25, 0, 52, 100]) {
      paintScenery(nodes, 800, height, 0, depth, false, true);
      const shift = (Math.max(0, Math.min(100, screenY(0, depth))) - 100) * height / 100;
      assert.equal(nodes.air.style.getPropertyValue('transform'), `translate3d(0, ${shift}px, 0)`);
      for (const { node } of nodes.water) assert.equal(node.style.getPropertyValue('transform'), 'none');
    }
  }
});
