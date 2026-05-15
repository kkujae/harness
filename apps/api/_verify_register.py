# -*- coding: utf-8 -*-
lines = open('apps/api/src/auth/auth.service.ts', encoding='utf-8').readlines()
# register() 메서드 전체 구간 출력 (L51 ~ L80)
for i, l in enumerate(lines[50:80], start=51):
    print(f'L{i}: {l}', end='')
