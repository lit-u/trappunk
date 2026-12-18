(function(root,factory){const v=factory();if(typeof module==="object"&&module.exports)module.exports=v;else root.TrapPhotoResizer=v;})(globalThis,function(){
 "use strict";
 const MAX_BYTES=40000,MAX_WIDTH=600,MAX_HEIGHT=400,MAX_INPUT=40*1024*1024,MAX_PIXELS=48_000_000;
 function fit(w,h,maxW=MAX_WIDTH,maxH=MAX_HEIGHT){
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||w*h>MAX_PIXELS)throw Error("photo_dimensions");
  const scale=Math.min(1,maxW/w,maxH/h);
  return {width:Math.max(1,Math.floor(w*scale)),height:Math.max(1,Math.floor(h*scale))};
 }
 async function compress(w,h,encode){
  const first=fit(w,h);
  for(const scale of [1,.85,.7,.55,.4,.3,.2]){
   const dims=fit(first.width,first.height,Math.max(1,Math.floor(first.width*scale)),Math.max(1,Math.floor(first.height*scale)));
   for(const quality of [.84,.72,.60,.48,.36,.25]){
    const blob=await encode(dims.width,dims.height,quality);
    if(blob&&blob.type==="image/jpeg"&&blob.size>0&&blob.size<=MAX_BYTES)return {...dims,blob};
   }
  }
  throw Error("photo_size");
 }
 async function resize(file){
  if(!file||!Number.isFinite(file.size)||file.size<1||file.size>MAX_INPUT)throw Error("photo_input");
  // Browser decoder: no network or object URL. No original file is persisted.
  if(typeof createImageBitmap!=="function")throw Error("photo_format");
  let bitmap;
  try{bitmap=await createImageBitmap(file,{imageOrientation:"from-image"});}catch{throw Error("photo_format");}
  const canvas=document.createElement("canvas");
  try{
   return await compress(bitmap.width,bitmap.height,(w,h,q)=>{
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("photo_format");
    ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);ctx.drawImage(bitmap,0,0,w,h);
    return new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",q));
   });
  }finally{bitmap.close();canvas.width=1;canvas.height=1;}
 }
 async function resizeSquare(file){
  if(!file||!Number.isFinite(file.size)||file.size<1||file.size>MAX_INPUT)throw Error("photo_input");
  let bitmap;try{bitmap=await createImageBitmap(file,{imageOrientation:"from-image"});}catch{throw Error("photo_format");}
  const canvas=document.createElement("canvas");
  try{
   fit(bitmap.width,bitmap.height);const side=Math.min(bitmap.width,bitmap.height),size=Math.min(320,side);
   return await compress(size,size,(w,h,q)=>{
    canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("photo_format");
    ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,w,h);
    return new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",q));
   });
  }finally{bitmap.close();canvas.width=1;canvas.height=1;}
 }
 return {MAX_BYTES,MAX_WIDTH,MAX_HEIGHT,fit,compress,resize,resizeSquare};
});
