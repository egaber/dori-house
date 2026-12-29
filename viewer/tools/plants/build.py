"""Rebuild every garden asset. Needs Python with numpy, scipy and Pillow, and Node with meshoptimizer 0.24."""
import subprocess,sys
from paths import HERE
for step in ('fetch','crowns','grow','herbs','pack','surfaces','ivywall'): print('==',step,flush=True);subprocess.run([sys.executable,str(HERE/f'{step}.py')],check=True)
