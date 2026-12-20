/* Offline portrait loop for mobile wallpapers. No interface, audio or signature. */
const path=require('node:path'),fs=require('node:fs');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {createShow}=require('../engine.js'),{treeSpec}=require('../tree.js');
const dir=path.resolve(process.argv[2]||'.'),w=1080,h=2340;
async function wallpaper(){
  const show=createShow(createCanvas,{},treeSpec,w,h,1);
  const out=path.join(dir,'玫瑰星环.mp4');
  fs.mkdirSync(dir,{recursive:true});
  const ff=spawn(process.env.FFMPEG||'ffmpeg',['-hide_banner','-v','error','-y','-xerror','-f','rawvideo','-pix_fmt','rgba','-framerate','30','-s',w+'x'+h,'-i','pipe:0','-an','-vf','scale=out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','fast','-threads','3','-crf','18','-maxrate','25M','-bufsize','44M','-movflags','+faststart',out],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const end=once(ff,'close');ff.stdin.on('error',e=>{console.error(e.message);process.exitCode=1});
  for(let i=0;i<480;i++){
     const canvas=show.paint(i/30,{sign:false,greeting:false,center:.526,zoom:1.074,hero:1.14});
     if(i===365)fs.writeFileSync(path.join(dir,'玫瑰星环.jpg'),canvas.toBuffer('image/jpeg',98));
     if(!ff.stdin.write(canvas.data()))await once(ff.stdin,'drain');
     if(i%60===0){console.log(i+'/480');global.gc?.()}
  }
  ff.stdin.end();if((await end)[0])throw Error('FFmpeg failed')
}
wallpaper().catch(err=>{console.error(err);process.exitCode=1})
