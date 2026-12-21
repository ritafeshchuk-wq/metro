"""Normalize numbers with language-specific forms before recording."""
import json,re,sys
from pathlib import Path
from num2words import num2words
from unicodedata import digit
inp,out=map(Path,sys.argv[1:3])
locale=inp.stem
lang=locale.split('-')[0]
def ru_ordinal(n):return num2words(n,lang='ru',to='ordinal')
def ru_in_year(n):
    w=ru_ordinal(n)
    return w[:-6]+'третьем' if w.endswith('третий') else w[:-2]+('ем' if w.endswith('ий') else 'ом')
def adjust(s):
    if lang=='ru':
        s=re.sub(r'\bв\s*(\d{4})\s*году',lambda m:'в '+ru_in_year(int(m[1]))+' году',s,flags=re.I)
        s=re.sub(r'Год открытия:\s*(\d{4})',lambda m:'Год открытия: '+ru_ordinal(int(m[1])),s,flags=re.I)
        s=re.sub(r'\b(\d{1,3})-я\b',lambda m:ru_ordinal(int(m[1]))[:-2]+'ая',s)
    if lang in ('ru','ar','tr','en','fr'):
        s=re.sub(r'\d+',lambda m:num2words(int(''.join(str(digit(x)) for x in m[0])),lang=lang),s)
    return s
data=json.loads(inp.read_text())
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps({k:adjust(v) for k,v in data.items()},ensure_ascii=False))
