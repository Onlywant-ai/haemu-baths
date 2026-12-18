# 해무 수영장 촬영본 보관 기록

**[영상용 보관본 4편 받기](https://github.com/onlywant-ai/haemu-baths/releases/download/v1.3.3/Haemu-Film-Archive.zip)** · [확정한 18초 산책](https://github.com/onlywant-ai/haemu-baths/releases/download/v1.3.3/Haemu-Classic.mp4) · [확정한 32초 투어](https://github.com/onlywant-ai/haemu-baths/releases/download/v1.3.3/Haemu-Walk.mp4)

실시간으로 걷고 달릴 때는 **기존 A 100%**로 확정했다. 전력 질주에서 한 걸음에 한 번, 초당 약 4.40회 오르내린다. 카메라가 좌우로 움직이는 폭은 중심에서 최대 23.4mm, 상하는 최대 31.2mm다. 18초 산책에서 총 29걸음 중 10걸음이 물에 닿는다.

## 나중에 영상으로 쓸 때

네 파일 모두 UI가 없는 1920×1080 H.264 원본이며 합성한 현장음이 들어 있다. 편집용 압축 파일에는 아래 이름으로 넣었다. 각 제목은 원래 릴리스의 개별 다운로드로 연결된다.

| 파일 | 시간과 프레임률 | 어떤 장면에 쓸 수 있나 |
| --- | --- | --- |
| [A-110.mp4](https://github.com/onlywant-ai/haemu-baths/releases/download/v1.3.2/Haemu-Tempo.mp4) | 18초 · 60fps | 젖은 레인을 빠르게 통과하는 장면. 보폭을 유지하면서 위아래로 한 번 더 오르내린다. 전력으로 달릴 때 초당 4.84회로, 발소리와 화면이 잠시 어긋난다. |
| [B-Vertical.mp4](https://github.com/onlywant-ai/haemu-baths/releases/download/v1.3.2/Haemu-Bodycam.mp4) | 18초 · 60fps | 계단과 착지 충격을 보여 줄 때. 수평은 고정하고 위아래로 최대 56mm 움직인다. |
| [B-Side.mp4](https://github.com/onlywant-ai/haemu-baths/releases/download/v1.3.2/Haemu-Run.mp4) | 18초 · 60fps | 수평선을 지키며 달리는 장면. 상하 이동은 최대 16mm, 좌우 이동은 최대 18mm다. |
| [B-Tour.mp4](https://github.com/onlywant-ai/haemu-baths/releases/download/v1.2.2/Haemu-Walk.mp4) | 32초 · 30fps | 공간을 천천히 훑는 여섯 장면. 한 장면에서 한 방향으로 바라보며 화각은 64°로 유지한다. |

B의 최대 이동 거리는 8.90~10.50초 구간에서 측정했다. B 두 편의 착지는 24회이고 그중 10회가 물 위에 있다. 빠르게 뒤를 살피는 긴장감은 기존 A 투어가 더 잘 살린다. 공간을 차분하게 담을 때는 B 투어를 우선 검토한다.

### 편집 지점

- **18초 산책**은 2.27초에 계단, 6초에 낮은 자세, 8.25초에 달리기 직전, 9.60초에 젖은 레인, 11.20초에 감속, 14.12초에 서쪽 창을 볼 수 있다. 달리기 앞뒤 5초를 쓰려면 7.50초부터 12.50초 직전까지, 0부터 센 450~749번째 프레임을 자른다.
- **32초 투어**의 입구, 난간, 샤워실, 창가, 햇살 회랑, 수면 장면은 각각 0, 5.20, 10.20, 15.40, 20.70, 26.30초에 시작한다. 30fps 기준 시작 프레임은 0, 156, 306, 462, 621, 789다.
- **편집용 표**는 압축 파일의 `markers.csv`에 있다. 영상별 착지 시각, 물에 닿았는지, 장면 시작 시각을 담았다. 프레임 번호는 0부터 시작하며 시각에 가장 가까운 프레임으로 반올림했다.

## 같은 경로로 다시 촬영하기

[소스와 데이터](https://github.com/onlywant-ai/haemu-baths/tree/v1.3.3)에서 `npm.cmd ci`와 `npm.cmd run build`를 먼저 실행한다. Chrome과 FFmpeg를 사용한다. 아래 명령은 카메라 설정을 명령 한 번에만 적용한다.

| 촬영할 버전 | 실행 명령 | 기본 출력 파일 |
| --- | --- | --- |
| 기존 A 100% | `npm.cmd run camera-film` | `preview/classic-18s.mp4` |
| 기존 A 투어 | `npm.cmd run film` | `preview/haemu-32s.mp4` |
| A 110% | `npm.cmd run camera-film -- --tempo` | `.work/film-archive/tempo-18s.mp4` |
| 기존 B | `npm.cmd run run-film -- --original-run` | `.work/film-archive/bodycam-18s.mp4` |
| 좌우 이동 B | `npm.cmd run run-film` | `.work/film-archive/run-18s.mp4` |
| B 투어 | `npm.cmd run film -- --body` | `.work/film-archive/body-32s.mp4` |

`node tools/film-markers.mjs`로 편집용 표를 다시 만든다. `wet` 열에서 1은 물 위, 0은 마른 바닥이다. 보관용 촬영은 기본 산책이나 투어 파일을 덮어쓰지 않는다. 당시 결과와 정확히 같은 픽셀이 필요하면 표의 원본 파일을 사용한다. 압축 안의 `SHA256SUMS.txt`로 파일을 확인할 수 있다.

[카메라의 구현과 측정](https://github.com/onlywant-ai/haemu-baths/blob/v1.3.3/docs/CAMERA.md) · [다음 작업의 설계](https://github.com/onlywant-ai/haemu-baths/blob/v1.3.3/docs/NEXT.md) · [자료 출처와 이용 범위](https://github.com/onlywant-ai/haemu-baths/blob/v1.3.3/docs/USAGE.md)
