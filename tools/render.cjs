/* npm install --no-save @napi-rs/canvas · ffmpeg on PATH */
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{once}=require('node:events');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {treeSpec}=require('../tree.js'),{createShow}=require('../engine.js');
const argv=process.argv.slice(2),cmd=argv[0]||'still',name=treeSpec.ice?'aurora-fir':'rose-nebula';
const base=path.join(__dirname,'..'),w=+(argv[2]||1920),h=+(argv[3]||1080);
const out=path.resolve(argv[1]||name+(cmd==='film'?'.mp4':'.jpg'));
const asset=file=>path.join(base,'media',file);
(async()=>{
 const art={};
 for(const n of ['sign',treeSpec.ice?'lake':'greeting'])art[n]=await loadImage(asset(n+'.png'));
 const show=createShow(createCanvas,art,treeSpec,w,h,Number(process.env.QUALITY)||1);
 console.log(name,w,h,show.count,'particles');
 if(cmd==='still'){
    console.time('frame');
    const a=show.paint(Number(argv[4])||0,{scatter:Number(argv[5])||0,spin:Number(argv[6])||0});
    console.timeEnd('frame');fs.writeFileSync(out,a.toBuffer('image/jpeg',97));return;
 }
 if(cmd==='bench'){
    for(let i=0;i<20;i++){console.time('frame');show.paint(i*.4);console.timeEnd('frame'); if(i%4===0)console.log(Math.round(process.memoryUsage().rss/1e6),'MB')}
    return
 }
 if(cmd!=='film')throw Error('Use still, film or bench');
 const fps=+(argv[4]||30),total=16*fps;
 const args=['-hide_banner','-loglevel','error','-y','-xerror','-f','rawvideo','-pix_fmt','rgba','-framerate',String(fps),'-s',w+'x'+h,'-i','pipe:0','-i',process.env.SCORE||asset('score.mp3'),'-t','16','-vf','scale=out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-preset','veryfast','-threads','3','-crf',process.env.CRF||'16','-c:a','aac','-b:a','224k','-movflags','+faststart',out];
 const ff=spawn(process.env.FFMPEG||'ffmpeg',args,{stdio:['pipe','ignore','inherit'],windowsHide:true});
 const ended=once(ff,'close');ff.stdin.on('error',e=>{console.error(e.message);process.exitCode=1});
 for(let i=0;i<total;i++){
    const a=show.paint(i/fps);
    if(!ff.stdin.write(a.data()))await once(ff.stdin,'drain');
    if(i%fps===0){console.log(i+'/'+total,Math.round(process.memoryUsage().rss/1e6),'MB');global.gc?.()}
 }
 ff.stdin.end();
 if((await ended)[0])throw Error('FFmpeg failed')
})().catch(err=>{console.error(err);process.exitCode=1})
