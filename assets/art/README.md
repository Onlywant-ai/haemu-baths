# 자유형 모자이크

[freestyle.png](freestyle.png)는 해무 수영장 북쪽 벽에 쓸 목적으로 내장 이미지 생성 도구로 만든 새 원화입니다. [장면 코드](../../src/scene/art.mjs)가 이 원화를 타일 벽에 배치하고 [표면 셰이더](../../src/shaders/surface.frag.glsl)가 모자이크의 이음매, 염분, 반사와 간접광을 계산합니다.

한국어 안내물 네 종류는 [notices.mjs](../../src/scene/notices.mjs)에서 한글과 도형을 직접 조판했습니다. 실제 시설의 공지나 방침을 옮긴 내용은 없으며 해무시와 수영장은 가상의 장소입니다.

공개한 원화의 SHA-256은 `4edb52d0f59994122e7fc531fd9469e24ffde288a21608ee028cca9d03c5354d`입니다. `npm run verify-assets`로 대조할 수 있습니다.

## 원화 생성에 사용한 프롬프트

```text
Use case: historical-scene. Asset type: original continuous wall mosaic texture for a 3D scene, ultrawide landscape ratio 2.26:1. Render a direct high resolution front-on elevation of the entire artwork from edge to edge, zero perspective, only the mosaic art. No wall around it, no outer border, no room, zero text.
An authentic late-1970s Korean public swimming pool ceramic mosaic mural, dramatic but quiet, dignified midcentury civic modernism. A strong immediately legible minimalist side profile of a single adult competitive freestyle swimmer in swim cap and racing goggles, face turned for air, body trailing to left, one arm reaching far to right, one bent elbow high above the water, submerged torso abstracted among waves. Plausible anatomy. A small burnt orange racing cap is the only vivid accent, bold bone-ivory and petrol-blue swimmer forms. Broad elongated rhythmic ribbons of water and bubbles in cool muted grey teal, bottle green, pale celadon and smoky ultramarine arc back like lanes across the whole length. Balance sweeping motion with large tranquil areas of old ivory and silvery blue tesserae. Dynamic asymmetric composition with a large, strong silhouette easily readable from a distance. No sun, no landscape or horizon, no birds, no lighthouse, no buildings, no icons, no letters or numbers, no logos.
Genuine material study of thousands of small hand-set rectangular and square glass-ceramic tesserae laid along the contours, extremely fine irregular pale grey grout, subtle tile shade variations, naturally worn with sparse missing pieces, restrained pigments. Flat evenly lit diffuse color/albedo for a game material. No cast shadows, no glare, no lighting gradients. Real architectural ceramic mosaic craftsmanship, not a vector poster, painting, mockup, graphic design template or a photo of an actual person.
```
