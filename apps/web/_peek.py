# -*- coding: utf-8 -*-
lines = open('apps/web/src/app/auth/register/page.tsx', encoding='utf-8').readlines()
for i, l in enumerate(lines[60:75], start=61):
    print(f'L{i}: {l}', end='')
