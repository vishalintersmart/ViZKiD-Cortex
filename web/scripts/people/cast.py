"""Who works in the office. Edit a person here, rebuild, then raise FILES in web/src/scripts/office/bodies.js.

Needs Python with numpy and Pillow, and two downloads outside this repo:
  npm pack ara3d-data                                             -> PEOPLE_DATA=<unpacked>/package/assets
  git clone --depth 1 https://github.com/makehumancommunity/makehuman -> MAKEHUMAN_TARGETS=<clone>/makehuman/data/targets
Run: python web/scripts/people/cast.py
"""
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from build import *
O=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/people'); os.makedirs(O,exist_ok=True)
C={
 'you':dict(sex='male',race={'caucasian':.62,'asian':.2,'african':.18},age=.06,muscle=.12,height=-.02,skin='young_caucasian_male2',skintint='#c9a68c',eyes='darkbrown',eyebrows='eyebrow009',eyelashes='eyelashes01',hair='short01',hairtint='#241a15',outfit='male_casualsuit01',shoes='shoes01',morph={'nose/nose-hump-incr':.25,'chin/chin-width-incr':.25,'mouth/mouth-angles-up':.55,'head/head-oval':.3,'nose/nose-scale-horiz-incr':.15}),
 'a1':dict(sex='male',race={'caucasian':.55,'asian':.1,'african':.35},age=.2,muscle=.05,weight=.12,height=-.05,skin='middleage_caucasian_male',skintint='#bd987f',eyes='brown',eyebrows='eyebrow009',eyelashes='eyelashes01',hair='short04',hairtint='#1d1613',outfit='male_casualsuit03',shoes='shoes04',morph={'mouth/mouth-angles-up':.6,'head/head-rectangular':.3,'nose/nose-hump-incr':.4,'nose/nose-scale-vert-incr':.2,'chin/chin-prominent-incr':.3}),
 'a2':dict(sex='male',race={'caucasian':1.0},age=.3,muscle=.35,weight=.22,height=-.02,skin='middleage_caucasian_male',skintint='#f0d2bd',eyes='blue',eyebrows='eyebrow001',eyelashes='eyelashes01',hair='short02',hairtint='#7a5a3c',outfit='male_worksuit01',shoes='shoes03',morph={'head/head-square':.45,'chin/chin-jaw-drop-incr':.2,'nose/nose-scale-horiz-incr':.3,'mouth/mouth-angles-up':.5,'eyebrows/eyebrows-angle-up':.4}),
 'a3':dict(sex='female',race={'african':.55,'caucasian':.35,'asian':.1},age=.03,height=-.02,cup=.05,skin='young_african_female',skintint='#ffe6d6',skinlevel=1.12,eyes='darkbrown',eyebrows='eyebrow012',eyelashes='eyelashes02',hair='long01',hairtint='#1b1513',nologo=1,outfit='female_casualsuit01',shoes='shoes05',morph={'mouth/mouth-angles-up':.65,'head/head-oval':.4,'cheek/l-cheek-bones-incr':.3,'cheek/r-cheek-bones-incr':.3}),
 'a4':dict(sex='female',race={'caucasian':.95,'asian':.05},age=.14,height=.1,cup=-.1,skin='young_caucasian_female2',skintint='#fbe4d8',eyes='green',eyebrows='eyebrow012',eyelashes='eyelashes03',hair='elvs_reverse_french_braid_bun',hairtint='#a5532d',outfit='toigo_female_double-breasted_suit',shoes='shoes04',morph={'mouth/mouth-angles-up':.6,'nose/nose-point-up':.3,'head/head-triangular':.25,'chin/chin-triangle':.2}),
}
for k,v in C.items(): make(k,v,O)
print('missing',miss)
