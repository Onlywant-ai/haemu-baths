# 해무 수영장에 쓴 자료와 이용 범위

[프로젝트](../README.md) · [제작 기록](MAKING.md) · [재질별 출처와 Three.js 고지](../THIRD_PARTY.md)

공개할 파일의 출처와 배포 조건을 2026년 12월 18일에 대조했습니다. 제작자가 이 장면을 포트폴리오에 공개하거나 자신의 상업 프로젝트에 사용하는 경우를 기준으로 정리했습니다.

## 확인한 내용

| 항목 | 실제로 들어 있는 것 | 확인한 조건 |
| --- | --- | --- |
| 3D 구조와 동작 | 수조, 아치창, 다이빙대, 샤워실, 타일·파편 형상을 만드는 코드와 이동·카메라·조명 코드 | 이 프로젝트에서 AI의 도움을 받아 작성했습니다. [참고 영상](https://www.youtube.com/watch?v=_w4PW9giV_U&t=70s)과 [Afterlight 제작 기록](https://developers.openai.com/blog/building-afterlight-with-astra)은 링크로 안내합니다. 참고작의 영상·음성·화면 캡처·프로그램·텍스처를 배포물에 포함하지 않았습니다. |
| 표면 재질 12종 | [원본 목록](../THIRD_PARTY.md)의 Poly Haven 색·노멀·높이·거칠기·차폐 맵 | 각 재질의 원본 페이지와 [Poly Haven 라이선스](https://polyhaven.com/license)에서 CC0 표시를 확인했습니다. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.ko)은 상업 이용과 수정·재배포를 허용합니다. 웹사이트 로고, 소개 이미지, 다른 사람의 렌더는 사용하지 않았습니다. |
| 초기 버전의 등대와 여름 수영 교실 포스터 | 제작 기록과 전후 비교에 보이는 옛 그림 | [작업 당시의 그리기 코드](https://github.com/onlywant-ai/haemu-baths/blob/stage-walls/src/scene/art.mjs)에서 Canvas의 선, 면과 글자로 그렸습니다. |
| 자유형 선수 모자이크 | [생성한 원화와 프롬프트](../assets/art/README.md) | 특정 선수, 로고 또는 기존 벽화를 지정하지 않고 OpenAI 이미지 생성 도구로 만들었습니다. [이용약관의 콘텐츠 조항](https://openai.com/ko-KR/policies/terms-of-use/)과 [서비스 계약 제4조](https://openai.com/ko-KR/policies/services-agreement/)는 적용 법률이 허용하는 범위에서 당사자 사이의 출력 권리 귀속과 유사 출력 가능성을 설명합니다. |
| 엔진 코드 | Three.js 0.187.0이 실제 실행 파일에 포함됩니다. | [MIT 라이선스](https://github.com/mrdoob/three.js/blob/r187/LICENSE)에 따라 저작권과 허락 문구를 포함했습니다. 재배포 시 이 문구를 보존하세요. |
| 한글 안내문과 기호 | Canvas로 조판한 가상의 관리 표지, 수영 안내, 시계와 낙서 | 기기에 설치된 글꼴을 사용합니다. [Microsoft 글꼴 FAQ](https://learn.microsoft.com/en-us/typography/fonts/font-faq)에 따라 화면과 영상에는 글자가 픽셀로 그려집니다. 글꼴 파일이나 웹폰트는 배포하지 않습니다. |
| 영상과 음향 | 이 프로젝트에서 렌더한 화면과 Web Audio로 합성한 물방울·발소리·호흡·공간음 | 외부 음원, 배경 음악과 나레이션은 없습니다. 영상은 H.264/AAC 파일입니다. esbuild, Playwright, 브라우저, [FFmpeg](https://ffmpeg.org/legal.html) 실행 파일은 포함하지 않았습니다. |

1.1에서 추가한 [나무](../src/scene/garden.mjs), [유리의 투과율](../src/scene/daylight.mjs), [그림자와 산란광](LIGHTING.md)은 코드로 생성했습니다. 비교 사진과 영상은 해무 수영장 자체의 실행 화면입니다. 외부 작품에 등장하는 수영장의 이름과 로고를 제품명이나 표지로 쓰지 않았습니다.

1.2에서는 [보행과 상체 움직임](../src/engine/bodycam.mjs), [렌즈와 셔터](../src/shaders/lens.frag.glsl), [호흡과 발소리](../src/engine/audio.mjs)를 이 프로젝트에서 구현했습니다. 1.2.2의 [18초 비교 화면](../preview/camera.html)에는 시선 안정화 전후의 영상과 회전 속도 그래프가 있습니다. 네 화면 모두 이전 실행본과 새 실행본에 직접 구성한 조작 입력을 넣어 촬영했습니다. [제작자가 공개한 시연](https://x.com/Dimillian/status/2131676819099361417)은 움직임을 비교하는 데만 썼습니다. 외부 녹화·녹음 파일이나 새 텍스처를 넣지 않았습니다. [영상 분석용 Python 스크립트](../tools/measure-motion.py)는 선택 사항으로 NumPy와 OpenCV를 별도로 사용합니다. 두 패키지는 배포물에 포함하지 않았습니다.

1.3의 [카메라와 햇빛 비교](../preview/compare.html)에는 이 프로젝트의 [첫 작업본](https://github.com/onlywant-ai/haemu-baths/tree/stage-hall)과 1.0.0, 1.1.1, 1.2.2 및 복원본에서 촬영한 화면을 사용했습니다. 초기 셰이더와 간접광 파일은 해무의 1.0.0 저장본에서, 첫 렌즈는 1.1.1에서 가져왔습니다. 두 시점을 [한 프레임에 배치한 영상](../tools/compare-films.mjs)에는 소리를 넣지 않았습니다. 이 변경으로 추가한 외부 원본 재질이나 참조 영상의 프레임은 없습니다.

1.3.3의 [영상용 보관본](FILM.md)은 1.3.2에서 배포한 18초 영상 세 편과 1.2.2의 32초 투어 원본입니다. 편집 지점은 프로젝트의 걸음과 장면 전환 데이터에서 추출했습니다. 추가한 외부 음원이나 영상은 없습니다.

1.3.2의 [A 달리기 전후](../preview/compare-run-a.mp4)는 이 프로젝트의 기존 A와 상하 속도를 바꾼 A를 같은 경로에서 촬영했습니다. 비교 영상과 [조정한 A](../preview/tempo-18s.mp4)에 새 외부 자료나 의존성을 추가하지 않았습니다.

1.3.1의 [달리기 전후](../preview/compare-run.mp4)는 해무 수영장의 기존 B와 조정한 B를 같은 입력으로 렌더링해 묶었습니다. 같은 카메라 렌즈와 조명, 재질, 소리 합성 코드를 사용합니다. 별도 외부 영상, 음원, 재질 또는 실행 라이브러리는 추가하지 않았습니다.

## 이 저장소를 보는 사람에게

공개된 자료를 열람하고 GitHub에서 포크할 수 있습니다. 이 프로젝트의 독자적인 코드와 장면, 이미지, 영상을 제3자가 상업적으로 재배포할 수 있도록 별도 허락을 부여하지 않았습니다. 개별 재료의 CC0·MIT 등 기존 권리는 그대로 유지됩니다. [GitHub의 공개 저장소와 라이선스 안내](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)를 참고하세요.

## 확인 범위의 한계

- 창작 과정에서 생성 도구를 이용했습니다. AI 출력에 대한 계약상 이용 권한과 그 결과물의 독점적인 저작권 인정은 구분됩니다. [저작권법 제2조](https://www.law.go.kr/lsInfoP.do?lsId=000798)와 [한국저작권위원회의 AI 보조 저작물 등록 안내](https://www.copyright.or.kr/eng/doc/etc_pdf/Guide_to_Copyright_Registration_for_Generative_AI-Assisted_Works.pdf)를 참고하세요.
- 이 기록은 파일과 사용 조건을 대조한 결과입니다. 기존 작품과 표현이 실질적으로 유사한지에 대한 법률 판정, 특정 지역·상품류의 상표권 조사, 특허 또는 유료 영상 서비스의 코덱 사용권까지 보증하지 않습니다. 실제 판매명은 [키프리스](https://www.kipris.or.kr/) 등에서 서비스 지역과 지정상품을 기준으로 확인해야 합니다.
- GitHub Pages에서 제공하는 것은 무료 작품 시연과 학습 자료입니다. 판매·결제·상업용 SaaS를 운영할 때는 [GitHub Pages 사용 제한](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)에 맞는 별도 호스팅을 이용해야 합니다.

## 재질 파일을 확인하는 방법

공식 배포 맵 42장을 대조했습니다. 1K 맵 12장은 그대로 사용했고, 2K 맵 30장은 [변환 도구](../tools/pack-walls.mjs)로 다시 변환해 벽 9개, 바닥 9개 파일과 대조했습니다. [원본 SHA-256](source-maps.sha256)과 [실행용 SHA-256](runtime-maps.sha256)을 기록했습니다. 원화는 [제작 기록](../assets/art/README.md)의 해시와 대조합니다. 검사 명령은 완성된 HTML에 이 재질과 원화, 간접광 파일이 들어갔는지 확인합니다. 웹용 빌드에서는 각 파일의 경로와 버전 해시를 검사합니다. 변환 도구의 버전에 따라 다시 압축한 파일의 바이트는 달라질 수 있습니다.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run verify-assets
# 공식 파일명으로 받은 원본이 있을 때만 경로를 덧붙입니다.
npm.cmd run verify-assets -- 원본폴더
```
