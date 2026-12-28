// Horn of Lure sums, kept apart from the page so they can be tested.
const meveinHorn = {
  // Blow again once 9 in 10 of the monsters killed from the pull are back, so one late kill doesn't hold it up.
  ready: backs => backs.length ? [...backs].sort((a, b) => a - b)[Math.ceil(backs.length * 0.9) - 1] : null,

  // How many monsters a horn reaches from each spot you can walk to, and the best spot to stand.
  heat(map, range) {
    const open = (x, y) => !map.solids.overlaps({ x, y }, 14);
    const inside = (poly, x, y) => poly.reduce((odd, a, i) => {
      const b = poly.at(i - 1);
      return (a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x ? !odd : odd;
    }, false);
    // Even points over the floor where each area's monsters can stand. Zones of one are bosses, which horns skip.
    const zones = map.zones.filter(zone => zone.count > 1).sort((a, b) => b.count - a.count);
    const points = zones.flatMap(zone => {
      const spots = [];
      const rooms = zone.groups?.length ? zone.groups : [zone.center];
      const radius = zone.groups?.length ? 260 : zone.radius;
      const each = Math.ceil(160 / rooms.length);
      for (const room of rooms) for (let i = 0; i < each; i++) {
        const r = radius * Math.sqrt((i + 0.5) / each), x = room.x + r * Math.cos(i * 2.4), y = room.y + r * Math.sin(i * 2.4);
        if ((zone.groups?.length || !zone.poly || inside(zone.poly, x, y)) && open(x, y)) spots.push([x, y]);
      }
      return spots.map(([x, y]) => [x, y, zone.count / spots.length]);
    });

    const { rect, town } = map;
    const step = Math.max(rect.w, rect.h) / 140;
    const columns = Math.ceil(rect.w / step), rows = Math.ceil(rect.h / step);
    const at = cell => [rect.x + (cell % columns + 0.5) * step, rect.y + (Math.floor(cell / columns) + 0.5) * step];
    const free = Array.from({ length: columns * rows }, (_, cell) => open(...at(cell)));
    const start = points.map(([x, y]) => Math.floor((y - rect.y) / step) * columns + Math.floor((x - rect.x) / step))
      .find(cell => free[cell]);
    const counts = new Float32Array(columns * rows).fill(-1);
    const walks = new Float32Array(columns * rows);
    let best = null;
    if (start === undefined) return { columns, rows, counts, best, most: 0 };
    const queue = [start];
    counts[start] = 0;
    for (const cell of queue) {
      const [x, y] = at(cell);
      let count = 0, walk = 0;
      for (const [px, py, weight] of points) {
        const away = Math.sqrt((px - x) ** 2 + (py - y) ** 2);
        if (away <= range) { count += weight; walk += away * weight; }
      }
      counts[cell] = count;
      walks[cell] = walk / (count || 1);
      const column = cell % columns;
      for (const next of [cell - columns, cell + columns, column ? cell - 1 : -1, column < columns - 1 ? cell + 1 : -1]) {
        if (free[next] && counts[next] < 0) { counts[next] = 0; queue.push(next); }
      }
    }
    // Horns don't work in town.
    const city = town?.city?.box;
    if (city) for (const cell of queue) {
      const [x, y] = at(cell);
      if (x > city.x && x < city.x + city.w && y > city.y && y < city.y + city.h) counts[cell] = -1;
    }
    // Of the spots within 1% of the most, take the one the monsters reach soonest.
    const most = counts.reduce((top, count) => Math.max(top, count), 0);
    for (const cell of queue) {
      if (most && counts[cell] >= most * 0.99 && (best === null || walks[cell] < walks[best])) best = cell;
    }
    return { columns, rows, counts, best: best === null ? null : at(best), most };
  }
};
