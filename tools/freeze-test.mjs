import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import test from "node:test";
import { createFrame, createFx, painterFor } from "pixelfx";
import * as tendrils from "pixelfx/fx/shadow/shadow-tendrils";

test("summoning in the bamboo grove emits finite lines on both layers", () => {
  const frame = createFrame(208, 130);
  const painter = painterFor(frame);
  const line = painter.line;
  for (const seed of [66, 89, 187, 69]) {
    const fx = createFx(tendrils, { seed, x: 104, y: 106 });
    // Fail before the invalid endpoint can trap the rasterizer.
    painter.line = function (x0, y0, x1, y1, ...style) {
      assert.ok(
        [x0, y0, x1, y1].every(Number.isFinite),
        "invalid segment at seed " +
          seed +
          " time " +
          fx.t +
          " (" +
          [x0, y0, x1, y1] +
          ")",
      );
      return line.call(this, x0, y0, x1, y1, ...style);
    };
    while (!fx.done()) {
      fx.update(2.25 / 60);
      fx.draw(frame);
    }
    assert.ok(frame.color.some(Boolean));
  }
});
test("bad endpoints abort before the first write and the next line still draws", () => {
  const frame = createFrame(8, 8);
  const p = painterFor(frame),
    put = p.put;
  // Bound work even if a regression would otherwise hang the test process.
  p.put = function () {
    assert.fail("rasterizer tried to write an invalid segment");
  };
  p.line(NaN, -3, NaN, -3, 0xffffffff);
  p.line(1, 2, Infinity, 4, 0xffffffff);
  p.place(NaN, 0);
  p.line(1, 2, 3, 4, 0xffffffff);
  p.reset();
  p.put = put;
  p.line(1, 2, 3, 2, 0xffffffff);
  assert.deepEqual(
    [...frame.color.slice(16, 21)],
    [0, 0xffffffff, 0xffffffff, 0xffffffff, 0],
  );
});

// An in-process timeout cannot interrupt a synchronous raster loop.
for (const [name, draw] of Object.entries({
  glow: "p.glow(0,0,Infinity,white)",
  glowLine: "p.glowLine(0,0,4,4,Infinity,white)",
  glowRing: "p.glowRing(0,0,Infinity,2,white)",
  rect: "p.rect(0,0,Infinity,2,white)",
  line: "p.line(-1e12,2,1e12,2,white)",
  time: "fx.update(Infinity);fx.update(NaN);fx.update(-1)",
  backlog: `let steps = 0;
    const paused = createFx({meta:{duration:1}, update(dt){
      assert.ok(dt <= 1/120);
      if (++steps > 1200) throw Error("unbounded catch-up");
    }});
    paused.update(1e12);
    assert.ok(paused.done());`,
}))
  test(name + " cannot stall a frame on malformed or excessive input", () => {
    const result = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
 import {createFrame,painterFor,createFx} from "pixelfx";
 import * as tendrils from "pixelfx/fx/shadow/shadow-tendrils";
 import assert from "node:assert/strict";
 const frame=createFrame(8,8),p=painterFor(frame),fx=createFx(tendrils),white=0xffffffff;
 ${draw};
 assert.equal(fx.t,0);
 fx.update(1/60);
 assert.ok(fx.t>0);
 assert.ok(!frame.light.some(Boolean));
 assert.equal(frame.color.filter(Boolean).length,${name === "line" ? 8 : 0});
 p.rect(0,0,1,1,white);
 assert.equal(frame.color[0],white);
 `,
      ],
      { timeout: 1500, killSignal: "SIGKILL" },
    );
    assert.equal(
      result.status,
      0,
      result.error?.message || result.stderr.toString(),
    );
  });
