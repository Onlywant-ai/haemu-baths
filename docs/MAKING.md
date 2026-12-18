# 빈 수조에서 시작한 해무 수영장

[단계별로 넘겨 보기](https://onlywant-ai.github.io/haemu-baths/study/) · [직접 걷기](https://onlywant-ai.github.io/haemu-baths/) · [실행 가이드](../GUIDE.md) · [자료 출처](USAGE.md)

[한 영상의 32초](https://www.youtube.com/watch?v=_w4PW9giV_U&t=70s)에서 가장 궁금했던 부분은 밝은 창 옆의 그늘이었다. 화면 안에 창과 그늘이 함께 있어도 어두운 벽의 색이 사라지지 않았다. 이 효과를 이해하기 위해 [Thomas Ricouard가 소개한 계산 방법](https://developers.openai.com/blog/building-afterlight-with-astra)을 읽고, 바닷가의 가상 도시 해무에 버려진 시립 수영장을 설계했다.

설계 치수와 공간을 만드는 코드를 정하고 세부 구현, 생성 이미지, 촬영과 검증에는 AI를 활용했다. 참고작의 파일은 이 프로젝트의 소스와 배포물에 포함하지 않았다. 이 글의 전후 비교는 모두 해무 수영장 안에서 촬영했다.

## 01–07　어디에 서서 무엇을 보게 할까

![1m 간격 도면](../study/img/00.webp)

처음 시점은 수조로 내려가는 계단 위다. 사다리의 높이, 바닥의 깊이, 창틀 그림자 길이를 같은 단위로 비교할 수 있도록 1을 1미터로 놓았다. 수조의 폭은 10.5m, 길이는 22m, 깊이는 1.62m다. 난간 사이에 아홉 단의 계단을 내서 웅덩이까지 직접 내려가 볼 수 있게 했다.

| 02　수조와 계단 | 03　창을 뚫은 벽 |
| --- | --- |
| ![수조](../study/img/01.webp) | ![서쪽 창](../study/img/02.webp) |
| 04　곡면 지붕 | 05　2층 복도 |
| ![지붕](../study/img/03.webp) | ![복도](../study/img/04.webp) |
| 06　시계와 다이빙대 | 07　별관과 외부 수목 |
| ![시계와 사다리](../study/img/05.webp) | ![나무와 잔해](../study/img/06.webp) |

건물의 모양이 곧 빛의 모양을 결정한다. [서쪽 벽에 일곱 개의 창](../src/scene/hall.mjs)을 내고, 반대편에는 아래층을 어둡게 만드는 복도를 걸쳤다. 곡선 창은 수조 바닥에서 길게 늘어난다. 창밖에 나무를 심은 뒤에는 가지 그림자까지 들어왔다. 마지막에 조명을 올리기 전에도 읽히는 형태를 확인하는 과정이다.

첫 일곱 장은 당시의 작업 화면을 따로 보관하지 않아 [메시 생성 함수를 단계별로 다시 호출](../tools/making-scene.mjs)해 만든 설명용 렌더다. 형태를 읽기 쉽게 단색 재질과 별도 조명을 적용했다. 이 다음부터는 저장해 둔 실제 버전에서 같은 지점에 카메라를 놓았다.

## 08–10　그늘은 무슨 색인가

![표면의 고유색](../study/img/07.webp)

먼저 표면의 색만 본다. 그늘이 이미 색에 구워져 있으면 그 위에 조명을 계산할 때 한 번 더 어두워진다. 벽의 녹과 물때는 색에 남기고, 창살 아래가 어두워지는 일은 조명에 맡겼다.

| 09　직사광과 하늘빛 | 10　표면에서 반사된 빛을 더한 결과 |
| --- | --- |
| ![간접광 끔](../study/img/08.webp) | ![간접광 켬](../study/img/09.webp) |

오른쪽의 밝은 사각형보다 왼쪽의 어두운 벽을 보면 차이가 잘 보인다. 햇빛이 닿은 바닥도 주변을 밝히는 광원이 된다. [C++ 계산기](../tools/irradiance.cpp)가 표면별로 여러 방향의 경로를 따라가며 빛이 최대 다섯 번 튕긴 결과를 저장한다. 여기서 하늘빛을 따로 보관해 두면 브라우저에서 `G`를 눌러 돌아온 빛만 끌 수 있다.

[이 부분부터 비교하기](https://onlywant-ai.github.io/haemu-baths/study/?step=10)에서 **전후 비교**를 켜고 창 아래 벽을 가로질러 경계선을 밀어 보자. 물과 빛줄기를 끈 첫 번째 저장본에서 다른 조건을 맞춰 촬영했다.

## 11–12　고개를 돌리면 달라지는 것

| 11　아치창이 수면에 비칠 때 | 12　공기 속 빛과 카메라 |
| --- | --- |
| ![물](../study/img/10.webp) | ![공기와 렌즈](../study/img/11.webp) |

간접광은 보는 위치가 달라져도 그대로 쓸 수 있다. 발밑에 비친 창의 위치는 걸음마다 달라져야 한다. 수면을 기준으로 카메라를 뒤집어 그 시점의 장면을 그리고, 바닥의 굴곡과 수면의 흔들림으로 반사의 경계를 흔들었다. 카메라부터 표면까지는 [공기 중에 햇빛이 도달한 구간](../src/shaders/atmosphere.frag.glsl)을 찾아 합쳤다.

## 13　가까이에서 납작해 보이던 벽

![수조 벽, 회벽과 물때의 차이](../preview/wall-comparison.jpg)

멀리서 한 벽처럼 보이던 타일은 옆으로 걸을 때에도 한 번에 반짝였다. [벽마다 타일을 한 장씩 쌓고](../src/scene/tiles.mjs) 두께와 기울기를 바꿨다. 76개 면에 26,075장을 놓고 2,513장의 모서리를 잘랐다. 484곳은 접착층을 남겼다. 수심 표지 아래 녹물이 흐르는 위치와 옛 물 높이의 석회 자국은 벽의 좌표를 따라간다.

[수조 벽과 회벽 6곳 비교](https://onlywant-ai.github.io/haemu-baths/preview/walls.html) · [12초 근접 촬영](https://onlywant-ai.github.io/haemu-baths/preview/walls-12s.mp4)

## 14　발밑으로 내려온 창틀

![마른 면과 젖은 면, 물에 비친 창](../preview/floor-comparison.jpg)

평평한 바닥 전체에 같은 양의 물을 바르면 마른 타일과 젖은 타일의 경계가 읽히지 않는다. [바닥의 타일 26,267장](../src/scene/paving.mjs)에 높이 차를 주고 물의 기준면과 비교했다. `O`에서 물기를 올리면 낮은 줄눈부터 차오른다. 수조와 통로의 높이가 다르므로 반사 카메라도 각각 쓴다. 스치듯 지나가는 작은 돌과 타일 조각은 바닥의 간접광을 함께 쓴다.

![등대 그림을 자유형 선수로, 여행 포스터를 시설 안내문으로 교체](../preview/art-comparison.jpg)

등대와 여행 포스터는 어디에나 붙일 수 있었다. 수영장을 찾는 사람이 실제로 읽었을 레인, 샤워, 보관함, 이용 시간 안내를 따로 조판했다. 맞은편 벽에는 [자유형 선수의 동작을 그린 원화](../assets/art/README.md)를 넣고 그 위에 작은 타일의 이음매와 반사광을 계산했다.

[바닥·물·벽화 9곳 비교](https://onlywant-ai.github.io/haemu-baths/preview/floors.html) · [18초 근접 촬영](https://onlywant-ai.github.io/haemu-baths/preview/floors-18s.mp4)

## 15　햇빛이 얼마나 멀리 왔을까

[![같은 시점에서 햇빛과 그림자 비교](../preview/sun-comparison.jpg)](https://onlywant-ai.github.io/haemu-baths/preview/sun.html)

계단 밑으로 들어가면 그림자 두 개가 겹친다. 발치의 난간은 바닥에 검고 가는 선을 남긴다. 건너편 창살이 드리운 그림자는 같은 타일 위에서 흐릿해진다. 그림자를 드리운 물체와 빛이 닿는 표면 사이의 거리를 재고, 그 거리에 따라 태양 원반이 보이는 면적을 추정했다.

해의 고도를 17.7도로 낮춘 뒤 창밖 나무와 남은 유리의 색을 간접광 계산에도 넣었다. 창 아래 타일에는 푸른 하늘빛이, 햇빛을 받은 바닥 근처에는 따뜻한 반사광이 남는다. [계단 아래](https://onlywant-ai.github.io/haemu-baths/?spot=18)에서 `G`를 눌러 그늘의 변화를 보거나 [회랑의 그림자만](https://onlywant-ai.github.io/haemu-baths/?spot=5&stage=6) 따로 볼 수 있다.

[햇빛과 그림자 9곳 비교](https://onlywant-ai.github.io/haemu-baths/preview/sun.html) · [20초 영상](https://onlywant-ai.github.io/haemu-baths/preview/sun-20s.mp4) · [그림자 폭과 빛샘을 확인한 방법](LIGHTING.md)

## 16　발걸음과 바디캠

[![같은 계단에서 시선이 다른 1.2.1과 1.2.2](../preview/camera-comparison.jpg)](https://onlywant-ai.github.io/haemu-baths/preview/camera.html?t=2.97)

사진에서 창틀의 그림자가 충분히 좋아져도 걸으면 수조 안을 미끄러져 다니는 느낌이 남았다. 직접 걸을 때는 이동 거리에 따라 좌우와 위아래로 규칙적으로 흔들렸다. 32초 투어는 여섯 구간에 미리 나눈 60회의 발소리를 재생했다. 달리거나 멈추고, 창을 돌아볼 때 카메라가 어떻게 반응해야 하는지 두 곳에서 따로 다루고 있었다.

계단을 내려가 물 위에서 몸을 낮춘 뒤 젖은 레인을 달려 멈추는 18초 입력을 만들었다. 1.1.1과 새 버전에 같은 입력을 넣고 **몸과 렌즈를 따로** 고쳤다. 먼저 속도에 따라 보폭을 바꿨다. 수평 거리 23.54m에서 29걸음이 24걸음으로 줄었다. 발이 바닥에 닿을 때마다 발소리와 물결이 시작되고, 상체에는 충격이 약간 늦게 전달된다. 시선은 바로 돌고 어깨는 뒤따라온다. 32초 투어도 같은 계산으로 53걸음을 얻었다.

그다음으로 카메라 중앙의 배율을 유지한 채 가장자리 시야를 넓혔다. 회전할 때 센서가 줄마다 다른 순간을 읽는 효과와 가까운 난간이 빠르게 지나가며 흐려지는 효과를 나눴다. 렌즈가 휜 곳에도 손가락 아래에 파문이 생기도록 누른 좌표를 보정했다. 조명과 재질은 앞 단계와 같다.

직접 걸어 보니 보폭은 자연스러워졌지만 좌우로 너무 흔들렸다. 한 걸음마다 몸이 옆으로 움직이고, 시선이 좌우로 돌아가고, 수평선도 기울어졌다. **1.2.1에서는 이 세 가지만 20%로 낮췄다.** 같은 18초 동안 최대 기울기는 6.52°에서 1.30°로 줄었다. 발이 닿은 시각과 위치, 몸이 내려갔다 올라오는 높이는 그대로다.

그래도 시선이 너무 빠르게 돌아갔다. 1.2.1에서 흔들림을 0%로 바꿔도 18초 투어에 기록된 회전은 초당 145.58°에 달했다. **1.2.2에서는 보행과 시선 경로를 분리했다.** 직접 걸을 때는 착지와 호흡에 따른 높이만 카메라에 더한다. 18초 투어는 걷는 동안 정면을 유지하고 끝에서 서쪽 창으로 돌아본다. 32초 투어는 장면마다 한 방향으로만 움직인다. 이전과 같은 77번의 착지를 유지하면서 장면 안의 좌우 회전은 초당 최대 15.43°와 15.00°로 줄었다.

[좌우 흔들림 전후 비교](../preview/camera.html) · [18초 바디캠 보관 기록](FILM.md) · [원래 구현부터 개선 과정과 측정까지](CAMERA.md) · [다음 작업의 설계와 시작 요청문](NEXT.md)

### 처음 카메라로 돌아가다

1.2.2에서 수평선을 고정한 뒤에도 처음 버전의 움직임이 더 잘 맞았다. 걸음을 결정하는 거리 계산과 시선, 렌즈를 초기 코드에서 복원했다. [수조 계단](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=walk&t=2.27)에서는 같은 방향을 보며 걷고, [2층 난간](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=tour&t=6.8)에서는 원래 투어의 시선 경로를 따라간다. 두 장면 모두 원하는 때에만 재생된다.

빛도 초기의 분위기가 나았는지 확인하려고 같은 벽과 바닥에 두 조명을 적용했다. [회랑](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=light&t=22.7)에서 `Q`를 써 보려면 **3D에서 비교**를 누른다. 1.0에서는 기둥까지 밝고 창 주위의 빛이 넓게 퍼진다. 1.1.1에서는 낮은 햇빛이 창틀을 지나 길게 뻗는다. [첫 작업본](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=hall&t=22.7)도 함께 두어 벽과 물이 바뀐 효과를 따로 볼 수 있다.

### B의 달리기에서 수평을 지키며 체중 옮기기

두 투어는 분위기가 달라 그대로 뒀다. B는 달릴 때 위아래로 튀는 느낌이 특히 컸다. 좌우로 기울이지 않고 카메라의 위치만 디딘 발 쪽으로 옮겼다. 18초 산책에서 보폭과 착지 24회를 유지했다. [기존 B와 조정한 B](FILM.md)를 같은 5초 구간에 놓고 [이동 거리와 속도](CAMERA.md)를 따로 확인했다.

### A의 달리기에서 위아래로 움직이는 속도 조절하기

A가 달릴 때 조금 더 빠른 리듬을 원했다. 발소리와 물결을 그대로 두기 위해 몸의 이동과 카메라의 상하 움직임을 분리했다. 같은 5초에서 난간이 오르내리는 횟수가 한 번 정도 늘어났다. [카메라 기록](CAMERA.md)에서 폭과 속도를 구분해 측정한 결과를 볼 수 있다.

### 한 발에 한 번 오르내리는 기존 A로 확정하기

같은 길을 여러 번 달려 본 끝에 [기존 A 100%](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=walk&t=8.25&v=133)로 결정했다. 32초 투어의 시선과 햇빛은 그대로 두었다. [촬영본 4편과 편집용 표](FILM.md)를 따로 보관해 다음 영상 작업에 쓸 수 있게 했다.

## 저장본과 재현 방법

개발 중 보관한 세 프로젝트를 다시 풀어 각 버전의 소스와 재질, 계산한 조명 파일을 순서대로 기록했다. 태그가 가리키는 커밋의 날짜는 이 기록을 정리한 날이다. 첫 세 버전은 보관한 HTML과 재빌드한 HTML의 SHA-256이 일치하는지 확인했다. 첫 세 태그에는 소스와 축소한 미리보기를 담았다. 네 번째와 다섯 번째 단계 태그에는 조명과 카메라를 차례로 고친 웹 실행본과 영상도 들어 있다.

| 저장본 | 내용 | 조명을 계산한 지점 | 큰 면의 지점당 경로 수 |
| --- | --- | ---: | ---: |
| [stage-hall](https://github.com/onlywant-ai/haemu-baths/tree/stage-hall) | 공간, 카메라, 간접광, 첫 번째 물 | 798,306 | 1,024 |
| [stage-walls](https://github.com/onlywant-ai/haemu-baths/tree/stage-walls) | 입체 벽 타일과 회벽 | 1,470,588 | 1,024 |
| [stage-floors](https://github.com/onlywant-ai/haemu-baths/tree/stage-floors) | 바닥, 파문, 모자이크와 안내문 | 1,798,415 | 1,280 |
| [stage-sun](https://github.com/onlywant-ai/haemu-baths/tree/stage-sun) | 창과 수목, 거리별 그림자와 간접광 방향 | 1,798,415 | 2,048 |
| [stage-camera](https://github.com/onlywant-ai/haemu-baths/tree/stage-camera) | 걷기, 달리기, 호흡과 광각 렌즈 | 1,798,415 | 2,048 |
| [v1.2.1](https://github.com/onlywant-ai/haemu-baths/tree/v1.2.1) | 16단계 보완, 좌우 흔들림 독립 조절 | 1,798,415 | 2,048 |
| [v1.2.2](https://github.com/onlywant-ai/haemu-baths/tree/v1.2.2) | 16단계 보완, 수평 고정과 완만한 투어 시선 | 1,798,415 | 2,048 |
| [v1.3.0](https://github.com/onlywant-ai/haemu-baths/tree/v1.3.0) | 첫 카메라 복원과 두 조명 전환 | 1,798,415 | 초기 1,280 / 현재 2,048 |
| [v1.3.1](https://github.com/onlywant-ai/haemu-baths/tree/v1.3.1) | B의 달리기와 전후 비교 | 1,798,415 | 초기 1,280 / 현재 2,048 |
| [v1.3.2](https://github.com/onlywant-ai/haemu-baths/tree/v1.3.2) | A의 달리기 상하 속도와 전후 비교 | 1,798,415 | 초기 1,280 / 현재 2,048 |
| [v1.3.3](https://github.com/onlywant-ai/haemu-baths/tree/v1.3.3) | 기존 A 100% 확정과 영상 보관 | 1,798,415 | 초기 1,280 / 현재 2,048 |

1.1.1에서는 HTML과 스타일, 셰이더, 사용권 고지의 줄바꿈을 빌드할 때 통일했다. 같은 버전의 의존성과 조명 데이터를 쓸 때 GitHub에서 받은 소스와 오프라인 키트에서 만든 HTML이 바이트 단위로 일치하는지 확인했다.

각 태그를 별도의 폴더에 받아 `npm ci`, `npm run build`를 실행하거나 [첫 릴리스](https://github.com/onlywant-ai/haemu-baths/releases/tag/v1.0.0)에서 초기 세 버전의 HTML을 받는다. 네 번째는 [1.1.1의 Haemu.html](https://github.com/onlywant-ai/haemu-baths/releases/download/v1.1.1/Haemu.html)을 받아 `Sun.html`로 저장한다. 다섯 번째는 현재 소스에서 빌드한다. 아래 명령은 현재 소스 폴더에서 실행한다. 준비물은 Node.js 22 이상, 하드웨어 가속을 켠 Chrome, FFmpeg다.

```sh
npm ci
npm run build
npm run making -- Haemu-Hall.html Haemu-Walls.html Haemu-Floors.html Sun.html index.html
npm run process-film
```

[촬영 코드](../tools/making.mjs)는 16대9와 9대16의 두 카메라를 사용한다. 가로 그림은 `study/img`에, 세로 원본은 `.work/making/frames`에 저장한다. [영상 도구](../tools/process-film.mjs)는 한 단계에 1.5초씩 배정한다. [24초 세로 영상](https://onlywant-ai.github.io/haemu-baths/study/process.mp4)의 마지막 1.5초는 같은 자리에서 출발해 몸을 돌리며 걷는 45프레임이다. [실행 가이드](../GUIDE.md)에서 장면과 조명을 다시 계산하는 절차도 확인할 수 있다.
