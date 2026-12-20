"use strict";
(function () {
  try {
    // ---------- word + grid ----------
    var WORDS = ["happy", "wangshuai", "longjiang", "yuancheng", "chanpin", "heihe", "haerbin"];
    var FONT = {
      A: [".XXX.","X...X","X...X","XXXXX","X...X","X...X","X...X"],
      B: ["XXXX.","X...X","X...X","XXXX.","X...X","X...X","XXXX."],
      C: [".XXXX","X....","X....","X....","X....","X....",".XXXX"],
      E: ["XXXXX","X....","X....","XXXX.","X....","X....","XXXXX"],
      G: [".XXX.","X...X","X....","X.XXX","X...X","X...X",".XXX."],
      H: ["X...X","X...X","X...X","XXXXX","X...X","X...X","X...X"],
      I: ["XXXXX","..X..","..X..","..X..","..X..","..X..","XXXXX"],
      J: ["..XXX","...X.","...X.","...X.","...X.","X..X.",".XX.."],
      L: ["X....","X....","X....","X....","X....","X....","XXXXX"],
      N: ["X...X","XX..X","X.X.X","X..XX","X...X","X...X","X...X"],
      O: [".XXX.","X...X","X...X","X...X","X...X","X...X",".XXX."],
      P: ["XXXX.","X...X","X...X","XXXX.","X....","X....","X...."],
      R: ["XXXX.","X...X","X...X","XXXX.","X.X..","X..X.","X...X"],
      S: [".XXXX","X....","X....",".XXX.","....X","....X","XXXX."],
      U: ["X...X","X...X","X...X","X...X","X...X","X...X",".XXX."],
      W: ["X...X","X...X","X...X","X.X.X","X.X.X","XX.XX","X...X"],
      Y: ["X...X","X...X",".X.X.","..X..","..X..","..X..","..X.."]
    };
    var SHIFTS = [3, 2, 2, 1, 1, 0, 0];
    var ROWS = 7, PITCH = 16, INSET = 2, GAP = 2, MARGIN_X = 2;
    var STEP_MS = 100;
    var FLASH_MS = 3000; // flash the word before eating
    var params = new URLSearchParams(location.search);
    var seedParam = params.get("seed");
    var seed = seedParam !== null ? (parseInt(seedParam, 10) >>> 0) : (Math.random() * 4294967296) >>> 0;
    var _s = seed;
    function rng() { _s |= 0; _s = _s + 0x6D2B79F5 | 0; var t = Math.imul(_s ^ _s >>> 15, 1 | _s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
    var wordParam = params.get("word");
    var word = (wordParam ? wordParam : WORDS[Math.floor(rng() * WORDS.length)]).toUpperCase();
    for (var wi = 0; wi < word.length; wi++) if (!FONT[word.charAt(wi)]) throw new Error("no glyph for " + word.charAt(wi));
    var cells0 = [];
    for (var li = 0; li < word.length; li++) {
      var g = FONT[word.charAt(li)], ox = MARGIN_X + li * (5 + GAP);
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < 5; c++)
        if (g[r].charAt(c) === "X") cells0.push({ x: ox + c + SHIFTS[r], y: r });
    }
    var minX = 1e9, maxX = -1e9;
    for (var i = 0; i < cells0.length; i++) { if (cells0[i].x < minX) minX = cells0[i].x; if (cells0[i].x > maxX) maxX = cells0[i].x; }
    var W = maxX + 1, H = ROWS;
    var grid0 = new Int8Array(W * H);
    for (var i = 0; i < cells0.length; i++) {
      var cc = cells0[i];
      var t = (cc.x - minX) / Math.max(1, maxX - minX);
      grid0[cc.x * H + cc.y] = t < 0.25 ? 1 : t < 0.5 ? 2 : t < 0.75 ? 3 : 4;
    }
    // ---------- solver: faithful port of Platane/snk ----------
    var A4 = [{ x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }, { x: 0, y: 1 }];
    var SNAKE_LEN = 4;
    function skey(s) { var o = []; for (var i = 0; i < s.length; i++) o.push(s[i].x + "," + s[i].y); return o.join("|"); }
    function nextSnake(s, dx, dy) {
      var ns = [{ x: s[0].x + dx, y: s[0].y + dy }];
      for (var i = 0; i < s.length - 1; i++) ns.push(s[i]);
      return ns;
    }
    function willCollide(s, dx, dy) {
      var nx = s[0].x + dx, ny = s[0].y + dy;
      for (var i = 1; i < s.length - 1; i++) if (s[i].x === nx && s[i].y === ny) return true;
      return false;
    }
    function Heap(cmp) { this.a = []; this.cmp = cmp; }
    Heap.prototype.push = function (x) {
      var a = this.a; a.push(x); var i = a.length - 1;
      while (i > 0) { var p = (i - 1) >> 1; if (this.cmp(a[i], a[p]) < 0) { var t = a[i]; a[i] = a[p]; a[p] = t; i = p; } else break; }
    };
    Heap.prototype.pop = function () {
      var a = this.a, top = a[0], last = a.pop();
      if (a.length) { a[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && this.cmp(a[l], a[m]) < 0) m = l; if (r < a.length && this.cmp(a[r], a[m]) < 0) m = r; if (m === i) break; var t = a[i]; a[i] = a[m]; a[m] = t; i = m; } }
      return top;
    };
    Heap.prototype.size = function () { return this.a.length; };
    function solve(grid) {
      var getColor = function (x, y) { return (x >= 0 && y >= 0 && x < W && y < H) ? grid[x * H + y] : 0; };
      var inside = function (x, y) { return x >= 0 && y >= 0 && x < W && y < H; };
      var setEmpty = function (x, y) { if (inside(x, y)) grid[x * H + y] = 0; };
      var insideLarge = function (x, y, m) { m = m || 2; return x >= -m && y >= -m && x < W + m && y < H + m; };
      var emptySafe = function (x, y) { return !inside(x, y) || getColor(x, y) === 0; };
      var out = new Int8Array(W * H); for (var i = 0; i < out.length; i++) out[i] = 1;
      var isOut = function (x, y) { return !inside(x, y) || out[x * H + y] === 0; };
      function fillOutside(color) {
        var changed = true;
        while (changed) {
          changed = false;
          for (var x = W - 1; x >= 0; x--) for (var y = H - 1; y >= 0; y--) {
            if (getColor(x, y) <= color && !isOut(x, y) && A4.some(function (a) { return isOut(x + a.x, y + a.y); })) {
              out[x * H + y] = 0; changed = true;
            }
          }
        }
      }
      fillOutside(0);
      function escapePath(g, snake0, color) {
        var closed = new Set(), heap = new Heap(function (a, b) { return a.w - b.w; });
        heap.push({ snake: snake0, w: 0, parent: null }); closed.add(skey(snake0));
        var getC = function (x, y) { return (x >= 0 && y >= 0 && x < W && y < H) ? g[x * H + y] : 0; };
        while (heap.size()) {
          var o = heap.pop(), hx = o.snake[0].x, hy = o.snake[0].y;
          if (isOut(hx, hy)) {
            var path = [], e = o;
            while (e) { path.push({ x: e.snake[0].x, y: e.snake[0].y }); e = e.parent; }
            return path.reverse();
          }
          for (var ai = 0; ai < 4; ai++) {
            var a = A4[ai], nx = hx + a.x, ny = hy + a.y, c = getC(nx, ny);
            if (c <= color && !willCollide(o.snake, a.x, a.y)) {
              var ns = nextSnake(o.snake, a.x, a.y), k = skey(ns);
              if (!closed.has(k)) { closed.add(k); heap.push({ snake: ns, w: o.w + 1 + (c === color ? 1000 : 0), parent: o }); }
            }
          }
        }
        return null;
      }
      function trimStart(tunnel) { while (tunnel.length && emptySafe(tunnel[0].x, tunnel[0].y)) tunnel.shift(); }
      function trimEnd(tunnel) {
        while (tunnel.length) {
          var i = tunnel.length - 1, p = tunnel[i];
          var dup = false; for (var k = 0; k < i; k++) if (tunnel[k].x === p.x && tunnel[k].y === p.y) { dup = true; break; }
          if (emptySafe(p.x, p.y) || dup) tunnel.pop(); else break;
        }
      }
      function bestTunnel(x, y, color) {
        var snake0 = []; for (var i = 0; i < SNAKE_LEN; i++) snake0.push({ x: x, y: y });
        var one = escapePath(grid, snake0, color); if (!one) return null;
        var snakeICells = one.slice(0, SNAKE_LEN);
        while (snakeICells.length < SNAKE_LEN) snakeICells.push(snakeICells[snakeICells.length - 1]);
        var snakeI = snakeICells.map(function (p) { return { x: p.x, y: p.y }; });
        var gridI = Int8Array.from(grid);
        for (var i = 0; i < one.length; i++) if (inside(one[i].x, one[i].y)) gridI[one[i].x * H + one[i].y] = 0;
        var two = escapePath(gridI, snakeI, color); if (!two) return null;
        one.shift(); one.reverse(); for (var i = 0; i < two.length; i++) one.push(two[i]);
        trimStart(one); trimEnd(one);
        return one;
      }
      function pathTo(snake0, x, y) {
        var closed = new Set(), heap = new Heap(function (a, b) { return a.f - b.f; });
        heap.push({ snake: snake0, w: 0, f: 0, parent: null }); closed.add(skey(snake0));
        while (heap.size()) {
          var c = heap.pop(), cx = c.snake[0].x, cy = c.snake[0].y;
          for (var ai = 0; ai < 4; ai++) {
            var a = A4[ai], nx = cx + a.x, ny = cy + a.y;
            if (nx === x && ny === y) {
              var path = [nextSnake(c.snake, a.x, a.y)], e = c;
              while (e.parent) { path.push(e.snake); e = e.parent; }
              return path;
            }
            if (insideLarge(nx, ny, 2) && !willCollide(c.snake, a.x, a.y) && (!inside(nx, ny) || getColor(nx, ny) === 0)) {
              var ns = nextSnake(c.snake, a.x, a.y), k = skey(ns);
              if (!closed.has(k)) {
                closed.add(k);
                var w = c.w + 1, h = Math.abs(nx - x) + Math.abs(ny - y);
                heap.push({ snake: ns, w: w, f: w + h, parent: c });
              }
            }
          }
        }
        return null;
      }
      function tunnelPath(snake0, tunnel) {
        var chain = [], snake = snake0;
        for (var i = 1; i < tunnel.length; i++) {
          var dx = tunnel[i].x - snake[0].x, dy = tunnel[i].y - snake[0].y;
          snake = nextSnake(snake, dx, dy); chain.unshift(snake);
        }
        return chain;
      }
      function priority(color, tunnel) {
        var nColor = 0, nLess = 0;
        for (var i = 0; i < tunnel.length; i++) {
          var p = tunnel[i], c = getColor(p.x, p.y);
          if (c !== 0) {
            var first = true;
            for (var k = 0; k < i; k++) if (tunnel[k].x === p.x && tunnel[k].y === p.y) { first = false; break; }
            if (first) { if (c === color) nColor++; else nLess += color - c; }
          }
        }
        return nColor === 0 ? 99999 : nLess / nColor;
      }
      function tunnellableResidual(color) {
        var pts = [];
        for (var x = W - 1; x >= 0; x--) for (var y = H - 1; y >= 0; y--) {
          var c = getColor(x, y);
          if (c !== 0 && c < color) {
            var t = bestTunnel(x, y, color);
            if (t) pts.push({ x: x, y: y, tunnel: t, priority: priority(color, t) });
          }
        }
        return pts;
      }
      function clearResidual(snake0, color) {
        var tunnels = tunnellableResidual(color);
        tunnels.sort(function (a, b) { return b.priority - a.priority; });
        var chain = [snake0];
        while (tunnels.length) {
          var hx = chain[0][0].x, hy = chain[0][0].y, pr = tunnels[0].priority;
          var minD = Infinity, chosen = null;
          for (var i = 0; tunnels[i] && tunnels[i].priority === pr; i++) {
            var tt = tunnels[i].tunnel, d = (tt[0].x - hx) * (tt[0].x - hx) + (tt[0].y - hy) * (tt[0].y - hy);
            if (d < minD) { minD = d; chosen = tt; }
          }
          var p1 = pathTo(chain[0], chosen[0].x, chosen[0].y); if (!p1) throw new Error("residual path");
          chain.unshift.apply(chain, p1);
          var p2 = tunnelPath(chain[0], chosen); chain.unshift.apply(chain, p2);
          for (var i = 0; i < chosen.length; i++) setEmpty(chosen[i].x, chosen[i].y);
          fillOutside(0);
          for (var i = tunnels.length - 1; i >= 0; i--) {
            if (getColor(tunnels[i].x, tunnels[i].y) === 0) tunnels.splice(i, 1);
            else {
              var t2 = bestTunnel(tunnels[i].x, tunnels[i].y, color);
              if (!t2) tunnels.splice(i, 1);
              else { tunnels[i].tunnel = t2; tunnels[i].priority = priority(color, t2); }
            }
          }
          tunnels.sort(function (a, b) { return b.priority - a.priority; });
        }
        chain.pop();
        return chain;
      }
      function getPathToNextPoint(snake0, color, points) {
        var closed = new Set(), open = [{ snake: snake0, parent: null }]; closed.add(skey(snake0));
        var head = 0;
        while (head < open.length) {
          var o = open[head++], hx = o.snake[0].x, hy = o.snake[0].y;
          var idx = -1; for (var i = 0; i < points.length; i++) if (points[i].x === hx && points[i].y === hy) { idx = i; break; }
          if (idx >= 0) {
            points.splice(idx, 1);
            var path = [], e = o;
            while (e) { path.push(e.snake); e = e.parent; }
            return path;
          }
          for (var ai = 0; ai < 4; ai++) {
            var a = A4[ai], nx = hx + a.x, ny = hy + a.y;
            if (insideLarge(nx, ny, 2) && !willCollide(o.snake, a.x, a.y) && getColor(nx, ny) <= color) {
              var ns = nextSnake(o.snake, a.x, a.y), k = skey(ns);
              if (!closed.has(k)) { closed.add(k); open.push({ snake: ns, parent: o }); }
            }
          }
        }
        return null;
      }
      function clearClean(snake0, color) {
        var points = [];
        for (var x = W - 1; x >= 0; x--) for (var y = H - 1; y >= 0; y--) {
          var c = getColor(x, y);
          if (c !== 0 && c <= color) {
            var already = false; for (var i = 0; i < points.length; i++) if (points[i].x === x && points[i].y === y) { already = true; break; }
            if (!already) {
              var t = bestTunnel(x, y, color);
              if (t) for (var i = 0; i < t.length; i++) if (!emptySafe(t[i].x, t[i].y)) points.push(t[i]);
            }
          }
        }
        var chain = [snake0];
        while (points.length) {
          var path = getPathToNextPoint(chain[0], color, points);
          if (!path) throw new Error("clean path");
          path.pop();
          for (var i = 0; i < path.length; i++) setEmpty(path[i][0].x, path[i][0].y);
          chain.unshift.apply(chain, path);
        }
        fillOutside(0);
        chain.pop();
        return chain;
      }
      var maxColor = 0;
      for (var i = 0; i < grid.length; i++) if (grid[i] > maxColor) maxColor = grid[i];
      var chain = [snake0];
      for (var color = 1; color <= maxColor; color++) {
        if (color > 1) { var r = clearResidual(chain[0], color); chain.unshift.apply(chain, r); }
        var cl = clearClean(chain[0], color); chain.unshift.apply(chain, cl);
      }
      chain.reverse();
      return chain;
    }
    function returnToPose(chain, target) {
      var start = chain[chain.length - 1];
      var tkey = skey(target), sk = skey(start);
      if (sk === tkey) return chain;
      var prev = new Map(); prev.set(sk, null);
      var q = [start], head = 0, found = false;
      while (head < q.length) {
        var s = q[head++];
        if (skey(s) === tkey) { found = true; break; }
        for (var ai = 0; ai < 4; ai++) {
          var a = A4[ai];
          if (!(s[0].x + a.x >= -2 && s[0].y + a.y >= -2 && s[0].x + a.x < W + 2 && s[0].y + a.y < H + 2)) continue;
          if (willCollide(s, a.x, a.y)) continue;
          var ns = nextSnake(s, a.x, a.y), nk = skey(ns);
          if (prev.has(nk)) continue;
          prev.set(nk, skey(s)); q.push(ns);
        }
      }
      if (!found) throw new Error("cannot return to pose");
      var path = [], k = tkey;
      while (k !== sk) {
        var parts = k.split("|"), st = [];
        for (var i = 0; i < parts.length; i++) { var xy = parts[i].split(","); st.push({ x: +xy[0], y: +xy[1] }); }
        path.push(st); k = prev.get(k);
      }
      path.reverse();
      for (var i = 0; i < path.length; i++) chain.push(path[i]);
      return chain;
    }
    var snake0 = [{ x: 0, y: -1 }, { x: 1, y: -1 }, { x: 2, y: -1 }, { x: 3, y: -1 }];
    var chain = solve(Int8Array.from(grid0));
    chain = returnToPose(chain, snake0);
    var L = chain.length;
    var duration = STEP_MS * L;
    var total = FLASH_MS + duration;
    var flashPhase = FLASH_MS / total;
    // ---------- cell eat times ----------
    var g2 = Int8Array.from(grid0), cellT = {};
    for (var i = 0; i < L; i++) {
      var h = chain[i][0];
      if (h.x >= 0 && h.y >= 0 && h.x < W && h.y < H) {
        var idx = h.x * H + h.y;
        if (g2[idx] !== 0) { g2[idx] = 0; cellT[h.x + "," + h.y] = i / L; }
      }
    }
    for (var i = 0; i < grid0.length; i++) if (grid0[i] > 0) { var x0 = Math.floor(i / H), y0 = i % H; if (cellT[x0 + "," + y0] === undefined) throw new Error("cell never eaten: " + x0 + "," + y0); }
    // ---------- css ----------
    function percent(x) { return parseFloat((x * 100).toFixed(2)).toString() + "%"; }
    function mergeKeyFrames(kfs) {
      var s = new Map();
      for (var i = 0; i < kfs.length; i++) { var st = kfs[i].style; if (!s.has(st)) s.set(st, []); s.get(st).push(kfs[i].t); }
      var arr = []; s.forEach(function (ts, st) { arr.push({ style: st, ts: ts }); });
      arr.sort(function (a, b) { return a.ts[0] - b.ts[0]; });
      return arr;
    }
    function createAnimation(name, kfs) {
      var merged = mergeKeyFrames(kfs), out = "@keyframes " + name + "{";
      for (var i = 0; i < merged.length; i++) out += merged[i].ts.map(percent).join(",") + "{" + merged[i].style + "}";
      return out + "}";
    }
    var css = [];
    css.push(":root{--cb:#1b1f230a;--cs:purple;--ce:#ebedf0;--c1:#9be9a8;--c2:#40c463;--c3:#30a14e;--c4:#216e39}");
    css.push(".c{shape-rendering:geometricPrecision;fill:var(--ce);stroke-width:1px;stroke:var(--cb);animation:none " + total + "ms linear infinite;width:12px;height:12px}");
    css.push(".s{shape-rendering:geometricPrecision;fill:var(--cs);animation:none linear " + total + "ms infinite}");
    var cellIds = {}, ci = 0;
    for (var x = 0; x < W; x++) for (var y = 0; y < H; y++) {
      var key = x + "," + y, lv = grid0[x * H + y];
      if (lv > 0) {
        var tt = cellT[key], id = "c" + (ci++).toString(36);
        cellIds[key] = id;
        var eatT = flashPhase + tt * (1 - flashPhase);
        var kfs = [];
        for (var b = 0; b <= 6; b++) {
          kfs.push({ t: (b / 6) * flashPhase, style: (b % 2 === 0) ? "fill:var(--c" + lv + ")" : "fill:var(--ce)" });
        }
        kfs.push({ t: eatT - 0.0001, style: "fill:var(--c" + lv + ")" });
        kfs.push({ t: eatT + 0.0001, style: "fill:var(--ce)" });
        kfs.push({ t: 1, style: "fill:var(--ce)" });
        css.push(createAnimation(id, kfs));
        css.push(".c." + id + "{fill:var(--c" + lv + ");animation-name:" + id + "}");
      }
    }
    var snakeParts = [];
    for (var p = 0; p < SNAKE_LEN; p++) snakeParts.push([]);
    for (var i = 0; i < L; i++) for (var p = 0; p < SNAKE_LEN; p++) snakeParts[p].push(chain[i][p]);
    var snakeRects = [];
    for (var p = 0; p < SNAKE_LEN; p++) {
      var dMin = 12 * 0.8, dMax = PITCH * 0.9, iMax = Math.min(4, SNAKE_LEN);
      var u = Math.pow(1 - Math.min(p, iMax) / iMax, 2);
      var size = (1 - u) * dMin + u * dMax;
      var m = (PITCH - size) / 2;
      var r = Math.min(4.5, 4 * size / 12);
      snakeRects.push('<rect class="s s' + p + '" x="' + m.toFixed(1) + '" y="' + m.toFixed(1) + '" width="' + size.toFixed(1) + '" height="' + size.toFixed(1) + '" rx="' + r.toFixed(1) + '" ry="' + r.toFixed(1) + '"/>');
      var pts = [];
      pts.push({ x: snakeParts[p][0].x, y: snakeParts[p][0].y, t: 0 });
      for (var i = 0; i < L; i++) pts.push({ x: snakeParts[p][i].x, y: snakeParts[p][i].y, t: flashPhase + (i / L) * (1 - flashPhase) });
      var filtered = pts.filter(function (u2, i2, arr) {
        if (i2 - 1 < 0 || i2 + 1 >= arr.length) return true;
        var a = arr[i2 - 1], b = arr[i2 + 1];
        return !(Math.abs((a.x + b.x) / 2 - u2.x) < 0.01 && Math.abs((a.y + b.y) / 2 - u2.y) < 0.01);
      });
      var kfs = filtered.map(function (pt) { return { t: pt.t, style: "transform:translate(" + (pt.x * PITCH) + "px," + (pt.y * PITCH) + "px)" }; });
      css.push(createAnimation("s" + p, kfs));
      css.push(".s.s" + p + "{transform:translate(" + (snakeParts[p][0].x * PITCH) + "px," + (snakeParts[p][0].y * PITCH) + "px);animation-name:s" + p + "}");
    }
    var out = [];
    var vbW = (W + 2) * PITCH, vbH = (H + 5) * PITCH;
    out.push('<svg viewBox="-' + PITCH + ' -' + (2 * PITCH) + ' ' + vbW + ' ' + vbH + '" width="' + vbW + '" height="' + vbH + '" xmlns="http://www.w3.org/2000/svg">');
    out.push("<desc>" + word + " eaten by a snake, using the Platane/snk solver. Random word on each reload.</desc>");
    out.push("<style>" + css.join("") + "</style>");
    for (var x = 0; x < W; x++) for (var y = 0; y < H; y++) {
      var key = x + "," + y, cls = "c"; if (cellIds[key]) cls += " " + cellIds[key];
      out.push('<rect class="' + cls + '" x="' + (INSET + x * PITCH) + '" y="' + (INSET + y * PITCH) + '" rx="2" ry="2"/>');
    }
    for (var p = 0; p < snakeRects.length; p++) out.push(snakeRects[p]);
    out.push("</svg>");
    document.getElementById("stage").innerHTML = out.join("\n");
    document.getElementById("label").textContent = word + " / " + (total / 1000).toFixed(1) + "s";
  } catch (e) {
    document.getElementById("err").textContent = "ERROR: " + (e && e.stack ? e.stack : e);
  }
})();