# 자료와 사용 조건

## 참고 자료

- [오늘코딩 영상의 1분 10초 구간](https://www.youtube.com/watch?v=_w4PW9giV_U&t=70s)은 브라우저 조명 데모의 동작을 파악하는 데 참고했습니다.
- [Thomas Ricouard의 제작 기록](https://learn.chatgpt.com/blog/building-afterlight-with-astra)은 정적 간접광과 움직이는 반사를 분리하는 설계를 이해하는 데 참고했습니다.
- 해무 수영장의 모델, 구조, 안내판, 벽화, 화면 구성, 셰이더, C++ 코드와 합성 음향은 이 프로젝트에서 제작했습니다. 원작의 프로그램, 게임 자산, 영상 프레임, 내레이션은 배포 파일에 넣지 않았습니다.

## 표면 자료

[Poly Haven의 CC0 사용 조건](https://polyhaven.com/license)에 따라 다음 1K 재질의 색상과 OpenGL 노멀 맵을 사용했습니다. 각 파일은 원본 이름에 `_Diffuse.jpg` 또는 `_nor_gl.jpg`가 붙습니다. 해무 수영장의 재질 셰이더가 타일, 균열, 물때, 녹, 젖음과 광택을 추가합니다.

| 원본 | 제작자 | 적용 위치 |
| --- | --- | --- |
| [Worn Mossy Plasterwall](https://polyhaven.com/a/worn_mossy_plasterwall) | Amal Kumar | 이끼 낀 벽과 표면 오염 |
| [Rough Plaster Broken](https://polyhaven.com/a/rough_plaster_broken) | Rob Tuytel | 벗겨진 회벽, 타일 파손 |
| [Rusty Metal 04](https://polyhaven.com/a/rusty_metal_04) | Amal Kumar | 녹슨 창틀, 사물함, 사다리 |
| [Concrete Floor Damaged 01](https://polyhaven.com/a/concrete_floor_damaged_01) | Rob Tuytel | 바닥 얼룩과 미세 요철 |
| [Weathered Brown Planks](https://polyhaven.com/a/weathered_brown_planks) | Dimitrios Savva, Rico Cilliers | 벤치, 난간 손잡이와 나무 상자 |
| [Dry Decay Leaves](https://polyhaven.com/a/dry_decay_leaves) | Amal Kumar | 바닥과 벽의 경계에 쌓인 흙과 잎 |

## 코드와 도구

- [Three.js](https://github.com/mrdoob/three.js)는 MIT 라이선스를 따릅니다. 아래의 라이선스 전문은 배포 HTML 끝에도 포함되어 있습니다.
- esbuild와 Playwright Core는 각각 번들 생성과 로컬 브라우저 검사에 사용됩니다. FFmpeg는 동영상 생성에만 사용합니다. 이 도구들의 실행 파일은 완성된 HTML에 포함되지 않습니다.
- 글꼴은 사용 중인 기기의 시스템 글꼴을 이용합니다.

```text
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
