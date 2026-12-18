# 자료와 사용 조건

[상업 이용과 배포 범위](docs/USAGE.md) · [원본 파일 해시](docs/source-maps.sha256) · [실행용 파일 해시](docs/runtime-maps.sha256)

## 참고 자료

- [오늘코딩 영상의 1분 10초 구간](https://www.youtube.com/watch?v=_w4PW9giV_U&t=70s)은 브라우저 조명 데모의 동작을 파악하는 데 참고했습니다.
- [Thomas Ricouard의 제작 기록](https://developers.openai.com/blog/building-afterlight-with-astra)은 정적 간접광과 움직이는 반사를 분리하는 설계를 이해하는 데 참고했습니다.
- 해무 수영장의 모델, 구조, 안내판, 벽화, 낙서, 화면 구성, 셰이더, C++ 코드와 합성 음향은 이 프로젝트에서 AI의 도움을 받아 제작했습니다. 원작의 프로그램, 게임 자산, 영상 프레임, 내레이션은 배포 파일에 넣지 않았습니다.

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

### 회벽에 쓴 2K 스캔

[Poly Haven의 CC0 사용 조건](https://polyhaven.com/license)이 적용되는 아래 세 재질에서 기본색, OpenGL 노멀, 높이, 주변광 차폐, 거칠기를 사용했습니다.

| 원본 | 제작자 | 적용 위치 |
| --- | --- | --- |
| [Cracked Concrete Wall](https://polyhaven.com/a/cracked_concrete_wall) | Dimitrios Savva, Rico Cilliers | 균열이 있는 회반죽과 타일 접착층 |
| [Damaged Plaster](https://polyhaven.com/a/damaged_plaster) | Amal Kumar | 회벽이 벗겨진 곳의 벽돌과 모르타르 |
| [Peeling Painted Wall](https://polyhaven.com/a/peeling_painted_wall) | Dimitrios Savva | 갈라진 도막과 유약의 잔금 |

[변환 도구](tools/pack-walls.mjs)로 스캔을 [assets/walls](assets/walls)에 저장했습니다. `_color.webp`는 기본색, `_normal.jpg`는 노멀입니다. `_har.jpg`의 빨강, 초록, 파랑 채널에는 높이, 주변광 차폐, 거칠기를 순서대로 넣었습니다. 색과 노멀에 조명 효과를 덧그리지 않고, 데모가 실행될 때 조명과 표면 상태를 합성합니다.

### 바닥에 쓴 2K 스캔과 모자이크

[Poly Haven의 CC0 사용 조건](https://polyhaven.com/license)에 따라 다음 세 재질에서 기본색, 노멀, 높이, 주변광 차폐, 거칠기 맵을 사용했습니다. 같은 변환 도구로 [바닥용 파일](assets/floors)을 만들었습니다.

| 원본 | 제작자 | 적용 위치 |
| --- | --- | --- |
| [Worn Concrete Floor](https://polyhaven.com/a/worn_concrete_floor) | Dimitrios Savva | 타일과 줄눈에 남은 얼룩, 침전물과 마모 |
| [Rubble](https://polyhaven.com/a/rubble) | Amal Kumar | 바닥 접착층과 부서진 회반죽, 파편 |
| [Old Mosaic Floor](https://polyhaven.com/a/old_mosaic_floor) | Amal Kumar | 통로와 2층의 테라조 바닥 |

북쪽 벽의 [자유형 모자이크](assets/art/freestyle.png)는 이 프로젝트를 위해 내장 이미지 생성 도구로 만든 원화입니다. [원화 생성 기록](assets/art/README.md)에 사용한 프롬프트를 담았습니다. 네 종류의 종이 안내문은 [Canvas 코드](src/scene/notices.mjs)로 제작했습니다.

## 코드와 도구

- [Three.js](https://github.com/mrdoob/three.js)는 MIT 라이선스를 따릅니다. 아래의 라이선스 전문은 배포 HTML 끝에도 포함되어 있습니다.
- esbuild와 Playwright Core는 각각 번들 생성과 로컬 브라우저 검사에 사용됩니다. FFmpeg는 동영상 생성과 스캔의 채널 변환에 사용합니다. 이 도구들의 실행 파일은 완성된 HTML에 포함되지 않습니다.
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
