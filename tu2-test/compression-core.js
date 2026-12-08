(()=>{'use strict';let count=0,bytes=0,pngFallback=0;
async function encode(canvas){let blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.88));if(!blob||blob.type!=='image/webp'){pngFallback++;blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));}if(blob){count++;bytes+=blob.size;}return blob;}
window.MapCompression={encode,stats:()=>({count,bytes,pngFallback})};window.GameSystem?.register('Compression Core',window.MapCompression.stats);
})();