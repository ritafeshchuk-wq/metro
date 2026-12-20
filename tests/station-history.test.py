from pathlib import Path
import runpy
script=runpy.run_path(str(Path(__file__).resolve().parents[1]/'content/build-station-history.py'))
ord=script['ordinal'];date=script['dated']
assert ord(1904)=='тысяча девятьсот четвёртом'
assert ord(2016)=='две тысячи шестнадцатом'
assert ord(2000)=='двухтысячном'
assert ord(1860,True)=='тысяча восемьсот шестидесятого'
assert date('1935-05-15')[2]=='Открылась пятнадцатого мая тысяча девятьсот тридцать пятого года.'
assert date('')[1]=='Дата открытия уточняется.'
print('Date inflection tests passed')
speak=script['normalize_spoken']
assert speak('Около 43 метров.'.lower())=='около сорока трёх метров.'
assert speak('на глубине около 31 метра')=='на глубине около тридцати одного метра'
assert speak('«57-я улица / 7-я авеню»')=='«пятьдесят седьмая улица, седьмая авеню»'
assert speak('в 1904 году')=='в тысяча девятьсот четвёртом году'
assert speak('линии 9 и номер 14')=='линии номер девять и номер четырнадцать'
assert speak('Ту-144 у МКАД')=='Ту сто сорок четыре у эм ка а дэ'
try:
    speak('Без контекста 42')
except ValueError: pass
else: raise AssertionError('Unexpanded numbers must fail the build')
print('Spoken normalization tests passed')
assert speak('за МКАД, в Красногорске')=='за Московской кольцевой автодорогой, в Красногорске'
