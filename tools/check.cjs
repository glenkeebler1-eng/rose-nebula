const assert = require('node:assert/strict');
const path = require('node:path');
const {createCanvas, loadImage} = require('@napi-rs/canvas');
const {treeSpec} = require('../tree.js');
const {createShow} = require('../engine.js');

async function check() {
  const art = {};
  for (const id of ['sign', treeSpec.ice ? 'lake' : 'greeting']) {
    art[id] = await loadImage(path.join(__dirname, '../media', id + '.png'));
  }
  for (const [w, h] of [[640,360],[360,640]]) {
    const show = createShow(createCanvas,art,treeSpec,w,h,.52);
    const frame = (t, options) => Buffer.from(show.paint(t, options).data());
    const start = frame(0);
    function delta(a,b) {
      let d=0;
      for(let i=0;i<a.length;i+=4) d+=Math.abs(a[i+1]-b[i+1]);
      return d/(w*h);
    }
    assert.ok(show.count>80000);
    assert.ok(delta(start,frame(4))>.5, 'Time must animate the scene');
    assert.ok(delta(start,frame(0,{scatter:1}))>1, 'Scatter must disperse the tree');
    assert.ok(delta(start,frame(0,{spin:1.55}))>.35, 'Rotation must change the view');
    assert.ok(delta(start,frame(0,{zoom:1.2}))>1, 'Zoom must change the view');
    assert.ok(start.equals(frame(16)), 'Frame 0 must match the next loop');
    console.log(w,h,show.count,'particles - ok');
  }
}
check().catch(e=>{console.error(e);process.exitCode=1});
