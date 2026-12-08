#!/usr/bin/env python3
"""Build a versioned offline DEM pack; run explicitly, never at game startup.
Requires Python 3 and Pillow. Example: python tools/build_resources.py --max-zoom 3
Downloads original Terrarium PNGs without altering encoded heights. The browser
renders the same palette as network tiles, so biome rendering stays consistent.
"""
import argparse,json, pathlib, urllib.request, concurrent.futures, time
from PIL import Image
from io import BytesIO
BASE=pathlib.Path(__file__).resolve().parents[1]/"assets"/"terrain"
URL="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
def fetch(job):
    z,x,y=job
    key=f"{z}/{x}/{y}"
    path=BASE/"dem"/f"{key}.png"
    path.parent.mkdir(parents=True,exist_ok=True)
    for attempt in range(3):
        try:
            if path.exists():
                raw=path.read_bytes()
            else:
                with urllib.request.urlopen(URL.format(z=z,x=x,y=y),timeout=30) as r:
                    raw=r.read(2*1024*1024)
            with Image.open(BytesIO(raw)) as im:
                if im.size!=(256,256): raise ValueError("Invalid DEM dimensions")
                im.verify()
            if not path.exists():
                temp=path.with_suffix(".tmp");temp.write_bytes(raw);temp.replace(path)
            return key,"./assets/terrain/dem/"+key+".png"
        except Exception:
            if path.exists():path.unlink()
            if attempt==2: raise
            time.sleep(2**attempt)
def main():
    p=argparse.ArgumentParser();p.add_argument("--max-zoom",type=int,default=2,choices=range(2,5));args=p.parse_args()
    jobs=[(z,x,y) for z in range(2,args.max_zoom+1) for y in range(2**z) for x in range(2**z)]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex: tiles=dict(ex.map(fetch,jobs))
    BASE.mkdir(parents=True,exist_ok=True)
    temp=BASE/"manifest.tmp";temp.write_text(json.dumps({"revision":"tu1-v1","kind":"terrarium-dem","tiles":tiles},separators=(",",":")));temp.replace(BASE/"manifest.json")
    print(f"Prepared {len(tiles)} DEM tiles")
if __name__=="__main__":main()
