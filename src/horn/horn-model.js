// Horn of Lure sums, kept apart from the page so they can be tested.
const meveinHorn = {
  // Blow again once 9 in 10 of the monsters killed from the pull are back, so one late kill doesn't hold it up.
  ready: backs => backs.length ? [...backs].sort((a, b) => a - b)[Math.ceil(backs.length * 0.9) - 1] : null,

  // How many monsters a horn reaches from each spot you can walk to, and the best spot to stand.
  // Userscript managers make global names slow to read, so the loops below use only local ones.
  heat(map, range) {
    const { floor, sqrt } = Math;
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
        const r = radius * sqrt((i + 0.5) / each), x = room.x + r * Math.cos(i * 2.4), y = room.y + r * Math.sin(i * 2.4);
        if ((zone.groups?.length || !zone.poly || inside(zone.poly, x, y)) && open(x, y)) spots.push([x, y]);
      }
      return spots.map(([x, y]) => [x, y, zone.count / spots.length]);
    });

    const { rect, town } = map;
    const step = Math.max(rect.w, rect.h) / 140;
    const columns = Math.ceil(rect.w / step), rows = Math.ceil(rect.h / step);
    const at = cell => [rect.x + (cell % columns + 0.5) * step, rect.y + (floor(cell / columns) + 0.5) * step];
    const free = Array.from({ length: columns * rows }, (_, cell) => open(...at(cell)));
    const start = points.map(([x, y]) => floor((y - rect.y) / step) * columns + floor((x - rect.x) / step))
      .find(cell => free[cell]);
    const counts = new Float32Array(columns * rows).fill(-1);
    let best = null, most = 0;
    if (start === undefined) return { columns, rows, counts, best, most };

    // Running totals along each row, so a circle costs one subtraction per row it crosses.
    const totals = new Float32Array((columns + 1) * rows);
    for (const [x, y, weight] of points) {
      const column = floor((x - rect.x) / step), row = floor((y - rect.y) / step);
      if (column >= 0 && column < columns && row >= 0 && row < rows) totals[row * (columns + 1) + column + 1] += weight;
    }
    for (let i = 0; i < totals.length; i++) if (i % (columns + 1)) totals[i] += totals[i - 1];
    const circle = radius => {
      const reach = floor(radius / step);
      const widths = Array.from({ length: reach * 2 + 1 }, (_, i) => floor(sqrt((radius / step) ** 2 - (i - reach) ** 2)));
      return cell => {
        const column = cell % columns, row = (cell - column) / columns;
        let sum = 0;
        for (let i = 0; i < widths.length; i++) {
          const line = row + i - reach;
          if (line < 0 || line >= rows) continue;
          const from = column - widths[i], to = column + widths[i] + 1, first = line * (columns + 1);
          sum += totals[first + (to > columns ? columns : to)] - totals[first + (from < 0 ? 0 : from)];
        }
        return sum;
      };
    };
    const reached = circle(range), close = circle(range / 2);

    // Horns don't work in town.
    const city = town?.city?.box;
    const queue = [start];
    counts[start] = 0;
    for (const cell of queue) {
      const column = cell % columns;
      for (const next of [cell - columns, cell + columns, column ? cell - 1 : -1, column < columns - 1 ? cell + 1 : -1]) {
        if (free[next] && counts[next] < 0) { counts[next] = 0; queue.push(next); }
      }
    }
    for (const cell of queue) {
      const [x, y] = at(cell);
      const inTown = city && x > city.x && x < city.x + city.w && y > city.y && y < city.y + city.h;
      counts[cell] = inTown ? -1 : reached(cell);
      if (counts[cell] > most) most = counts[cell];
    }
    // Of the spots within 1% of the most, take the one with the most monsters close by.
    let nearby = -1;
    for (const cell of queue) {
      if (!most || counts[cell] < most * 0.99) continue;
      const count = close(cell);
      if (count > nearby) { nearby = count; best = cell; }
    }
    return { columns, rows, counts, best: best === null ? null : at(best), most };
  }
};
