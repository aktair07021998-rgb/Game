// Deterministic bounded world-pack partitions, independent of browser.
export function shardPlan(z,sx,sy,side=16){
 if(!Number.isInteger(z)||z<2||z>11||!Number.isInteger(side)||side<1||side>16||(side&(side-1))!==0)throw Error('Invalid LOD or shard side');
 const n=2**z,span=Math.min(side,n),width=n/span;
 if(!Number.isInteger(sx)||!Number.isInteger(sy)||sx<0||sy<0||sx>=width||sy>=width)throw Error('Invalid shard coordinates');
 const tiles=[];for(let y=sy*span;y<(sy+1)*span;y++)for(let x=sx*span;x<(sx+1)*span;x++)tiles.push({z,x,y,key:z+'/'+x+'/'+y});
 return {id:z+'/'+sx+'/'+sy,side:span,tiles};
}
export function levelPlan(z,side=16){const n=2**z;if(!Number.isInteger(z)||z<2||z>11||!Number.isInteger(side)||side<1||side>16||(side&(side-1))!==0)throw Error('Invalid level');const width=n/Math.min(side,n);return {z,width,shards:width*width,tiles:n*n};}
export function validateIndex(index){if(index?.schema!=='tu3-shard-v1'||index.style!=='biome1'||!Array.isArray(index.tiles))throw Error('Invalid index');const [z,x,y]=index.id.split('/').map(Number),expected=shardPlan(z,x,y,index.side);if(expected.tiles.length!==index.tiles.length)throw Error('Incomplete shard');let offset=0;for(let i=0;i<index.tiles.length;i++){const t=index.tiles[i];if(t.key!==expected.tiles[i].key||t.offset!==offset||!Number.isSafeInteger(t.bytes)||t.bytes<=0||!/^([a-f0-9]{64})$/.test(t.sha256))throw Error('Invalid tile index');offset+=t.bytes;}if(offset!==index.bytes||!/^([a-f0-9]{64})$/.test(index.sha256))throw Error('Invalid shard length/hash');return true;}
