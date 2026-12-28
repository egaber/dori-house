"""Shared folders. Downloads and intermediate files stay out of the repository."""
import os,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OUT=os.environ.get('DORI_PLANT_OUT') or str(HERE.parents[1]/'src'/'assets')
CACHE=Path(os.environ.get('DORI_PLANT_CACHE',Path.home()/'.cache'/'dori-plants'))
for d in ('ph','hi','leaves','ground','surf','work'): (CACHE/d).mkdir(parents=True,exist_ok=True)
os.chdir(CACHE)
SIMPLIFY=str(HERE/'simplify.mjs')
