# 해무 수영장 · HAEMU

[![해무 수영장의 회랑에서 본 저녁 햇빛과 수면에 비친 아치창](preview/afternoon.jpg)](https://onlywant-ai.github.io/haemu-baths/?spot=5)

**[직접 걸어 보기 ↗](https://onlywant-ai.github.io/haemu-baths/)**　·　**[처음부터 16단계로 보기](https://onlywant-ai.github.io/haemu-baths/study/)**　·　[32초 산책](https://onlywant-ai.github.io/haemu-baths/preview/haemu-32s.mp4)　·　[오프라인 실행 파일과 소스](https://github.com/onlywant-ai/haemu-baths/releases/latest)

오후의 그늘에도 창밖의 색이 남을까. 물이 빠진 가상의 시립 수영장을 만들고, 같은 장소를 걸으며 빛의 경로를 하나씩 꺼 볼 수 있게 했습니다. 건물의 치수부터 카메라와 소리까지 코드로 만들었습니다. WebGL 2와 Three.js로 그리며 간접광은 C++로 미리 계산합니다.

## 계단에서 젖은 레인까지

**[A 달리기 전후 5초](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=run-a&v=132)** · [B 달리기 전후](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=run&v=132) · [A와 B 비교](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=walk&t=8.25&v=132) · [3D에서 달리기 직전부터 보기](https://onlywant-ai.github.io/haemu-baths/?tour=walk&review=run-a&t=8.25&v=132)

A는 달릴 때 위아래로 움직이는 속도를 10% 높였습니다. 전력으로 달리면 초당 4.40회에서 4.84회로 바뀝니다. 높이와 좌우 움직임, 보폭은 같습니다. `X`로 [기존 A](https://onlywant-ai.github.io/haemu-baths/?tour=walk&review=run-a&run=original&t=8.25&v=132)와 전환하고, `O`에서 **달리기 상하 속도**를 100~120%로 조절하세요.

B 바디캠은 달릴 때 수평선을 고정하고, 발을 옮길 때마다 좌우로 최대 18mm 움직입니다. 8.9~10.5초에 위아래로 움직인 최대 거리는 56mm에서 16mm로 줄었습니다. B로 걸을 때 `X`를 누르면 이전 달리기와 비교할 수 있습니다.

**[계단에서 걸음 비교](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=walk&t=2.27)**　·　[32초 투어 시선 비교](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=tour&t=6.8)　·　**[회랑에서 햇빛 비교](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=light&t=22.7)**　·　[첫 작업본 보기](https://onlywant-ai.github.io/haemu-baths/preview/compare.html?view=hall&t=22.7)

기본 화면은 처음 만들었던 걸음과 렌즈에 현재 햇빛을 사용합니다. 첫 화면 위쪽의 **카메라**와 **햇빛**을 각각 바꿔 보세요. 걷는 중에는 `I`로 카메라를, `Q`로 햇빛을 바꿉니다. [초기 햇빛으로 시작](https://onlywant-ai.github.io/haemu-baths/?light=first&spot=5)할 수도 있습니다.

[18초 산책](https://onlywant-ai.github.io/haemu-baths/?tour=walk)에서 두 카메라는 같은 방향을 바라봅니다. 계단을 내려가 몸을 낮추고 젖은 레인을 달리는 동안 A는 29걸음, [B 바디캠](https://onlywant-ai.github.io/haemu-baths/?tour=walk&camera=body)은 24걸음을 내딛습니다. [32초 투어](https://onlywant-ai.github.io/haemu-baths/?tour=1)에서는 시선 경로와 화각도 각 버전 그대로입니다.

링크를 열면 정지 화면부터 보입니다. 비교 중에 **경계선**을 밀거나 한 프레임씩 움직여 보세요. 3D 투어에서 버전을 바꾸면 그 시각에 멈춥니다. **여기서 걷기**로 직접 이어 갈 수 있습니다.

A는 발걸음에 따라 몸이 조금 기울고 화면이 흐려집니다. `J`로 몸 움직임, `K`로 모션 블러를 끌 수 있습니다. [고정 시점](https://onlywant-ai.github.io/haemu-baths/?comfort=1)은 렌즈 효과도 끕니다.

[처음 카메라를 복원한 과정](docs/CAMERA.md) · [1.2.1과 1.2.2의 시선 비교](https://onlywant-ai.github.io/haemu-baths/preview/camera.html?t=2.97) · [다음 공간의 설계 순서](docs/NEXT.md)

## 창틀의 그림자가 끝나는 곳

[![같은 회랑과 계단 아래에서 본 1.0과 1.1의 햇빛](preview/sun-comparison.jpg)](https://onlywant-ai.github.io/haemu-baths/preview/sun.html)

창에서 먼 벽일수록 창살의 윤곽이 흐려집니다. 반대로 난간이 바닥과 만나는 곳에는 가느다란 그림자가 남습니다. 서쪽 창의 깨진 부분과 색유리를 구분하고 나뭇잎 사이를 통과한 빛까지 계산했습니다.

**[9곳의 햇빛 전후 비교](https://onlywant-ai.github.io/haemu-baths/preview/sun.html)** · [20초 조명 영상](https://onlywant-ai.github.io/haemu-baths/preview/sun-20s.mp4) · [빛과 그림자를 계산한 방법](docs/LIGHTING.md) · [4K 사진](https://github.com/onlywant-ai/haemu-baths/releases/download/v1.3.2/Haemu-4K.png)

## 걸어 보며 확인할 곳

| 위치 | 무엇을 볼 수 있나요? |
| --- | --- |
| [햇살 회랑](https://onlywant-ai.github.io/haemu-baths/?spot=5) | [그림자와 유리](https://onlywant-ai.github.io/haemu-baths/?spot=5&stage=6)에서 `N`을 한 번 누르면 공기 중의 빛만 보입니다. 다시 누르면 전체 장면이 돌아옵니다. |
| [서쪽 창의 역광](https://onlywant-ai.github.io/haemu-baths/?spot=17) | 옆으로 조금만 움직여도 창살이 해를 가립니다. `L`로 렌즈 효과를 켜고 끄며 비교해 보세요. |
| [수조 계단](https://onlywant-ai.github.io/haemu-baths/?spot=1) | `G`로 반사광을 끄면 직사광이 닿지 않는 창 아래 벽부터 어두워집니다. `V`는 공기 속 빛줄기를 바꿉니다. |
| [수조 벽](https://onlywant-ai.github.io/haemu-baths/?spot=6) | 옆으로 조금씩 이동해 보세요. 줄눈을 사이에 두고 맞붙은 타일마다 하이라이트가 움직입니다. [벽 6곳 전후 비교](https://onlywant-ai.github.io/haemu-baths/preview/walls.html) |
| [얕은 웅덩이](https://onlywant-ai.github.io/haemu-baths/?spot=9) | `E`로 파문을 만들고 `R`로 창틀의 반사를 끕니다. `O`에서 물기를 줄이면 높은 모서리부터 드러납니다. [바닥과 벽화 9곳 비교](https://onlywant-ai.github.io/haemu-baths/preview/floors.html) |

**직접 걷기**를 선택하고 `W A S D`와 마우스로 이동하세요. `Esc`로 돌아오고 `M`으로 공간음을 켭니다. 휴대폰에서는 왼쪽으로 걷고 오른쪽을 끌어 시선을 돌립니다. [전체 조작·빌드 방법](GUIDE.md)

## 빈 도면에서 시작한 과정

[![수조 도면](study/img/00.webp)](https://onlywant-ai.github.io/haemu-baths/study/?step=1)

| 아치와 지붕 | 수영장 설비 | 빛을 끈 재질 |
| --- | --- | --- |
| [![아치와 지붕](study/img/03.webp)](https://onlywant-ai.github.io/haemu-baths/study/?step=4) | [![사다리와 사인](study/img/05.webp)](https://onlywant-ai.github.io/haemu-baths/study/?step=6) | [![표면색](study/img/07.webp)](https://onlywant-ai.github.io/haemu-baths/study/?step=8) |
| 직사광과 하늘빛 | 간접광까지 | 물이 고인 바닥 |
| [![직접광](study/img/08.webp)](https://onlywant-ai.github.io/haemu-baths/study/?step=9) | [![간접광](study/img/09.webp)](https://onlywant-ai.github.io/haemu-baths/study/?step=10) | [![평면 반사](study/img/10.webp)](https://onlywant-ai.github.io/haemu-baths/study/?step=11) |

| 입체 벽 타일 | 젖은 바닥과 새 벽화 | 햇빛과 그림자 |
| --- | --- | --- |
| [![벽의 변화](study/img/12.webp)](https://onlywant-ai.github.io/haemu-baths/study/?step=13) | [![물의 변화](study/img/13.webp)](https://onlywant-ai.github.io/haemu-baths/study/?step=14) | [![빛의 변화](study/img/14.webp)](https://onlywant-ai.github.io/haemu-baths/study/?step=15) |

첫 일곱 장은 같은 모델링 코드를 단계별로 다시 실행해 그린 구조도입니다. 여덟 번째부터는 각 버전의 실행본에서 같은 시점을 촬영했습니다. [열여섯 번째](https://onlywant-ai.github.io/haemu-baths/study/?step=16)에서는 같은 자리에서 렌즈를 비교하고, 영상으로 걸을 때의 변화도 볼 수 있습니다. 저장본별 소스와 조명 데이터도 [태그](https://github.com/onlywant-ai/haemu-baths/tags)로 보존했습니다.

[제작 노트](docs/MAKING.md) · [세로 영상 24초](https://onlywant-ai.github.io/haemu-baths/study/process.mp4) · [벽 가까이 12초](https://onlywant-ai.github.io/haemu-baths/preview/walls-12s.mp4) · [물에 비친 창 18초](https://onlywant-ai.github.io/haemu-baths/preview/floors-18s.mp4)

## 내려받기

[최신 릴리스](https://github.com/onlywant-ai/haemu-baths/releases/latest)에서 **Haemu.html** 한 파일을 받아 Chrome 또는 Edge로 열 수 있습니다. 하드웨어 가속과 WebGL 2가 필요합니다. **Haemu-Kit.zip**에는 소스, 오프라인 실행본, 원본 해상도 비교 자료, 1080p 영상과 제작 기록이 들어 있습니다. 4K 사진과 제작 단계별 세로 이미지도 따로 받을 수 있습니다.

소스에서 시작하려면 Node.js 22 이상에서 다음을 실행합니다. 이미 계산한 조명 파일이 포함되어 있습니다.

```sh
npm ci
npm run build
npm test
npm run verify-assets
```

## 참고와 이용 범위

[영상 1분 10초부터 1분 42초까지](https://www.youtube.com/watch?v=_w4PW9giV_U&t=70s) 소개된 Thomas Ricouard의 Afterlight와 [제작자의 글](https://developers.openai.com/blog/building-afterlight-with-astra)에서 출발한 조명 연구입니다. 가상의 한국 수영장으로 공간을 설계해 AI와 함께 구현했습니다. 외부 재질은 Poly Haven의 CC0 자료를 썼습니다. Three.js의 MIT 고지는 실행 파일과 출처 문서에 포함했습니다.

[상업 이용 검토와 확인 범위](docs/USAGE.md) · [재질별 출처와 고지](THIRD_PARTY.md) · [자유형 벽화 제작](assets/art/README.md)

다른 공간 작업　[유나기역](https://github.com/onlywant-ai/yunagi-station) · [청주 철당간](https://github.com/onlywant-ai/cheongju-cheoldanggan)
