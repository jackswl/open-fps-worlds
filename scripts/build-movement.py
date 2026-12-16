import base64
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parents[1]
build = root/'.cache/movement'
build.mkdir(parents=True, exist_ok=True)
archive = zipfile.ZipFile(Path(sys.argv[1]).expanduser())
prefix = 'Kisak-Strike-master/game/shared/'

def read(path, digest):
    text = archive.read(prefix + path).decode('utf8','replace').replace('\r\n','\n')
    if hashlib.sha256(text.encode()).hexdigest() != digest:
        raise ValueError(f'{path} changed. Review extraction ranges before building.')
    return text.splitlines()

cs = read('cstrike15/cs_gamemovement.cpp','2a54ab1eea115be7531b9154579c9381aaa57b1ea37449aed95fa3ad81153bd9')
base = read('gamemovement.cpp','d2ab5042bcb65dcfce1e6dfbe77fd3eb038f184e4594cf3a9c89a414b55323db')
vars = read('movevars_shared.cpp','aa9d3f68ffa475231f5a42694962e65d56c0a4ab11e6f1ec350c62ba7747813d')
defs = read('cstrike15/cs_shareddefs.cpp','2bbc614409274d3711ea34b6868fe701a9ee8c1e1c7291c357533eafeba5722d')
out = []

def take(lines, *ranges):
    file = 'cs_gamemovement.cpp' if lines is cs else 'gamemovement.cpp'
    for start,end in ranges:
        out.append(f'#line {start} "{file}"')
        out.extend(lines[start-1:end])

defaults = dict(re.findall(r'ConVar\s+(sv_\w+)\s*\(\s*"\w+"\s*,\s*"([.\d]+)"','\n'.join(cs+vars)))
defaults['sv_gravity'] = vars[17].split('"')[1]
for k in ('accelerate','accelerate_use_weapon_speed','airaccelerate','stopspeed','friction',
          'staminajumpcost','staminalandcost','staminarecoveryrate','staminamax','gravity',
          'timebetweenducks','jump_impulse','stepsize','enablebunnyhopping','autobunnyhopping','bounce'):
    out.append('constexpr Setting sv_'+k+'{'+defaults['sv_'+k]+'};')
for line in defs+cs:
    if re.match(r'const float CS_PLAYER_(SPEED_(DUCK|WALK)_MODIFIER|DUCK_SPEED_IDEAL)\b|#define\s+(STAMINA_RANGE|get_sv_crouch_spam_penalty|SV_ACCELERATE_EXPONENT(_TIME)?|BUNNYJUMP_MAX_SPEED_FACTOR)\b',line):
        out.append(line)
take(base,(33,33),(86,87))
out.append(cs[106].strip().replace('float GetDuckSpeedModifier','float CCSGameMovement::GetDuckSpeedModifier'))
take(base,(1490,1509),(1758,1860),(1865,1932),(1937,1953),(1960,2001),
     (2006,2052),(2114,2145),(2150,2282),(2850,3115),(3506,3543),(4707,4723))
take(cs,(149,164),(432,448),(603,622),(829,959),(1234,1248))
take(cs,(169,170),(175,189),(199,202),(220,220),(231,252),(257,259),(283,311))
out.append('}')
take(cs,(581,592),(594,594),(627,628),(680,681),(693,711),(726,726),(741,772),(785,787))
take(cs,(964,978),(1070,1188),(1230,1231),(1251,1397))
out.append('}')
take(base,(2287,2292),(2346,2396),(2410,2410))
(build/'upstream.inc').write_text('\n'.join(out)+'\n')
zig = os.getenv('ZIG') or shutil.which('zig') or str(root/'.cache/toolchain/ziglang/zig')
binary = build/'movement.wasm'
env = dict(os.environ,ZIG_GLOBAL_CACHE_DIR=str(build/'zig-cache'),ZIG_LOCAL_CACHE_DIR=str(build/'local-cache'))
subprocess.run([zig,'c++','-target','wasm32-freestanding','-std=c++17','-fno-exceptions',
    '-fno-rtti','-ffp-contract=off','-nostdlib','-Oz','-I',str(build),str(root/'movement/station.cpp'),
    '-Wl,--no-entry','-Wl,--export-memory','-Wl,--strip-all','-o',str(binary)],env=env,check=True)
wasm = binary.read_bytes()
data = base64.b64encode(wasm).decode()
(root/'src/movement-wasm.ts').write_text(
    'export const wasm = \''+data+'\'\n')
print('Built',len(wasm),'bytes from',len(out),'selected source lines')
