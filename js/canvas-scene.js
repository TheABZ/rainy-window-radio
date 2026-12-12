"use strict";

class RainyWindowScene {
  static palettes = {
    midnight: {
      sky: ["#24213f", "#3d3659", "#67516e", "#ae7783"],
      cloud: ["#292641", "#34304e", "#4d3e5c", "#7b5b75"],
      city: ["#493e5e", "#352e4b", "#222237", "#171923"],
      glass: "#c9b3f7", horizon: "#d48f96", rain: "#c5b9ea",
      lights: ["#e6a37a", "#ffcc91", "#ad86b4", "#ed9e8e", "#b1a7dc"]
    },
    amber: {
      sky: ["#2d2030", "#56333a", "#865044", "#be8059"],
      cloud: ["#362334", "#472a37", "#69413e", "#9d5d49"],
      city: ["#64444a", "#493039", "#312330", "#201923"],
      glass: "#ffbc9f", horizon: "#edab72", rain: "#efbcaa",
      lights: ["#ef9a5c", "#ffd999", "#d08376", "#e0a568", "#fbc389"]
    },
    neon: {
      sky: ["#161532", "#382354", "#64285f", "#b54c8c"],
      cloud: ["#211b41", "#331e4b", "#532757", "#7e346d"],
      city: ["#563062", "#362954", "#252344", "#16172f"],
      glass: "#a7caff", horizon: "#ed70b7", rain: "#bae8ff",
      lights: ["#fc79c3", "#ffd29d", "#a484fd", "#78e8e2", "#c082f8"]
    }
  };

  constructor(canvas, theme, onLightning) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.ctx.imageSmoothingEnabled = false;
    this.width = canvas.width;
    this.height = canvas.height;
    this.onLightning = onLightning;
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    this.rain = 0.65;
    this.flashAt = -Infinity;
    this.nextFlash = performance.now() + this.random(22000, 45000);
    this.drops = Array.from({ length: 250 }, () => this.rainStreak(true));
    this.beads = Array.from({ length: 67 }, () => this.waterBead(true));
    this.skyline = this.createSkyline();
    this.outside = this.createLayer();
    this.room = this.createLayer();
    this.lampOn = true;
    this.steam = [];
    this.setTheme(theme);
    this.paintRoom(this.room.getContext("2d"));
    this.render(performance.now());
    this.tick = this.tick.bind(this);
    requestAnimationFrame(this.tick);
  }

  createLayer() {
    const layer = document.createElement("canvas");
    layer.width = this.width;
    layer.height = this.height;
    return layer;
  }

  random(min, max, rng = Math.random) {
    return min + (max - min) * rng();
  }

  seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // Snap every polygon vertex to the low-resolution drawing grid.
  polygon(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
  }

  createSkyline() {
    const rng = this.seeded(48726);
    const layers = [
      { base: 198, top: 116, min: 12, max: 27, density: 0.28 },
      { base: 209, top: 105, min: 17, max: 39, density: 0.38 },
      { base: 221, top: 121, min: 20, max: 44, density: 0.36 },
      { base: 229, top: 169, min: 22, max: 52, density: 0.31 }
    ];
    return layers.map(({ base, top, min, max, density }, depth) => {
      const buildings = [];
      for (let x = -5; x < this.width; ) {
        const w = Math.round(this.random(min, max, rng));
        const y = top + Math.round(this.random(0, depth === 3 ? 38 : 56, rng));
        const windows = [];
        const xStep = depth < 2 ? 4 : 6;
        const yStep = depth < 2 ? 5 : 7;
        for (let row = y + 7; row < base; row += yStep) {
          for (let column = x + 3; column < x + w - 4; column += xStep) {
            if (rng() < density) {
              windows.push({ x: column, y: row, color: Math.floor(rng() * 5), brightness: rng() });
            }
          }
        }
        buildings.push({ x, y, w, base, windows, roof: 3 + Math.floor(rng() * 7) });
        x += w + Math.round(this.random(depth ? 1 : 0, depth ? 8 : 3, rng));
      }
      return buildings;
    });
  }

  setTheme(theme) {
    this.colors = RainyWindowScene.palettes[theme];
    this.paintOutside(this.outside.getContext("2d"));
  }

  paintOutside(ctx) {
    const c = this.colors;
    const rng = this.seeded(12137);
    const gradient = ctx.createLinearGradient(0, 0, 0, 213);
    c.sky.forEach((color, i) => gradient.addColorStop(i / 3, color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    // Overlapping cloud banks are assembled from flat, stepped pixel bands.
    const clouds = [
      [-35, 22, 209, 37], [76, 31, 205, 36], [227, 13, 254, 47],
      [-29, 65, 277, 32], [182, 59, 259, 38], [289, 89, 187, 27],
      [8, 104, 217, 22], [114, 111, 204, 16]
    ];
    clouds.forEach(([x, y, width, height], i) => {
      const h = Math.round(height / 5);
      for (let row = 0; row < 5; row++) {
        const left = Math.round(this.random(0, width / 4, rng));
        const right = Math.round(this.random(0, width / 4, rng));
        ctx.globalAlpha = 0.49 + row * 0.07;
        ctx.fillStyle = c.cloud[Math.min(3, Math.floor(i / 2) + (row === 4 ? 1 : 0))];
        ctx.fillRect(x + left, y + row * h, width - left - right, h + 1);
      }
      ctx.globalAlpha = 1;
    });

    for (let i = 0; i < 1150; i++) {
      const x = Math.floor(rng() * this.width);
      const y = Math.floor(rng() * 180);
      ctx.globalAlpha = this.random(0.03, 0.14, rng);
      ctx.fillStyle = i % 4 ? c.horizon : c.cloud[0];
      ctx.fillRect(x, y, i % 9 ? 1 : 3, 1);
    }
    ctx.globalAlpha = 1;

    const haze = ctx.createLinearGradient(0, 107, 0, 205);
    haze.addColorStop(0, c.horizon + "00");
    haze.addColorStop(0.65, c.horizon + "37");
    haze.addColorStop(1, c.horizon + "00");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 107, this.width, 98);

    this.skyline.forEach((buildings, depth) => {
      buildings.forEach(({ x, y, w, base, roof, windows }) => {
        ctx.fillStyle = c.city[depth];
        ctx.fillRect(x, y, w, base - y);
        ctx.fillRect(x + 2, y - 2, w - 5, 2);
        ctx.fillRect(x + 4, y - roof, Math.max(4, w - 12), roof);
        ctx.fillStyle = depth ? c.city[depth - 1] : c.cloud[2];
        ctx.globalAlpha = 0.6;
        ctx.fillRect(x + 1, y, w - 2, 1);
        ctx.fillRect(x + 1, y + 3, 2, base - y - 4);
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = "#100f1d";
        ctx.fillRect(x + w - 4, y + 2, 4, base - y - 2);
        for (const win of windows) {
          ctx.globalAlpha = 0.23 + win.brightness * (depth < 2 ? 0.46 : 0.70);
          ctx.fillStyle = c.lights[win.color];
          ctx.fillRect(win.x, win.y, depth < 2 ? 2 : 3, depth < 2 ? 1 + (depth % 2) : 3);
          if (depth > 1 && win.brightness > 0.75) {
            ctx.globalAlpha = 0.22;
            ctx.fillRect(win.x - 1, win.y + 3, 5, 1);
          }
        }
        ctx.globalAlpha = 1;
      });
    });

    ctx.fillStyle = c.city[2];
    ctx.fillRect(295, 63, 2, 61);
    ctx.fillRect(290, 102, 13, 2);
    ctx.fillRect(292, 85, 8, 2);
    ctx.fillRect(293, 95, 6, 8);
    ctx.fillRect(330, 121, 1, 22);
    ctx.fillRect(327, 127, 8, 1);

    const night = ctx.createLinearGradient(0, 170, 0, 225);
    night.addColorStop(0, "#120d1900");
    night.addColorStop(1, "#120d19a8");
    ctx.fillStyle = night;
    ctx.fillRect(0, 170, this.width, 55);
  }

  paintRoom(ctx) {
    ctx.clearRect(0, 0, this.width, this.height);
    const rect = (color, x, y, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    const poly = (color, points) => this.polygon(ctx, color, points);
    const rng = this.seeded(9834);

    // Wood grain, mullions, and a beveled sill in warm reflected lamplight.
    rect("#281925", 0, 0, 20, 256);
    rect("#30202b", 412, 0, 20, 256);
    rect("#4c2d36", 15, 0, 6, 224);
    rect("#15121e", 21, 0, 3, 226);
    rect("#181521", 409, 0, 4, 224);
    rect("#5a3741", 413, 0, 4, 236);
    rect("#211626", 0, 0, 432, 11);
    rect("#623c46", 0, 11, 432, 2);
    rect("#392734", 0, 13, 432, 5);
    rect("#1e1a2a", 0, 18, 432, 2);
    for (const x of [146, 284]) {
      rect("#191521", x - 2, 20, 12, 201);
      rect("#3b2736", x, 20, 8, 201);
      rect("#69424a", x + 1, 20, 2, 201);
      rect("#543644", x + 4, 20, 1, 201);
      rect("#211a2b", x + 7, 20, 2, 201);
      rect("#81525a", x + 1, 213, 5, 4);
    }
    rect("#1c1522", 22, 216, 389, 8);
    rect("#593846", 18, 219, 396, 3);
    poly("#61404a", [[18, 222], [414, 222], [432, 239], [0, 239]]);
    poly("#855354", [[18, 222], [413, 222], [425, 232], [7, 232]]);
    rect("#382430", 0, 239, 432, 17);
    rect("#9a5f58", 0, 239, 432, 2);
    rect("#51313a", 0, 242, 432, 4);
    rect("#211724", 0, 250, 432, 6);

    for (let i = 0; i < 200; i++) {
      const y = 223 + Math.floor(rng() * 16);
      ctx.globalAlpha = 0.13 + rng() * 0.25;
      rect(i % 3 ? "#2b202d" : "#f5aa7a", Math.floor(rng() * 432), y, 2 + Math.floor(rng() * 18), 1);
    }
    ctx.globalAlpha = 1;

    if (this.lampOn) {
      const glow = ctx.createRadialGradient(74, 154, 3, 74, 154, 109);
      glow.addColorStop(0, "#ffc17580");
      glow.addColorStop(0.33, "#f4ad6153");
      glow.addColorStop(0.72, "#f99d4720");
      glow.addColorStop(1, "#ed844000");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 45, 184, 211);
      const wash = ctx.createRadialGradient(73, 222, 5, 73, 222, 78);
      wash.addColorStop(0, "#ffc1838e");
      wash.addColorStop(1, "#ff995000");
      ctx.fillStyle = wash;
      ctx.fillRect(0, 219, 165, 21);
    }

    poly("#32222a", [[43, 232], [54, 227], [87, 227], [102, 232], [88, 235], [49, 235]]);
    poly("#684045", [[52, 227], [62, 223], [82, 223], [91, 227], [91, 230], [52, 230]]);
    rect("#ae6c55", 56, 226, 30, 2);
    rect("#58363d", 69, 157, 7, 68);
    rect("#d99567", 70, 155, 2, 70);
    rect("#866053", 73, 155, 2, 69);
    rect("#573540", 70, 116, 6, 5);
    rect("#d39163", 71, 115, 3, 3);
    poly("#3f2c34", [[60, 120], [86, 120], [87, 124], [91, 124], [91, 129], [95, 129], [95, 135], [101, 135], [101, 142], [107, 142], [107, 151], [38, 151], [38, 146], [43, 146], [43, 139], [47, 139], [47, 133], [51, 133], [51, 127], [56, 127], [56, 123], [60, 123]]);
    poly(this.lampOn ? "#e6a064" : "#62434a", [[61, 122], [84, 122], [84, 126], [88, 126], [88, 131], [92, 131], [92, 137], [98, 137], [98, 144], [104, 144], [104, 150], [41, 150], [41, 147], [46, 147], [46, 141], [50, 141], [50, 135], [54, 135], [54, 129], [59, 129], [59, 125], [61, 125]]);
    poly(this.lampOn ? "#ffc484" : "#765057", [[62, 124], [79, 124], [88, 149], [48, 149]]);
    poly(this.lampOn ? "#ffda99" : "#805a5e", [[68, 124], [75, 124], [79, 149], [59, 149]]);
    rect("#ac6d55", 38, 150, 69, 3);
    rect(this.lampOn ? "#ffda9a" : "#69444b", 45, 153, 55, 2);
    rect(this.lampOn ? "#fff0b7" : "#79525a", 64, 154, 18, 2);
    rect("#9f624d", 52, 155, 40, 2);

    // A closed book under the cup and a small plant catch the edge of the light.
    poly("#332530", [[310, 231], [321, 225], [361, 225], [370, 231], [363, 235], [315, 235]]);
    poly("#653d4e", [[313, 227], [322, 221], [362, 221], [369, 227], [362, 231], [314, 231]]);
    rect("#b78378", 318, 228, 42, 2);
    rect("#e7ab90", 322, 228, 22, 1);
    rect("#452c3e", 314, 231, 49, 2);

    poly("#372732", [[328, 204], [353, 204], [353, 223], [349, 227], [332, 227], [328, 222]]);
    rect("#623d48", 330, 206, 20, 15);
    rect("#8a5660", 330, 207, 4, 12);
    rect("#4b3143", 348, 208, 4, 15);
    rect("#c58979", 329, 203, 23, 2);
    rect("#251c2b", 332, 204, 17, 2);
    rect("#513443", 353, 207, 6, 2);
    rect("#513443", 357, 208, 3, 9);
    rect("#513443", 352, 217, 6, 2);
    rect("#a16b68", 353, 208, 4, 1);
    rect("#945968", 358, 209, 1, 5);

    poly("#292833", [[387, 211], [410, 211], [407, 228], [391, 228]]);
    rect("#74515a", 389, 212, 18, 2);
    rect("#503745", 392, 215, 3, 11);
    rect("#3d5050", 397, 187, 2, 24);
    rect("#597468", 400, 178, 2, 19);
    poly("#384847", [[398, 200], [389, 192], [381, 186], [388, 185], [394, 189], [398, 195]]);
    poly("#607060", [[400, 192], [401, 181], [407, 175], [412, 175], [408, 183]]);
    poly("#445b53", [[400, 202], [410, 189], [418, 187], [415, 192], [409, 197]]);
    poly("#465c54", [[398, 190], [391, 179], [392, 172], [397, 176], [401, 183]]);
    rect("#77917a", 406, 178, 4, 1);
    rect("#658271", 388, 187, 4, 1);
  }

  toggleLamp() {
    this.lampOn = !this.lampOn;
    this.paintRoom(this.room.getContext("2d"));
    return this.lampOn;
  }

  burstSteam() {
    const now = performance.now();
    this.steam = Array.from({ length: 42 }, (_, index) => ({
      x: this.random(333, 348),
      drift: this.random(-4, 9),
      speed: this.random(13, 23),
      phase: this.random(0, Math.PI * 2),
      life: this.random(1.2, 2.35),
      start: now + index * 12
    }));
  }

  rainStreak(initial = false) {
    return {
      x: this.random(0, this.width + 40),
      y: initial ? this.random(0, this.height) : this.random(-30, -3),
      length: this.random(5, 18),
      speed: this.random(67, 177),
      alpha: this.random(0.11, 0.43)
    };
  }

  waterBead(initial = false) {
    return {
      x: this.random(26, this.width - 25),
      y: initial ? this.random(19, 217) : this.random(19, 93),
      speed: this.random(2, 11),
      size: Math.random() < 0.3 ? 2 : 1,
      phase: this.random(0, Math.PI * 2)
    };
  }

  triggerLightning({ manual = false } = {}) {
    if (!manual && this.reducedMotion.matches) return;
    const now = performance.now();
    if (now - this.flashAt < 1550) return;
    this.flashAt = now;
    this.flashX = Math.floor(this.random(182, 386));
    this.nextFlash = now + this.random(28000, 61000);
    const delay = manual ? this.random(0.6, 1.0) : this.random(0.9, 3.1);
    this.onLightning(delay, (this.flashX / this.width - 0.5) * 1.6, manual);
  }

  tick(now) {
    const dt = Math.min((now - (this.lastFrame ?? now)) / 1000, 0.05);
    this.lastFrame = now;
    if (now > this.nextFlash) {
      this.nextFlash = now + this.random(28000, 61000);
      this.triggerLightning();
    }
    if (!this.reducedMotion.matches) {
      this.drops.forEach((drop, i) => {
        drop.y += drop.speed * dt;
        drop.x -= drop.speed * dt * 0.34;
        if (drop.y > 225 || drop.x < -20) this.drops[i] = this.rainStreak();
      });
      this.beads.forEach((bead, i) => {
        bead.y += bead.speed * dt * (0.28 + 0.72 * Math.sin(now / 820 + bead.phase) ** 4);
        if (bead.y > 217) this.beads[i] = this.waterBead();
      });
    }
    this.render(now);
    requestAnimationFrame(this.tick);
  }

  render(now) {
    const ctx = this.ctx;
    const c = this.colors;
    ctx.drawImage(this.outside, 0, 0);

    const towerOn = this.reducedMotion.matches || now % 2700 < 850;
    if (towerOn) {
      ctx.fillStyle = "#e3658270";
      ctx.fillRect(293, 61, 6, 6);
      ctx.fillStyle = "#ff9b9f";
      ctx.fillRect(295, 62, 2, 2);
      ctx.fillRect(330, 121, 1, 1);
    }

    const elapsed = now - this.flashAt;
    if (elapsed >= 0 && elapsed < 820) {
      const flash = (1 - elapsed / 820) ** 2;
      ctx.fillStyle = c.glass;
      ctx.globalAlpha = flash * (this.reducedMotion.matches ? 0.19 : 0.55);
      ctx.fillRect(0, 0, this.width, 224);
      if (elapsed < 190 && !this.reducedMotion.matches) {
        const x = this.flashX;
        ctx.globalAlpha = flash * 0.95;
        this.polygon(ctx, "#fff0ff", [[x + 12, 27], [x + 14, 28], [x + 4, 52], [x + 10, 52], [x - 4, 76], [x + 4, 56], [x - 1, 56]]);
      }
    }

    const count = Math.round(this.drops.length * this.rain);
    ctx.fillStyle = c.rain;
    for (let i = 0; i < count; i++) {
      const drop = this.drops[i];
      ctx.globalAlpha = drop.alpha;
      for (let y = 0; y < drop.length; y += 3) {
        ctx.fillRect(Math.floor(drop.x - y / 3), Math.floor(drop.y + y), 1, 3);
      }
    }
    for (let i = 0; i < Math.round(this.beads.length * this.rain); i++) {
      const bead = this.beads[i];
      const x = Math.floor(bead.x);
      const y = Math.floor(bead.y);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#171624";
      ctx.fillRect(x, y, bead.size + 1, bead.size + 2);
      ctx.globalAlpha = 0.43;
      ctx.fillStyle = c.glass;
      ctx.fillRect(x, y + 1, bead.size, 1);
      ctx.globalAlpha = 0.2;
      ctx.fillRect(x, y - bead.size * 2, 1, bead.size * 2 + 1);
    }

    ctx.globalAlpha = 1;
    ctx.drawImage(this.room, 0, 0);
    const clock = this.reducedMotion.matches ? 0 : now;
    ctx.fillStyle = "#ffd0ba";
    for (let i = 0; i < 26; i++) {
      const distance = i * 1.25;
      const x = Math.sin(clock / 660 - distance / 5) * (1.2 + distance / 10);
      ctx.globalAlpha = (1 - i / 26) * 0.39;
      ctx.fillRect(340 + Math.floor(x), 202 - Math.floor(distance), i < 12 ? 1 : 2, 1);
    }
    this.steam = this.steam.filter(particle => now - particle.start < particle.life * 1000);
    this.steam.forEach((particle, index) => {
      const age = (now - particle.start) / 1000;
      if (age < 0) return;
      const motion = this.reducedMotion.matches ? 0.28 : age;
      const x = particle.x + particle.drift * motion + Math.sin(particle.phase + motion * 3) * 3;
      const y = 202 - particle.speed * motion - (this.reducedMotion.matches ? index % 8 : 0);
      ctx.globalAlpha = Math.min(1, age * 9) * (1 - age / particle.life) * 0.65;
      ctx.fillRect(Math.floor(x), Math.floor(y), 2, 1 + (index % 2));
    });
    ctx.globalAlpha = 1;
  }
}
